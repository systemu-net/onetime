/**
 * Where a creator's social icons point. A tap on a phone opens the network's
 * app only when the link goes straight to an address the app owns: iPhone
 * hands an address to an app only when nothing redirects first, and
 * linkedin.com, for one, redirects to www.linkedin.com. So the bare handles
 * get each network's own address, and pasted links to its other forms
 * (m.facebook.com, twitter.com, threads.net…) are moved to it.
 *
 * Plain functions (socialPlatforms.tsx adds the names and icons).
 */

// Prefix that turns a bare handle into a URL, at the address the app owns.
// Platforms without one store a full URL (Mastodon, Substack, Discord) or an
// email address.
export const SOCIAL_BASE: Record<string, string> = {
  instagram: "https://www.instagram.com/",
  x: "https://x.com/",
  tiktok: "https://www.tiktok.com/@",
  facebook: "https://www.facebook.com/",
  linkedin: "https://www.linkedin.com/in/",
  youtube: "https://www.youtube.com/@",
  spotify: "https://open.spotify.com/user/",
  threads: "https://www.threads.com/@",
  bluesky: "https://bsky.app/profile/",
  telegram: "https://t.me/",
  github: "https://github.com/",
};

// Other forms of a network's address, and the one its app owns.
const OWN_ADDRESS: Record<string, string> = {
  "instagram.com": "www.instagram.com",
  "m.instagram.com": "www.instagram.com",
  "facebook.com": "www.facebook.com",
  "m.facebook.com": "www.facebook.com",
  "web.facebook.com": "www.facebook.com",
  "fb.com": "www.facebook.com",
  "www.fb.com": "www.facebook.com",
  "linkedin.com": "www.linkedin.com",
  "m.linkedin.com": "www.linkedin.com",
  "youtube.com": "www.youtube.com",
  "m.youtube.com": "www.youtube.com",
  "tiktok.com": "www.tiktok.com",
  "m.tiktok.com": "www.tiktok.com",
  "twitter.com": "x.com",
  "www.twitter.com": "x.com",
  "mobile.twitter.com": "x.com",
  "www.x.com": "x.com",
  "mobile.x.com": "x.com",
  "threads.net": "www.threads.com",
  "www.threads.net": "www.threads.com",
  "threads.com": "www.threads.com",
};

/** A link to a social network, moved to the address its app owns (and to https). Other links come back as they are. */
export function ownAddress(url: string): string {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return url;
  }
  const own = OWN_ADDRESS[parsed.hostname.toLowerCase()];
  if (!own || !/^https?:$/.test(parsed.protocol)) return url;
  parsed.protocol = "https:";
  parsed.hostname = own;
  return parsed.toString();
}

/** Turn a stored handle or URL into the icon's link. */
export function socialHref(key: string, value: string): string {
  const v = (value ?? "").trim();
  if (!v) return "#";
  if (key === "email") return v.startsWith("mailto:") ? v : `mailto:${v}`;
  if (/^https?:\/\//i.test(v)) return ownAddress(v);
  const base = SOCIAL_BASE[key];
  return base ? `${base}${v.replace(/^@/, "")}` : `https://${v}`;
}
