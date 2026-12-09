import { useEffect } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAppDispatch, useAppSelector } from "../app/hooks";
import { fetchDashboardData } from "../features/data/dataSlice";
import { useGuardedNavigate } from "../context/NavigationGuardContext";
import { Button } from "../components/ui/button";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "../components/ui/sidebar";
import { SITE_TITLE, loadGoogleTag, trackAttachmentClicks } from "../lib/analytics";
import styles from "./AppLayout.module.css";

const TABS = [
  { to: "/upcoming", label: "Upcoming" },
  { to: "/timetable", label: "Timetable" },
  { to: "/hw", label: "Homework" },
  { to: "/daily", label: "Daily Updates" },
  { to: "/notes", label: "Notes" },
  { to: "/study", label: "Study" },
  { to: "/gk", label: "GK" },
  { to: "/tables", label: "Tables" },
  { to: "/fractions", label: "Fractions" },
  { to: "/practice", label: "Practice" },
  { to: "/history", label: "History" },
];

// On mobile the sidebar is a sheet over the page; once a tab has been picked
// it should get out of the way instead of staying open on top of it.
function CloseMobileSidebarOnNavigate() {
  const { key } = useLocation();
  const { setOpenMobile } = useSidebar();
  useEffect(() => setOpenMobile(false), [key, setOpenMobile]);
  return null;
}

type StudyIndex = { subjects: { subject: string; slug: string; chapters: { slug: string; title: string }[] }[] };

const prettySlug = (slug: string) => decodeURIComponent(slug).replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

/** A readable browser-tab title per page ("The Solar System · Science"), which
 * Google Analytics also reports as the page title. Falls back to the slug
 * until the study index has loaded. */
function pageTitle(pathname: string, search: string, index: StudyIndex): string {
  const [section, a, b] = pathname.split("/").filter(Boolean);
  const tab = TABS.find((t) => t.to === `/${section}`)?.label;
  if (section === "notes" && a) return `Notes · ${decodeURIComponent(a)}`;
  if (section === "study" && a) {
    const subject = index.subjects.find((s) => s.slug === a);
    const subjectName = subject?.subject ?? prettySlug(a);
    if (b) return `${subject?.chapters.find((c) => c.slug === b)?.title ?? prettySlug(b)} · ${subjectName}`;
    const together = (new URLSearchParams(search).get("chapters") ?? "").split(",").filter(Boolean);
    if (together.length > 1) return `${together.length} chapters together · ${subjectName}`;
    return `Study · ${subjectName}`;
  }
  return tab ?? "";
}

function PageTitle() {
  const { pathname, search } = useLocation();
  const index = useAppSelector((s) => s.data.studyIndex) as StudyIndex;
  const status = useAppSelector((s) => s.data.status);
  const title = pageTitle(pathname, search, index);
  const settled = status === "succeeded" || status === "failed";
  useEffect(() => {
    document.title = title ? `${title} | ${SITE_TITLE}` : SITE_TITLE;
    // Chapter names come from the study index, so wait for the data before the
    // Google tag records its first page view.
    if (settled) loadGoogleTag();
  }, [title, settled]);
  return null;
}

export default function AppLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const guardedNavigate = useGuardedNavigate();
  const dispatch = useAppDispatch();
  const status = useAppSelector((s) => s.data.status);
  const error = useAppSelector((s) => s.data.error);
  const noticeCount = useAppSelector((s) => s.data.notices.length);
  const lastUpdated = useAppSelector((s) => s.data.lastUpdated);

  useEffect(() => {
    if (status === "idle") dispatch(fetchDashboardData());
  }, [status, dispatch]);

  useEffect(() => trackAttachmentClicks(), []);

  const footerText =
    status === "loading" || status === "idle"
      ? "Loading…"
      : status === "failed"
        ? `Failed to load notices.json — ${error}`
        : `${noticeCount} notices · updated ${formatUpdatedAt(lastUpdated?.last_updated)}`;

  return (
    <SidebarProvider>
      <CloseMobileSidebarOnNavigate />
      <PageTitle />
      <Sidebar>
        <SidebarHeader>
          <h1 className="text-base font-medium">Class III</h1>
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupContent>
              <SidebarMenu>
                {TABS.map((tab) => (
                  <SidebarMenuItem key={tab.to}>
                    <SidebarMenuButton
                      size="sm"
                      isActive={location.pathname.startsWith(tab.to)}
                      render={
                        <a
                          // Real href (with the deploy's base path) so a modified click
                          // -- open in new tab, etc. -- still resolves correctly; a plain
                          // click is intercepted below and goes through the router instead.
                          href={`${import.meta.env.BASE_URL}${tab.to.replace(/^\//, "")}`}
                          onClick={(e) => {
                            // Let modified clicks (open in new tab, etc.) fall through untouched --
                            // only a plain click is ours to intercept and guard.
                            if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                            e.preventDefault();
                            guardedNavigate(() => navigate(tab.to));
                          }}
                        />
                      }
                    >
                      {tab.label}
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
      </Sidebar>
      <SidebarInset>
        <div className={`${styles.masthead} border-b px-4 md:px-6`}>
          <SidebarTrigger size="icon-xs" />
          <Button
            variant="ghost"
            size="xs"
            nativeButton={false}
            render={
              <a
                // webcal:// (rather than a calendar.google.com/...?cid= web
                // link) is what hands off to the OS's own calendar app --
                // Calendar.app on a Mac/iPhone, Outlook if that's the
                // default -- instead of always forcing Google Calendar's
                // own site/app regardless of what the visitor actually
                // uses. Same calendar, just its public ICS feed.
                href="webcal://calendar.google.com/calendar/ical/c037f4d74892f557ed740b1d2410e6bb1efcab224ddd95ad45d1e486bc8a85e5%40group.calendar.google.com/public/basic.ics"
                target="_blank"
                rel="noopener noreferrer"
              />
            }
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="4" width="18" height="18" rx="2" />
              <line x1="16" y1="2" x2="16" y2="6" />
              <line x1="8" y1="2" x2="8" y2="6" />
              <line x1="3" y1="10" x2="21" y2="10" />
            </svg>
            Subscribe on Calendar
          </Button>
        </div>

        {/* Same content-wrapper pattern as shadcn's dashboard-01 block --
            no max-width, so the page genuinely stretches on wide screens
            instead of sticking to the old mobile-only 640px column. */}
        <div className="flex flex-1 flex-col">
          <div className="@container/main flex flex-1 flex-col gap-2">
            {/* flex-1 so a short page (e.g. the Tables quiz) can vertically
                center itself against the real remaining space above the
                footer, instead of a page-specific vh guess. Taller pages are
                unaffected -- their own content still pushes this box past
                one viewport, same as before. */}
            <div className="flex flex-1 flex-col gap-4 px-4 py-4 md:gap-6 md:px-6 md:py-6">
              <Outlet />
            </div>
          </div>
        </div>

        <footer className={`${styles.footer} px-4 md:px-6`}>
          <div className="md:flex md:items-center md:justify-between">
            <div>{footerText}</div>
            <div className="mt-1 md:mt-0">Made with ❤️ by Dharmesh</div>
          </div>
          <div className={`${styles.footerReport} mt-1`}>
            <a
              href="https://github.com/anisha-dharmesh/school-dashboard/issues/new"
              target="_blank"
              rel="noopener noreferrer"
            >
              Report a bug or issue
            </a>
          </div>
        </footer>
      </SidebarInset>
    </SidebarProvider>
  );
}

// The pipeline's own fetch timestamp -- when the data actually last changed,
// not just when this page happens to be viewed. Falls back to "today" only
// if last_updated.json hasn't been generated yet.
function formatUpdatedAt(iso: string | undefined): string {
  if (!iso) {
    return new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  }
  return new Date(iso).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });
}
