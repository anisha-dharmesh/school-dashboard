// Google Analytics events. The Google tag is only loaded on the live site (see
// index.html), so on localhost window.gtag is undefined and track() does nothing.

type Params = Record<string, string | number | boolean | undefined>;

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

export function track(event: string, params: Params = {}): void {
  window.gtag?.("event", event, params);
}

let tagLoaded = false;

/** Load the Google tag once. window.gtag only exists on the live site (index.html
 * defines it there), so this does nothing on localhost. Called after the first
 * page title is set; events tracked before then wait in dataLayer. */
export function loadGoogleTag(): void {
  if (tagLoaded || !window.gtag) return;
  tagLoaded = true;
  const s = document.createElement("script");
  s.async = true;
  s.src = "https://www.googletagmanager.com/gtm.js?id=GTM-WGPJ5R63";
  document.head.appendChild(s);
}

export const SITE_TITLE = "III F Notice Board";

const FILE_RE = /\.(pdf|jpe?g|png|gif|webp|docx?|xlsx?|pptx?)(\?|#|$)/i;

/** One delegated listener: any link that opens a file or another site (notice
 * attachments, worksheets, answer keys, portion sheets) is recorded as
 * attachment_open with its button text and the page it was opened from. */
export function trackAttachmentClicks(): () => void {
  const onClick = (e: MouseEvent) => {
    const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
    if (!a) return;
    const url = new URL(a.href, location.href);
    if (url.protocol === "webcal:") {
      track("calendar_subscribe", { from_page: location.pathname });
      return;
    }
    const external = url.host !== location.host;
    if (!external && !FILE_RE.test(url.pathname)) return;
    // The notice or worksheet the link belongs to, since the button itself
    // usually just says "View" or "Question".
    const holder = a.closest('[data-slot="item"], [data-slot="card"]');
    const title = holder?.querySelector('[data-slot="item-title"], [data-slot="card-title"]')?.textContent?.trim();
    track("attachment_open", {
      link_text: (a.textContent ?? "").trim().slice(0, 80) || (a.querySelector("img") ? "image" : ""),
      notice_title: title?.slice(0, 100),
      file_type: url.pathname.match(FILE_RE)?.[1]?.toLowerCase() ?? "link",
      from_page: location.pathname,
    });
  };
  document.addEventListener("click", onClick, true);
  return () => document.removeEventListener("click", onClick, true);
}
