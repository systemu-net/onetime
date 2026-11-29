// Where a visitor first came from — a sales rep's or a friend's referral code
// (?ref=), UTM tags, the page they landed on and the site that sent them — kept
// for 30 days so it can travel with the signup and credit the right person in
// the sales cockpit. First touch wins: a later link does not overwrite it.
//
// Nothing is sent anywhere until the visitor creates an account.

const KEY = "thinly:signup_source";
const TTL_MS = 30 * 24 * 60 * 60 * 1000;
const PARAM_KEYS = ["ref", "utm_source", "utm_medium", "utm_campaign", "utm_content"] as const;

export interface SignupSource {
  params: Partial<Record<(typeof PARAM_KEYS)[number], string>>;
  landing: string;
  referrer: string;
  at: number;
}

function read(): SignupSource | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as SignupSource;
    if (!value || typeof value.at !== "number" || Date.now() - value.at > TTL_MS) {
      localStorage.removeItem(KEY);
      return null;
    }
    return value;
  } catch {
    return null;
  }
}

/** Call once when the app loads. */
export function captureSignupSource(): void {
  if (read()) return;
  const search = new URLSearchParams(window.location.search);
  const params: SignupSource["params"] = {};
  for (const key of PARAM_KEYS) {
    const value = search.get(key)?.trim();
    if (value) params[key] = value.slice(0, 120);
  }
  if (Object.keys(params).length === 0) return;

  let referrer = "";
  try {
    if (document.referrer && new URL(document.referrer).host !== window.location.host) referrer = document.referrer;
  } catch {
    /* unreadable referrer */
  }
  const source: SignupSource = {
    params,
    landing: `${window.location.pathname}${window.location.search}`.slice(0, 300),
    referrer: referrer.slice(0, 300),
    at: Date.now(),
  };
  try {
    localStorage.setItem(KEY, JSON.stringify(source));
  } catch {
    /* storage unavailable: the signup is simply not credited */
  }
}

/** What to send with a signup request, or undefined for an organic visit. */
export function signupSourceForRequest(): Omit<SignupSource, "at"> | undefined {
  const source = read();
  if (!source) return undefined;
  return { params: source.params, landing: source.landing, referrer: source.referrer };
}
