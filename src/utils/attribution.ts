// Remembers how a visitor arrived at a creator's page — the thin.ly click id,
// UTM tags and the referring site — for the length of the tab session, so a
// support payment made a few minutes later can still be credited to the link
// that brought them. Nothing here is sent anywhere until the visitor chooses
// to support.

const KEY = "thinly:arrival";

export interface Arrival {
  cid: string | null;
  utm: { source?: string; medium?: string; campaign?: string };
  referrer: string;
}

/** Call once when the page loads. Keeps the first arrival of the session. */
export function captureArrival(): Arrival {
  const existing = readArrival();
  const params = new URLSearchParams(window.location.search);
  const cid = params.get("tly_cid");
  const utm = {
    source: params.get("utm_source") ?? undefined,
    medium: params.get("utm_medium") ?? undefined,
    campaign: params.get("utm_campaign") ?? undefined,
  };
  const hasFresh = Boolean(cid || utm.source);

  if (existing && !hasFresh) return existing;

  const arrival: Arrival = {
    cid: cid && /^[A-Za-z0-9_-]{8,40}$/.test(cid) ? cid : (existing?.cid ?? null),
    utm: utm.source ? utm : (existing?.utm ?? {}),
    referrer: existing?.referrer ?? externalReferrer(),
  };
  try {
    sessionStorage.setItem(KEY, JSON.stringify(arrival));
  } catch {
    /* storage unavailable: attribution is simply less precise */
  }
  return arrival;
}

export function readArrival(): Arrival | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Arrival) : null;
  } catch {
    return null;
  }
}

function externalReferrer(): string {
  try {
    const referrer = document.referrer;
    if (!referrer) return "";
    return new URL(referrer).host === window.location.host ? "" : referrer;
  } catch {
    return "";
  }
}
