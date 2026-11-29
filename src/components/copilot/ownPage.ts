// The Supporters goal sends people to the customer's own thin.ly page unless
// they chose another page. Pure, so `npm test` checks the rules the launch
// wizard follows.

/** The same page however it was typed: scheme, www, case, query and trailing slash aside. */
export function samePage(a: string, b: string): boolean {
  const key = (url: string) =>
    url
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, "")
      .replace(/^www\./, "")
      .replace(/[?#].*$/, "")
      .replace(/\/+$/, "");
  return key(a) !== "" && key(a) === key(b);
}

/**
 * What the destination field should hold once the Supporters goal is picked:
 * the customer's own page when the field is empty, or still holds what
 * thin.ly filled in earlier; null to leave it alone, because an address the
 * customer typed is theirs.
 */
export function ownPageDestination(current: string, ownPageUrl: string | null, filled: string | null): string | null {
  if (!ownPageUrl) return null;
  const url = current.trim();
  if (url !== "" && url !== filled) return null;
  return ownPageUrl;
}
