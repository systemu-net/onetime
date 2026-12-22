// "You're in Instagram's browser": on a creator's page that a messenger or
// social app opened in its own browser, where the visitor is signed out of
// thin.ly and links stay inside the app. Where the app allows it, index.tsx
// has already tried to move the page to the phone's own browser as it loaded;
// this is the button for the apps that need a tap, and the ⋯ menu
// instructions for those that allow no way out (or when the button didn't
// work). Hidden for the rest of the visit once closed. See
// utils/inAppBrowser.
import { currentInApp, inAppBrowserName, wayOut } from "@/utils/inAppBrowser";
import { Check, Copy, ExternalLink, X } from "lucide-react";
import { type MouseEvent, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";

const HIDDEN_KEY = "tly-inapp-notice-hidden";

function closedThisVisit(): boolean {
  try {
    return window.sessionStorage.getItem(HIDDEN_KEY) === "1";
  } catch {
    return false;
  }
}

export default function InAppNotice() {
  const location = useLocation();
  const inApp = useMemo(() => currentInApp(), []);
  const [hidden, setHidden] = useState(closedThisVisit);
  // The button was tapped and the page is still in front: the app ignored it.
  const [stuck, setStuck] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!inApp || hidden) return null;

  const url = `${window.location.origin}${location.pathname}${location.search}${location.hash}`;
  const way = wayOut(url, inApp);
  const browser = way.kind === "link" && way.opensIn === "safari" ? "Safari" : "Your browser";

  const close = () => {
    setHidden(true);
    try {
      window.sessionStorage.setItem(HIDDEN_KEY, "1");
    } catch {
      // Closed for this page view only.
    }
  };

  const copy = () => {
    navigator.clipboard
      ?.writeText(url)
      .then(() => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      })
      .catch(() => {});
  };

  // Leaving takes the app to the background. If the page is still in front a
  // moment later, the app ignored the link. (A long gap means the timer was
  // paused in the background, so the visitor did leave and came back.)
  const watch = () => {
    const started = Date.now();
    let left = false;
    const onHide = () => {
      if (document.visibilityState === "hidden") left = true;
    };
    document.addEventListener("visibilitychange", onHide);
    window.setTimeout(() => {
      document.removeEventListener("visibilitychange", onHide);
      if (!left && document.visibilityState === "visible" && Date.now() - started < 3000) setStuck(true);
    }, 1500);
  };

  const leave = (event: MouseEvent<HTMLAnchorElement>) => {
    if (way.kind !== "link") return;
    if (way.popup) {
      event.preventDefault();
      window.open(way.href, "_blank");
    }
    watch();
  };

  const menuOnly = way.kind === "menu" || stuck;
  return (
    <aside className="tlp-inapp" aria-label="Open this page in your browser">
      <p className="tlp-inapp-text">
        {stuck ? (
          <>
            <b>Didn’t open?</b> Use the ⋯ menu to open this page in your browser.
          </>
        ) : menuOnly ? (
          <>
            <b>You’re in {inAppBrowserName(inApp)}.</b> To open this page in your browser, use the ⋯ menu.
          </>
        ) : (
          <>
            <b>You’re in {inAppBrowserName(inApp)}.</b> {browser} keeps you signed in and opens links in their apps.
          </>
        )}
      </p>
      {way.kind === "link" && !stuck ? (
        <a className="tlp-inapp-btn" href={way.href} onClick={leave}>
          <ExternalLink size={15} aria-hidden="true" />
          {way.opensIn === "safari" ? "Open in Safari" : "Open in browser"}
        </a>
      ) : (
        <button type="button" className="tlp-inapp-btn" onClick={copy}>
          {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
          {copied ? "Copied" : "Copy link"}
        </button>
      )}
      <button type="button" className="tlp-inapp-close" onClick={close} aria-label="Close">
        <X size={16} aria-hidden="true" />
      </button>
    </aside>
  );
}
