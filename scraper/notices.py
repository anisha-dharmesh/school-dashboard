"""
Fetch the notice list from the ERP's own JSON API (NEWPHP/Comman/NoticeSMS.php)
-- the endpoint the official School App itself calls.

Confirmed 2026-10-14 by capturing the app's traffic (mitmproxy): this endpoint
takes AcademicYearId + StudentId as plain query params, returns the whole
notice history as JSON in one response (newest first, no pagination), and
needs no login/session/cookies at all -- a plain unauthenticated GET from
any host returns the same data the app shows after sign-in. Attachment URLs
in the response (Notice_photos) are equally unauthenticated static files on
the same host. This replaces the previous approach of logging into the
ASP.NET site and scraping StudentModule/SchoolNotice.aspx's HTML table --
same data, no session management, no HTML parsing.

StudentId/AcademicYearId are tied to the enrolled child (not derived from a
login), so they come from env rather than from a session.
"""

import logging
import os
import re
from dataclasses import dataclass
from datetime import datetime
from typing import Optional
from urllib.parse import urlsplit

import requests

logger = logging.getLogger(__name__)

NOTICE_SMS_PATH = "/NEWPHP/Comman/NoticeSMS.php"

USER_AGENT = "Dart/3.8 (dart:io)"  # matches the School App's own requests


class NoticeFetchError(RuntimeError):
    """Raised when the ERP's notice API doesn't return what we expect."""


# What a bad response may be logged as. This repo's Actions logs are public and
# a server error can echo record values (names included), so the school's own
# text is never logged -- only which of these known kinds of error it matches.
_ERROR_KINDS = (
    ("database error", re.compile(r"sqlstate|odbc|sql server|mysql", re.I)),
    ("SQL syntax error", re.compile(r"incorrect syntax|syntax error|error in your sql", re.I)),
    ("PHP error", re.compile(r"fatal error|parse error|uncaught|<b>(?:warning|notice)</b>", re.I)),
    ("timeout", re.compile(r"timed? ?out", re.I)),
    ("access denied", re.compile(r"access denied|forbidden|unauthori[sz]ed|login failed", re.I)),
    ("maintenance or unavailable", re.compile(r"under maintenance|service unavailable|temporarily unavailable", re.I)),
)


def _describe_response(resp: requests.Response) -> str:
    """Summarise a bad response using only fixed labels and sizes, never any
    of its text: enough to tell a server error from a format change."""
    content_type = resp.headers.get("Content-Type", "").split(";")[0].strip().lower()
    if content_type not in ("text/html", "text/plain", "application/json"):
        content_type = "other content type" if content_type else "no content type"
    kinds = [label for label, pattern in _ERROR_KINDS if pattern.search(resp.text)]
    return (
        f"HTTP {resp.status_code}, {content_type}, {len(resp.content)} bytes, "
        f"looks like: {', '.join(kinds) or 'unrecognised'}"
    )


def _setting(name: str) -> str:
    """A required env setting. GitHub passes an unset secret as an empty
    string, so blank counts as missing. Not a NoticeFetchError: our own
    misconfiguration should stop the run, not pass as a school outage."""
    value = os.environ.get(name, "").strip()
    if not value:
        raise RuntimeError(f"{name} is not set")
    return value


@dataclass
class Notice:
    sr: str
    posted_date: str  # DD-MM-YYYY, kept in this format for compatibility
    text: str
    attachment_url: Optional[str]

    @property
    def posted_date_parsed(self) -> datetime:
        return datetime.strptime(self.posted_date, "%d-%m-%Y")


def _to_notice(item: dict) -> Notice:
    posted = datetime.strptime(item["CirCularDate"]["date"][:19], "%Y-%m-%d %H:%M:%S")
    if not isinstance(item["Circular"], str):
        raise TypeError("Circular is not text")
    photos = (item.get("Notice_photos") or "").strip()
    attachment_url = f"https://{photos}" if photos else None
    return Notice(
        sr=str(item["CircularId"]),
        posted_date=posted.strftime("%d-%m-%Y"),
        text=item["Circular"],
        attachment_url=attachment_url,
    )


def fetch_all_notices(
    student_id: Optional[str] = None,
    academic_year_id: Optional[str] = None,
    base_url: Optional[str] = None,
) -> list:
    """Fetch the full notice history in one request, newest first."""
    student_id = student_id or _setting("ERP_STUDENT_ID")
    academic_year_id = academic_year_id or _setting("ERP_ACADEMIC_YEAR_ID")
    base_url = (base_url or _setting("ERP_BASE_URL")).rstrip("/")

    # Checked here rather than from requests' own URL errors, which can also
    # come from the school's server redirecting somewhere broken.
    try:
        parts = urlsplit(base_url)
        valid_base = parts.scheme in ("http", "https") and bool(parts.hostname)
    except ValueError:
        valid_base = False
    if not valid_base:
        raise RuntimeError("ERP_BASE_URL is not a valid URL")

    url = f"{base_url}{NOTICE_SMS_PATH}"
    # "from None" on every raise: requests' own errors quote the full URL,
    # student id included, and these end up in the GitHub Actions log.
    try:
        resp = requests.get(
            url,
            params={"AcademicYearId": academic_year_id, "StudentId": student_id},
            headers={"User-Agent": USER_AGENT, "Content-Type": "application/json"},
            timeout=20,
        )
    except requests.RequestException as e:
        raise NoticeFetchError(f"Could not reach NoticeSMS.php: {type(e).__name__}") from None
    try:
        data = resp.json()
    except ValueError:
        data = None
    if not resp.ok or data is None:
        raise NoticeFetchError(f"NoticeSMS.php didn't return notices: {_describe_response(resp)}") from None
    if not isinstance(data, dict) or data.get("status") != "true" or not isinstance(data.get("NoticeSMS"), list):
        raise NoticeFetchError(f"NoticeSMS.php returned JSON in an unexpected shape: {_describe_response(resp)}")

    # A changed field is the school's doing too. Only the error's type is kept,
    # since its message can quote the notice.
    try:
        notices = [_to_notice(item) for item in data["NoticeSMS"]]
    except (KeyError, TypeError, ValueError, AttributeError) as e:
        raise NoticeFetchError(f"NoticeSMS.php returned a notice in an unexpected format: {type(e).__name__}") from None
    logger.info("Fetched %d notices from NoticeSMS.php", len(notices))
    return notices


def fetch_notices(limit: int = 50, **kwargs) -> list:
    return fetch_all_notices(**kwargs)[:limit]


def fetch_notices_for_year(year: int, **kwargs) -> list:
    return [n for n in fetch_all_notices(**kwargs) if n.posted_date_parsed.year == year]


if __name__ == "__main__":
    import json

    from dotenv import load_dotenv

    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    load_dotenv()

    result = fetch_notices(limit=50)
    print(json.dumps([n.__dict__ for n in result], indent=2, ensure_ascii=False))
