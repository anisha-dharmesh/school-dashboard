"""
Entry point for the notice pipeline: fetch -> classify -> merge into
docs/notices.json.

Fetching hits the ERP's own JSON API (the one the School App itself calls)
rather than logging into the ASP.NET site and scraping HTML -- see
scraper/notices.py for how that was confirmed. No login/session needed.

Usage:
  python main.py               # daily mode: last N recent notices
  python main.py --year 2026   # backfill mode: every notice from that year
"""

import argparse
import json
import logging
import os
import sys
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Optional

from dotenv import load_dotenv

from attachments.download import download
from attachments.master_docs import OUTPUT_PATHS, PARSERS, detect
from calendar_sync import sync_events
from classifier.classify import classify
from datastore.store import (
    build_daily_work_record,
    build_record,
    load,
    merge,
    pair_worksheets,
    prune_before,
    save,
    tag_exam_cycles,
)
from scraper.daily_work import fetch_daily_work
from scraper.gap_fill import drop_superseded, fetch_gap_notes
from scraper.notices import NoticeFetchError, fetch_notices, fetch_notices_for_year

DATA_PATH = "docs/notices.json"
LAST_UPDATED_PATH = "docs/last_updated.json"
PORTION_SCHEDULES_PATH = "docs/portion_schedules.json"

# Class III F's academic year starts here -- anything posted before this is
# the previous class's leftovers (a different section's notices bleeding
# into the same scraped feed). Defaulting --since to it means even a full
# --year backfill can never resurface them, without having to remember to
# pass the flag by hand every time.
ACADEMIC_YEAR_START = "2026-03-18"

# How many past days of Daily Class Updates to fetch again on every run, so
# homework a teacher adds after the first fetch of that day still shows up.
# A week also covers a weekend plus a late edit; it's one small request a day.
DCU_REFRESH_DAYS = 7

# Exit code for "notices failed, everything else was saved". The workflow
# still commits and deploys on this one, then marks the run as failed.
EXIT_NOTICES_FAILED = 3

logger = logging.getLogger(__name__)


def fetch_daily_updates(existing: list, today: Optional[date] = None) -> list:
    """Pull one Daily Class Update record per school day from
    GetDailyWork.php, continuing from the day after whichever such record
    is already newest in the store (or from ACADEMIC_YEAR_START if there
    isn't one yet) through today -- and always re-fetching the last
    DCU_REFRESH_DAYS days too, even ones already stored. Teachers fill a
    day's periods in over the afternoon (classwork first, homework later),
    so a run that lands mid-morning catches only part of the day; without
    the re-fetch that partial snapshot was final, and the homework posted
    later never reached the dashboard. A re-fetched day replaces the
    stored one in place (its id is keyed on the date). Deliberately no fixed lookback window --
    the dashboard's Daily Updates tab is a continuous Timeline, not a
    paginated-by-date view, so there's nothing for a window to serve; this
    both catches up after any gap between runs and backfills once on
    first use, without a separate backfill mode. A day the school hasn't
    posted for yet (weekend, holiday, not posted yet today) just comes
    back empty and is skipped -- not an error, and it'll be retried next
    run since nothing advances the "newest" date past it."""
    existing_dcu_dates = [r["posted_date_iso"] for r in existing if r["category"] == "Daily Class Update"]
    today = today or date.today()
    start = (
        min(
            date.fromisoformat(max(existing_dcu_dates)) + timedelta(days=1),
            today - timedelta(days=DCU_REFRESH_DAYS),
        )
        if existing_dcu_dates
        else date.fromisoformat(ACADEMIC_YEAR_START)
    )
    start = max(start, date.fromisoformat(ACADEMIC_YEAR_START))

    records = []
    d = start
    while d <= today:
        try:
            periods = fetch_daily_work(d.isoformat())
        except Exception:
            logger.exception("Failed to fetch Daily Class Update for %s", d.isoformat())
        else:
            if periods:
                records.append(build_daily_work_record(d.isoformat(), periods))
        d += timedelta(days=1)

    logger.info("Fetched Daily Class Update for %d of %d days from %s to %s", len(records), (today - start).days + 1, start, today)
    return records


def gap_fill_since(since: str) -> str:
    """Gap-fill skips everything up to the last exam day of the last finished
    cycle (PT-1, Half Yearly) -- term 1 material is stale and not worth
    backfilling."""
    portion_schedules = load(PORTION_SCHEDULES_PATH) if Path(PORTION_SCHEDULES_PATH).exists() else {}
    today = date.today().isoformat()
    last_exam_days = [
        max(row["date_iso"] for row in cycle["schedule"])
        for cycle in portion_schedules.values() if cycle.get("schedule")
    ]
    days = [day for day in last_exam_days if day < today]
    if not days:
        return since
    return max(since or "", (date.fromisoformat(max(days)) + timedelta(days=1)).isoformat())


def process_master_docs(notices) -> None:
    """Holiday List / Special Days & Events / Time Table are once-a-year
    attachments carrying structured data notice text never has -- detect
    them, download+parse, and refresh their dedicated output file. Only
    ever a couple of matches per run, so failures are logged and skipped
    rather than aborting the whole pipeline over one bad attachment."""
    for n in notices:
        doc_type = detect(n.text)
        if not doc_type or not n.attachment_url:
            continue
        out_path = OUTPUT_PATHS[doc_type]
        try:
            data = PARSERS[doc_type](download(n.attachment_url))
        except Exception:
            logger.exception("Failed to process %s attachment from notice posted %s", doc_type, n.posted_date)
            continue
        with open(out_path, "w") as f:
            json.dump(data, f, indent=2, ensure_ascii=False)
        logger.info("Wrote %s from notice posted %s", out_path, n.posted_date)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--year", type=int, help="Backfill mode: pull every notice from this year")
    parser.add_argument("--recent", type=int, default=50, help="Daily mode: how many recent notices to fetch")
    parser.add_argument(
        "--since",
        type=str,
        default=ACADEMIC_YEAR_START,
        help="Exclude notices posted before this ISO date (YYYY-MM-DD) -- defaults to the current academic year's start so a backfill never resurfaces a prior class's leftovers",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Print the Notes/Study gap-fill candidates from the extra section feeds and exit without writing anything",
    )
    args = parser.parse_args()

    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    load_dotenv()

    # In the normal scheduled run a broken notices feed must not hold back
    # Daily Updates, which come from a separate endpoint. A backfill or dry
    # run is only about notices, so there a failure still stops the run. So
    # does anything that isn't the feed's fault (a missing setting, a bug).
    notices_failed = False
    try:
        notices = (
            fetch_notices_for_year(args.year)
            if args.year
            else fetch_notices(limit=args.recent)
        )
    except NoticeFetchError:
        if args.year or args.dry_run:
            raise
        logger.exception("Failed to fetch notices -- continuing with Daily Updates only")
        notices = []
        notices_failed = True

    if not args.dry_run:
        process_master_docs(notices)

    existing = load(DATA_PATH)

    method_counts = {"pattern": 0, "default": 0}
    fresh_records = []
    for n in notices:
        c = classify(n.text)
        method_counts[c.method] = method_counts.get(c.method, 0) + 1
        fresh_records.append(build_record(n, c))

    # Notes/Study material other sections received that our feed missed --
    # additive only, deduped against everything we already hold. Same endpoint
    # as our own feed, so there's no point trying it when that just failed.
    gap_notes = [] if notices_failed else fetch_gap_notes(existing + fresh_records, gap_fill_since(args.since))
    if args.dry_run:
        for r in sorted(gap_notes, key=lambda r: r["posted_date_iso"]):
            print(r["posted_date_iso"], r["subject"], "|", r["material_type"], "|", r["chapter"])
        print(f"{len(gap_notes)} gap notes would be added (nothing written)")
        return 0

    daily_updates = fetch_daily_updates(existing)
    fresh_records += daily_updates

    merged = merge(existing, fresh_records + gap_notes)
    merged = drop_superseded(merged, [r for r in fresh_records if r["category"] == "Subject Notes"])
    if args.since:
        before = len(merged)
        merged = prune_before(merged, args.since)
        logger.info("Pruned %d notices before %s", before - len(merged), args.since)
    portion_schedules = load(PORTION_SCHEDULES_PATH) if Path(PORTION_SCHEDULES_PATH).exists() else {}
    merged = tag_exam_cycles(merged, portion_schedules)
    merged = pair_worksheets(merged)

    # Optional -- most contributors won't have the calendar set up. Sync
    # mutates calendar_event_id on eligible records in place, so it has to
    # run before save(); a Calendar API hiccup should never block the
    # notices themselves from being written.
    if os.environ.get("GOOGLE_SERVICE_ACCOUNT_JSON"):
        try:
            created, updated = sync_events(merged)
            logger.info("Synced calendar events: %d created, %d updated", created, updated)
        except Exception:
            logger.exception("Calendar sync failed -- continuing without it")
    else:
        logger.info("GOOGLE_SERVICE_ACCOUNT_JSON not set -- skipping calendar sync")

    save(DATA_PATH, merged)

    # Real fetch time, not "whenever the page happens to be viewed" -- the
    # dashboard footer reads this to show when the data actually last changed.
    # Left alone when notices failed, so the footer doesn't claim they're current.
    if not notices_failed:
        with open(LAST_UPDATED_PATH, "w") as f:
            json.dump({"last_updated": datetime.now(timezone.utc).isoformat()}, f)

    logger.info(
        "Wrote %d total records (%d fresh: %d pattern-matched, %d defaulted to General/Other, %d Daily Class Update) to %s",
        len(merged), len(fresh_records), method_counts["pattern"], method_counts["default"], len(daily_updates), DATA_PATH,
    )
    return EXIT_NOTICES_FAILED if notices_failed else 0


if __name__ == "__main__":
    sys.exit(main())
