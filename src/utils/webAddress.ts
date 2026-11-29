// What people paste is rarely a perfect URL: "example.com/menu", " https://x.co ",
// a link copied with a trailing space. Accept what a person would call a web
// address and give back a full one — or null when it isn't one.

export function normalizeWebAddress(input: string): string | null {
  let value = input.trim();
  if (!value) return null;
  if (!/^https?:\/\//i.test(value)) value = `https://${value}`;
  try {
    const url = new URL(value);
    return url.hostname.includes(".") ? url.toString() : null;
  } catch {
    return null;
  }
}

export const NOT_A_WEB_ADDRESS = "That doesn't look like a web address. Try something like example.com/menu.";

/** "https://www.example.com/a/b?utm=x" → "example.com/a/b" — for showing, not for linking. */
export function displayAddress(url: string): string {
  try {
    const parsed = new URL(url);
    const path = parsed.pathname === "/" ? "" : parsed.pathname.replace(/\/$/, "");
    return `${parsed.hostname.replace(/^www\./, "")}${path}`;
  } catch {
    return url.replace(/^https?:\/\//i, "");
  }
}

/** The host alone, without "www." — "" when the address can't be read. */
export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}
