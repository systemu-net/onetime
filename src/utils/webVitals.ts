// How fast a creator page was for this visit (CREATOR_PAGES.md §12): LCP,
// INP and CLS, plus FCP and TTFB to explain them. Measured by Google's
// web-vitals library, loaded after the page so it never slows it down, and
// sent once as the visitor leaves (thin.ly app/services/web_vitals.rb).
//
// Only the page kind, phone or desktop, and the numbers are sent: no cookies,
// no address, nothing about who visited.
import { API_URL } from "@/apis/config";

type Page = "profile" | "post";

let started = false;

function deviceClass(): "phone" | "desktop" {
  const data = (navigator as Navigator & { userAgentData?: { mobile?: boolean } }).userAgentData;
  if (typeof data?.mobile === "boolean") return data.mobile ? "phone" : "desktop";
  return /Mobi|Android|iPhone|iPod/i.test(navigator.userAgent) ? "phone" : "desktop";
}

export function startWebVitals(page: Page) {
  if (started || typeof window === "undefined") return;
  started = true;

  const pending = new Map<string, number>();
  const device = deviceClass();

  const flush = () => {
    if (pending.size === 0) return;
    const body = JSON.stringify({ page, device, metrics: Object.fromEntries(pending) });
    pending.clear();
    const url = `${API_URL}/api/v1/vitals`;
    const sent = navigator.sendBeacon?.(url, new Blob([body], { type: "application/json" }));
    if (!sent) {
      fetch(url, { method: "POST", body, keepalive: true, headers: { "Content-Type": "application/json" } }).catch(() => {});
    }
  };

  import("web-vitals")
    .then(({ onCLS, onFCP, onINP, onLCP, onTTFB }) => {
      // Each reports once its value is final (LCP at the first tap, CLS and
      // INP as the page is hidden), so these listeners run after theirs.
      const keep = (metric: { name: string; value: number }) => pending.set(metric.name, metric.value);
      onLCP(keep);
      onINP(keep);
      onCLS(keep);
      onFCP(keep);
      onTTFB(keep);
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "hidden") queueMicrotask(flush);
      });
      window.addEventListener("pagehide", () => queueMicrotask(flush));
    })
    .catch(() => {
      started = false;
    });
}
