/**
 * In-app browsers: the browser a messenger or social app opens a link in
 * (Instagram, Facebook, Telegram…). It keeps its own cookies, so a visitor is
 * signed out of thin.ly there even when their phone's browser is signed in,
 * and a tap on a LinkedIn or Instagram link stays inside it instead of
 * opening that app.
 *
 * This module says whose browser a page is in and how a link gets out of it:
 * into the phone's own browser or, on Android, into the app that owns the
 * address. Each app allows different ways out, and some allow none. They
 * follow the inapp-debugger test results (github.com/shalanah/inapp-debugger:
 * iPhone March 2026, Android November 2024), plus Instagram's own
 * "extbrowser" link. Apps change this with their updates, so check on a
 * phone after changing anything here.
 *
 * What the apps allow, in short:
 * - On Android, an intent:// link hands the address to the phone, which opens
 *   the app that owns it or the default browser. WeChat refuses it, and
 *   TikTok doesn't always follow it.
 * - On iPhone, `x-safari-https://…` opens Safari. Facebook and Threads only
 *   allow it from window.open() on a tap; Facebook hangs if a page tries it
 *   on its own. Instagram has its own link. TikTok, X, Snapchat and WeChat
 *   allow nothing: only their ⋯ menu gets a page out.
 * - Trying on its own, without a tap, only works as a meta refresh while the
 *   page loads, and only in some apps (`auto` below). The Meta apps drop
 *   anything else that a page starts without a tap.
 * - An app nobody has tested gets a button on iPhone, where a link the app
 *   ignores just does nothing, and the ⋯ instructions on Android, where the
 *   link could show an error page instead of this one.
 *
 * Plain functions; the page reads `navigator` through `currentInApp`.
 */

export type MobileOs = "ios" | "android";

export type InAppKey =
  | "instagram"
  | "facebook"
  | "messenger"
  | "threads"
  | "tiktok"
  | "snapchat"
  | "x"
  | "linkedin"
  | "telegram"
  | "line"
  | "wechat"
  | "whatsapp"
  | "google"
  | "pinterest"
  | "reddit"
  | "discord"
  | "viber"
  | "kakaotalk"
  /** A built-in browser whose app we can't name. */
  | "other";

export type InApp = {
  app: InAppKey;
  /** The app's name, for "You're in Instagram's browser"; null for `other`. */
  name: string | null;
  os: MobileOs;
};

/** How a link gets out of an app's browser. */
export type WayOut =
  /** The app allows no way out a page can start: only its own ⋯ menu. */
  | { kind: "menu" }
  | {
      kind: "link";
      /** The address that leaves the app's browser. */
      href: string;
      /** Where it opens: Safari itself, or the phone's default browser. */
      opensIn: "safari" | "browser";
      /** Only window.open() from a tap works (Facebook and Threads on iPhone). */
      popup: boolean;
      /** The page may try it as it loads, with no tap. */
      auto: boolean;
      /**
       * Tested in this app. Untested ways out are only offered as the
       * notice's button: on iPhone a link the app ignores just does nothing,
       * but it must not turn the page's own links dead.
       */
      tested: boolean;
    };

// Checked in order: Messenger, Instagram and Threads before Facebook, whose
// tokens (FBAN, FB_IAB) Messenger's browser carries too.
const APPS: { app: Exclude<InAppKey, "other">; name: string; ua: RegExp }[] = [
  { app: "messenger", name: "Messenger", ua: /\bFB[\w]+\/(?:Messenger|Orca)|\bMessenger(?:Lite)?ForiOS\b|\bOrca-Android\b/i },
  { app: "instagram", name: "Instagram", ua: /\bInstagram\b/i },
  { app: "threads", name: "Threads", ua: /\bBarcelona\b/i },
  { app: "facebook", name: "Facebook", ua: /\bFB(?:AN|AV|_IAB|IOS|4A)\b/i },
  { app: "tiktok", name: "TikTok", ua: /\bmusical_ly|\bBytedance|\bTikTok\b/i },
  { app: "snapchat", name: "Snapchat", ua: /\bSnapchat\b/i },
  { app: "x", name: "X", ua: /\bTwitter\b/i },
  { app: "linkedin", name: "LinkedIn", ua: /\bLinkedInApp\b/i },
  { app: "telegram", name: "Telegram", ua: /\bTelegram(?:-Android)?\//i },
  // LINE writes itself "Line/15.10.1"; matching case keeps "line/" in other words out.
  { app: "line", name: "LINE", ua: /\bLine\/\d/ },
  { app: "wechat", name: "WeChat", ua: /\bMicroMessenger\//i },
  { app: "whatsapp", name: "WhatsApp", ua: /\b(?:WAiOS|WA4A)\//i },
  { app: "google", name: "Google", ua: /\bGSA\/\d/ },
  { app: "pinterest", name: "Pinterest", ua: /\bPinterest\b/i },
  { app: "reddit", name: "Reddit", ua: /\bReddit\//i },
  { app: "discord", name: "Discord", ua: /\bDiscord\//i },
  { app: "viber", name: "Viber", ua: /\bViber\//i },
  { app: "kakaotalk", name: "KakaoTalk", ua: /\bKAKAOTALK\b/i },
];

/**
 * Whose built-in browser this is, from the user agent, or null in a phone's
 * own browser, on a computer, or when unsure. `telegram`: the page found
 * Telegram's bridge object (Telegram's iPhone browser doesn't name itself in
 * the user agent).
 */
export function detectInApp(userAgent: string, { telegram = false }: { telegram?: boolean } = {}): InApp | null {
  const ua = userAgent || "";
  const os: MobileOs | null = /\b(?:iPhone|iPad|iPod)\b/.test(ua) ? "ios" : /\bAndroid\b/.test(ua) ? "android" : null;
  // Computers open links in the default browser; nothing to do there.
  if (!os) return null;

  const known = APPS.find((entry) => entry.ua.test(ua));
  if (known) return { app: known.app, name: known.name, os };
  if (telegram) return { app: "telegram", name: "Telegram", os };

  // An app's browser that doesn't name itself: on iPhone every real browser
  // (Safari, Chrome, Firefox, Edge…) says "Safari/" and a bare web view
  // doesn't; on Android a web view says "; wv)".
  const webView = os === "ios" ? !/\bSafari\//.test(ua) : /;\s*wv\)/.test(ua);
  return webView ? { app: "other", name: null, os } : null;
}

// iPhone: apps that let a page out with no way at all, and those whose
// Safari link must come from window.open() on a tap.
const IOS_MENU_ONLY = new Set<InAppKey>(["tiktok", "x", "snapchat", "wechat"]);
const IOS_POPUP_ONLY = new Set<InAppKey>(["facebook", "threads"]);
// iPhone: apps tested to follow the Safari link from a tap…
const IOS_TESTED = new Set<InAppKey>(["facebook", "threads", "messenger", "linkedin", "line", "google", "telegram"]);
// …and those where it also works as the page loads. Facebook hangs on that,
// and the other Meta apps drop it, so they get the button only.
const IOS_AUTO = new Set<InAppKey>(["linkedin", "line", "google", "telegram"]);
// Android: apps tested to follow the intent link, as the page loads too.
// TikTok's follows it only sometimes (button only). Any other web view may
// not know intents at all and would show an error page instead of this one,
// so it gets the ⋯ menu instructions.
const ANDROID_TESTED = new Set<InAppKey>(["instagram", "facebook", "messenger", "threads", "telegram", "line"]);

/**
 * An intent:// link that hands an http(s) address to Android, which opens the
 * app that owns it (LinkedIn for linkedin.com…) or the default browser.
 * Keeps http on http, and the #fragment (Android reads the last "#").
 */
export function androidIntent(url: string): string {
  const parsed = new URL(url);
  const scheme = parsed.protocol.replace(":", "");
  const rest = parsed.toString().replace(/^https?:\/\//i, "");
  return `intent://${rest}#Intent;scheme=${scheme};end`;
}

/** How `url` (an http(s) address) gets out of `inApp`'s browser. */
export function wayOut(url: string, inApp: InApp): WayOut {
  const href = new URL(url).toString();
  const { app, os } = inApp;

  if (os === "android") {
    const tested = ANDROID_TESTED.has(app);
    if (!tested && app !== "tiktok") return { kind: "menu" };
    return { kind: "link", href: androidIntent(href), opensIn: "browser", popup: false, auto: tested, tested };
  }

  if (IOS_MENU_ONLY.has(app)) return { kind: "menu" };
  if (app === "instagram") {
    // Instagram's own "open in the external browser" link.
    const ext = `instagram://extbrowser/?url=${encodeURIComponent(href)}`;
    return { kind: "link", href: ext, opensIn: "browser", popup: false, auto: true, tested: true };
  }
  return {
    kind: "link",
    href: `x-safari-${href}`,
    opensIn: "safari",
    popup: IOS_POPUP_ONLY.has(app),
    auto: IOS_AUTO.has(app),
    tested: IOS_TESTED.has(app),
  };
}

/** The link to try as the page loads, with no tap; null where the app doesn't allow it. */
export function autoWayOut(url: string, inApp: InApp | null): string | null {
  if (!inApp) return null;
  const way = wayOut(url, inApp);
  return way.kind === "link" && way.auto ? way.href : null;
}

// Addresses each app opens itself: a link to the app's own site stays a plain
// link there, so Instagram shows an Instagram profile in Instagram.
const OWN_SITES: Partial<Record<InAppKey, RegExp>> = {
  instagram: /(?:^|\.)instagram\.com$/,
  facebook: /(?:^|\.)(?:facebook\.com|fb\.com|fb\.me)$/,
  messenger: /(?:^|\.)(?:messenger\.com|m\.me)$/,
  threads: /(?:^|\.)threads\.(?:net|com)$/,
  tiktok: /(?:^|\.)tiktok\.com$/,
  snapchat: /(?:^|\.)snapchat\.com$/,
  x: /(?:^|\.)(?:x\.com|twitter\.com|t\.co)$/,
  linkedin: /(?:^|\.)(?:linkedin\.com|lnkd\.in)$/,
  telegram: /(?:^|\.)(?:t\.me|telegram\.me)$/,
  line: /(?:^|\.)line\.me$/,
  whatsapp: /(?:^|\.)(?:wa\.me|whatsapp\.com)$/,
  pinterest: /(?:^|\.)(?:pinterest\.com|pin\.it)$/,
  reddit: /(?:^|\.)reddit\.com$/,
  discord: /(?:^|\.)(?:discord\.com|discord\.gg)$/,
};

/**
 * What an outbound link on a creator's page should point at, or null to keep
 * it as it is. Inside an app's browser a tap leaves that browser: on Android
 * the phone opens the app that owns the address (LinkedIn, YouTube…) or the
 * default browser; on iPhone it opens Safari (or, from Instagram, wherever
 * the phone sends it). Kept as they are: links outside an app's browser,
 * links to the app's own site, apps whose way out is untested or missing,
 * and addresses that aren't http(s) (mailto:…).
 */
export function outboundLink(url: string, inApp: InApp | null): { href: string; popup: boolean } | null {
  if (!inApp || !/^https?:\/\//i.test(url)) return null;
  let host: string;
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    return null;
  }
  if (OWN_SITES[inApp.app]?.test(host)) return null;
  const way = wayOut(url, inApp);
  return way.kind === "link" && way.tested ? { href: way.href, popup: way.popup } : null;
}

/** "Instagram's browser", "Threads' browser", "an app's built-in browser". */
export function inAppBrowserName(inApp: InApp): string {
  if (!inApp.name) return "an app’s built-in browser";
  return `${inApp.name}${inApp.name.endsWith("s") ? "’" : "’s"} browser`;
}

// ── The page itself (needs a browser) ──────────────────────────────────────

function hasTelegramBridge(): boolean {
  // Telegram's own browser adds one of these (Android, iPhone).
  return "TelegramWebview" in window || "TelegramWebviewProxy" in window || "TelegramWebviewProxyProto" in window;
}

function isHomeScreenApp(): boolean {
  // Opened from the home screen: the visitor's own shortcut, not an app's browser.
  const standalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return standalone || (typeof window.matchMedia === "function" && window.matchMedia("(display-mode: standalone)").matches);
}

/** Whose browser this page is in, if any. */
export function currentInApp(): InApp | null {
  if (typeof window === "undefined" || typeof navigator === "undefined") return null;
  if (isHomeScreenApp()) return null;
  return detectInApp(navigator.userAgent, { telegram: hasTelegramBridge() });
}

const TRIED_KEY = "tly-inapp-tried:";

/**
 * On a creator's page (/@handle and its posts) opened in an app's browser
 * that allows it, try once to move the page to the phone's own browser as it
 * loads. A meta refresh is the only start without a tap that these apps
 * follow. Where it doesn't work the page simply stays, and InAppNotice
 * offers the button. Not again for a minute in this tab, so a reload doesn't
 * bounce the visitor out a second time.
 */
export function leaveInAppBrowser(): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  if (!window.location.pathname.startsWith("/@")) return;
  const url = autoWayOut(window.location.href, currentInApp());
  if (!url) return;

  const key = TRIED_KEY + window.location.pathname;
  try {
    const last = Number(window.sessionStorage.getItem(key) ?? 0);
    if (Date.now() - last < 60_000) return;
    window.sessionStorage.setItem(key, String(Date.now()));
  } catch {
    // No storage in this browser: try anyway.
  }

  const meta = document.createElement("meta");
  meta.httpEquiv = "refresh";
  meta.content = `0;url=${url}`;
  document.head.appendChild(meta);
}
