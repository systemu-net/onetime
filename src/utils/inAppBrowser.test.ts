// node --test (npm test). Whose built-in browser a page is in, and how a link
// gets out of it.
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  androidIntent,
  autoWayOut,
  detectInApp,
  type InApp,
  inAppBrowserName,
  outboundLink,
  wayOut,
} from "./inAppBrowser.ts";

const IOS = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)";
const ANDROID_WV =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/AP2A.240805.005; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/138.0.7204.63 Mobile Safari/537.36";

const UA = {
  iosSafari: `${IOS} Version/18.5 Mobile/15E148 Safari/604.1`,
  iosChrome: `${IOS} CriOS/138.0.7204.156 Mobile/15E148 Safari/604.1`,
  iosFirefox: `${IOS} FxiOS/141.0 Mobile/15E148 Safari/605.1.15`,
  iosWebView: `${IOS} Mobile/15E148`,
  iosInstagram: `${IOS} Mobile/15E148 Instagram 389.0.0.29.112 (iPhone15,2; iOS 18_5; en_US; en; scale=3.00; 1179x2556; IABMV/1; 781285093)`,
  iosFacebook: `${IOS} Mobile/15E148 [FBAN/FBIOS;FBAV/519.0.0.43.109;FBBV/735871234;FBDV/iPhone15,2;FBMD/iPhone;FBSN/iOS;FBSV/18.5;FBSS/3;FBCR/;FBID/phone;FBLC/en_US;FBOP/80;FBRV/0;IABMV/1]`,
  iosMessenger: `${IOS} Mobile/15E148 [FBAN/MessengerForiOS;FBAV/512.0.0.42.109;FBBV/729371234;FBDV/iPhone15,2;FBMD/iPhone;FBSN/iOS;FBSV/18.5;FBSS/3;FBCR/;FBID/phone;FBLC/en_US;FBOP/5;FBRV/0;IABMV/1]`,
  iosThreads: `${IOS} Mobile/15E148 Barcelona 390.0.0.27.81 (iPhone15,2; iOS 18_5; en_US; en; scale=3.00; 1179x2556; IABMV/1; 783418273)`,
  iosLinkedIn: `${IOS} Mobile/15E148 [LinkedInApp]/9.31.1186`,
  iosTikTok: `${IOS} Mobile/15E148 musical_ly_40.6.0 JsSdk/2.0 NetType/WIFI Channel/App Store ByteLocale/en Region/US WKWebView/1 BytedanceWebview/d8a21c6`,
  iosSnapchat: `${IOS} Mobile/15E148 Snapchat/13.50.0.40 (like Safari/8621.2.5.10.8, panda)`,
  iosX: `${IOS} Mobile/15E148 Twitter for iPhone/10.98`,
  iosLine: `${IOS} Mobile/15E148 Safari Line/15.10.1`,
  iosWeChat: `${IOS} Mobile/15E148 MicroMessenger/8.0.60(0x18003c2f) NetType/WIFI Language/en`,
  iosGoogle: `${IOS} GSA/376.0.779964183 Mobile/15E148 Safari/604.1`,
  androidChrome: "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Mobile Safari/537.36",
  androidSamsung:
    "Mozilla/5.0 (Linux; Android 14; SAMSUNG SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/28.0 Chrome/130.0.0.0 Mobile Safari/537.36",
  androidWebView: ANDROID_WV,
  androidInstagram: `${ANDROID_WV} Instagram 389.0.0.49.87 Android (34/14; 420dpi; 1080x2400; Google/google; Pixel 8; shiba; shiba; en_US; 760512473)`,
  androidFacebook: `${ANDROID_WV} [FB_IAB/FB4A;FBAV/519.0.0.53.109;IABMV/1;]`,
  androidMessenger: `${ANDROID_WV} [FB_IAB/Orca-Android;FBAV/512.0.0.50.109;]`,
  androidTelegram: `${ANDROID_WV} Telegram-Android/11.14.1 (Google Pixel 8; Android 14; SDK 34; HIGH)`,
  androidTikTok: `${ANDROID_WV} trill_2023901040 JsSdk/1.0 NetType/WIFI Channel/googleplay AppName/musical_ly app_version/39.1.4 ByteLocale/en BytedanceWebview/d8a21c6`,
  androidWeChat: `${ANDROID_WV} MMWEBID/1234 MicroMessenger/8.0.60.2860(0x28003C35) WeChat/arm64 Weixin NetType/WIFI Language/en ABI/arm64`,
  androidWhatsApp: `${ANDROID_WV} WA4A/2.25.20.81`,
  macChrome: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36",
  facebookCrawler: "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
  telegramCrawler: "TelegramBot (like TwitterBot)",
};

const app = (ua: string, telegram = false) => detectInApp(ua, { telegram })?.app ?? null;
const PAGE = "https://thin.ly/@sdemian";

describe("detectInApp", () => {
  test("a phone's own browser, a computer and a link-preview crawler are not in an app", () => {
    for (const ua of [UA.iosSafari, UA.iosChrome, UA.iosFirefox, UA.androidChrome, UA.androidSamsung, UA.macChrome, UA.facebookCrawler, UA.telegramCrawler, ""]) {
      assert.equal(detectInApp(ua), null, ua);
    }
  });

  test("names each app's browser on iPhone", () => {
    assert.equal(app(UA.iosInstagram), "instagram");
    assert.equal(app(UA.iosFacebook), "facebook");
    assert.equal(app(UA.iosMessenger), "messenger");
    assert.equal(app(UA.iosThreads), "threads");
    assert.equal(app(UA.iosLinkedIn), "linkedin");
    assert.equal(app(UA.iosTikTok), "tiktok");
    assert.equal(app(UA.iosSnapchat), "snapchat");
    assert.equal(app(UA.iosX), "x");
    assert.equal(app(UA.iosLine), "line");
    assert.equal(app(UA.iosWeChat), "wechat");
    assert.equal(app(UA.iosGoogle), "google");
    assert.deepEqual(detectInApp(UA.iosInstagram), { app: "instagram", name: "Instagram", os: "ios" });
  });

  test("names each app's browser on Android", () => {
    assert.equal(app(UA.androidInstagram), "instagram");
    assert.equal(app(UA.androidFacebook), "facebook");
    assert.equal(app(UA.androidMessenger), "messenger");
    assert.equal(app(UA.androidTelegram), "telegram");
    assert.equal(app(UA.androidTikTok), "tiktok");
    assert.equal(app(UA.androidWeChat), "wechat");
    assert.equal(app(UA.androidWhatsApp), "whatsapp");
    assert.equal(detectInApp(UA.androidInstagram)?.os, "android");
  });

  test("Messenger isn't taken for Facebook, though it carries Facebook's tokens", () => {
    assert.equal(app(UA.iosMessenger), "messenger");
    assert.equal(app(UA.androidMessenger), "messenger");
    assert.equal(app(UA.androidFacebook), "facebook");
  });

  test("an app's browser that doesn't name itself is still one", () => {
    assert.deepEqual(detectInApp(UA.iosWebView), { app: "other", name: null, os: "ios" });
    assert.deepEqual(detectInApp(UA.androidWebView), { app: "other", name: null, os: "android" });
  });

  test("Telegram's iPhone browser is found by its bridge, not its user agent", () => {
    assert.equal(app(UA.iosWebView, true), "telegram");
    // Safari itself with no bridge stays Safari.
    assert.equal(app(UA.iosSafari, false), null);
  });
});

const IG_IOS: InApp = { app: "instagram", name: "Instagram", os: "ios" };
const on = (key: InApp["app"], os: InApp["os"]): InApp => ({ app: key, name: key, os });

describe("wayOut", () => {
  test("Android: an intent link to the default browser, tried on load where tested", () => {
    for (const key of ["instagram", "facebook", "messenger", "threads", "telegram", "line"] as const) {
      assert.deepEqual(wayOut(PAGE, on(key, "android")), {
        kind: "link",
        href: "intent://thin.ly/@sdemian#Intent;scheme=https;end",
        opensIn: "browser",
        popup: false,
        auto: true,
        tested: true,
      }, key);
    }
  });

  test("Android: TikTok gets the button only; WeChat and unknown web views the ⋯ instructions", () => {
    const tiktok = wayOut(PAGE, on("tiktok", "android"));
    assert.equal(tiktok.kind, "link");
    assert.equal(tiktok.kind === "link" && tiktok.auto, false);
    assert.equal(tiktok.kind === "link" && tiktok.tested, false);
    assert.deepEqual(wayOut(PAGE, on("wechat", "android")), { kind: "menu" });
    assert.deepEqual(wayOut(PAGE, on("other", "android")), { kind: "menu" });
    assert.deepEqual(wayOut(PAGE, on("whatsapp", "android")), { kind: "menu" });
  });

  test("iPhone: Instagram's own link, tried on load", () => {
    assert.deepEqual(wayOut(PAGE, IG_IOS), {
      kind: "link",
      href: "instagram://extbrowser/?url=https%3A%2F%2Fthin.ly%2F%40sdemian",
      opensIn: "browser",
      popup: false,
      auto: true,
      tested: true,
    });
  });

  test("iPhone: Facebook and Threads open Safari only from window.open on a tap", () => {
    for (const key of ["facebook", "threads"] as const) {
      assert.deepEqual(wayOut(PAGE, on(key, "ios")), {
        kind: "link",
        href: "x-safari-https://thin.ly/@sdemian",
        opensIn: "safari",
        popup: true,
        auto: false,
        tested: true,
      }, key);
    }
  });

  test("iPhone: Safari link on load in LinkedIn, LINE, Google and Telegram; on a tap in Messenger", () => {
    for (const key of ["linkedin", "line", "google", "telegram"] as const) {
      const way = wayOut(PAGE, on(key, "ios"));
      assert.equal(way.kind === "link" && way.auto && way.tested && !way.popup, true, key);
      assert.equal(way.kind === "link" && way.href, "x-safari-https://thin.ly/@sdemian", key);
    }
    const messenger = wayOut(PAGE, on("messenger", "ios"));
    assert.equal(messenger.kind === "link" && !messenger.auto && messenger.tested && !messenger.popup, true);
  });

  test("iPhone: TikTok, X, Snapchat and WeChat allow only their ⋯ menu", () => {
    for (const key of ["tiktok", "x", "snapchat", "wechat"] as const) {
      assert.deepEqual(wayOut(PAGE, on(key, "ios")), { kind: "menu" }, key);
    }
  });

  test("iPhone: an unnamed app's browser gets the Safari button, untested", () => {
    const way = wayOut(PAGE, on("other", "ios"));
    assert.equal(way.kind === "link" && way.href, "x-safari-https://thin.ly/@sdemian");
    assert.equal(way.kind === "link" && (way.auto || way.tested), false);
  });

  test("keeps the query, the #section and plain http", () => {
    assert.equal(androidIntent("https://thin.ly/@sdemian?view=public#links"), "intent://thin.ly/@sdemian?view=public#links#Intent;scheme=https;end");
    assert.equal(androidIntent("http://example.com/a"), "intent://example.com/a#Intent;scheme=http;end");
    const way = wayOut("https://thin.ly/@sdemian#support", on("linkedin", "ios"));
    assert.equal(way.kind === "link" && way.href, "x-safari-https://thin.ly/@sdemian#support");
  });
});

describe("autoWayOut", () => {
  test("only where the app follows it as the page loads", () => {
    assert.equal(autoWayOut(PAGE, null), null);
    assert.equal(autoWayOut(PAGE, IG_IOS), "instagram://extbrowser/?url=https%3A%2F%2Fthin.ly%2F%40sdemian");
    assert.equal(autoWayOut(PAGE, on("facebook", "ios")), null);
    assert.equal(autoWayOut(PAGE, on("messenger", "ios")), null);
    assert.equal(autoWayOut(PAGE, on("tiktok", "ios")), null);
    assert.equal(autoWayOut(PAGE, on("other", "ios")), null);
    assert.equal(autoWayOut(PAGE, on("telegram", "ios")), "x-safari-https://thin.ly/@sdemian");
    assert.equal(autoWayOut(PAGE, on("facebook", "android")), "intent://thin.ly/@sdemian#Intent;scheme=https;end");
    assert.equal(autoWayOut(PAGE, on("tiktok", "android")), null);
  });
});

describe("outboundLink", () => {
  const LINKEDIN = "https://www.linkedin.com/in/sdemian";

  test("a phone's own browser keeps every link as it is", () => {
    assert.equal(outboundLink(LINKEDIN, null), null);
  });

  test("Android: the phone picks the app that owns the address, or the browser", () => {
    assert.deepEqual(outboundLink(LINKEDIN, on("instagram", "android")), {
      href: "intent://www.linkedin.com/in/sdemian#Intent;scheme=https;end",
      popup: false,
    });
  });

  test("iPhone: out to Safari, or through Instagram's own link", () => {
    assert.deepEqual(outboundLink(LINKEDIN, on("telegram", "ios")), { href: `x-safari-${LINKEDIN}`, popup: false });
    assert.deepEqual(outboundLink(LINKEDIN, on("facebook", "ios")), { href: `x-safari-${LINKEDIN}`, popup: true });
    assert.deepEqual(outboundLink(LINKEDIN, IG_IOS), {
      href: "instagram://extbrowser/?url=https%3A%2F%2Fwww.linkedin.com%2Fin%2Fsdemian",
      popup: false,
    });
  });

  test("the app's own site stays a plain link, so the app opens it itself", () => {
    assert.equal(outboundLink("https://www.instagram.com/sdemian", IG_IOS), null);
    assert.equal(outboundLink("https://instagram.com/sdemian", on("instagram", "android")), null);
    assert.equal(outboundLink("https://x.com/sdemian", on("x", "ios")), null);
    assert.equal(outboundLink("https://m.facebook.com/sdemian", on("facebook", "android")), null);
    // …but another app's site still leaves.
    assert.notEqual(outboundLink("https://www.facebook.com/sdemian", IG_IOS), null);
  });

  test("untested or blocked apps, and non-web addresses, keep the link", () => {
    assert.equal(outboundLink(LINKEDIN, on("tiktok", "ios")), null);
    assert.equal(outboundLink(LINKEDIN, on("tiktok", "android")), null);
    assert.equal(outboundLink(LINKEDIN, on("other", "ios")), null);
    assert.equal(outboundLink(LINKEDIN, on("other", "android")), null);
    assert.equal(outboundLink("mailto:me@example.com", on("instagram", "android")), null);
    assert.equal(outboundLink("not a url", on("instagram", "android")), null);
  });
});

test("inAppBrowserName", () => {
  assert.equal(inAppBrowserName(IG_IOS), "Instagram’s browser");
  assert.equal(inAppBrowserName({ app: "threads", name: "Threads", os: "ios" }), "Threads’ browser");
  assert.equal(inAppBrowserName({ app: "other", name: null, os: "ios" }), "an app’s built-in browser");
});
