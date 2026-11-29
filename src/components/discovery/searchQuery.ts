// Small rules behind search and #tag links (CREATOR_PAGES.md, Phase 6). No React
// here, so it's unit-tested (searchQuery.test.ts).
import type { SearchResult } from "@/types/discovery";

/** A tag's page: /tags/animation, whatever the capitals or a leading #. */
export function tagPath(name: string): string {
  return `/tags/${encodeURIComponent(name.replace(/^#/, "").toLocaleLowerCase())}`;
}

/** A post opened over its tag's page: /tags/animation/@maria/p/<code>. */
export function tagPostPath(name: string, handle: string, code: string): string {
  return `${tagPath(name)}/@${handle.replace(/^@/, "")}/p/${code}`;
}

/**
 * Which posts the open one steps through: the tag's, when it's among them.
 * A post that isn't (a link to one further down, not loaded yet) steps
 * through its own creator's posts instead.
 */
export function tagSequence(codes: string[], open: string | undefined): string[] | null {
  return open && codes.includes(open) ? codes : null;
}

/** What's typed, as the server reads it. */
export function cleanQuery(query: string): string {
  return query.normalize("NFKC").replace(/\s+/g, " ").trim().slice(0, 50);
}

/**
 * Where Enter goes: "#anim" to that tag (or the first tag found), "@mar" to
 * that page (or the first person), anything else to an exact @handle, then
 * the first person, then the first tag. null when there's nowhere to go.
 */
export function enterTarget(query: string, result: SearchResult | null): string | null {
  const text = cleanQuery(query).toLocaleLowerCase();
  const bare = text.replace(/^[#@]/, "");
  if (!bare) return null;
  const people = result?.people ?? [];
  const tags = result?.tags ?? [];
  const person = (handle: string) => `/@${handle}`;

  if (text.startsWith("#")) {
    const exact = tags.find((tag) => tag.name === bare);
    if (exact) return tagPath(exact.name);
    if (tags[0]) return tagPath(tags[0].name);
    return /^[\p{L}][\p{L}\p{N}_]*$/u.test(bare) ? tagPath(bare) : null;
  }
  const exactPerson = people.find((profile) => profile.handle.toLocaleLowerCase() === bare);
  if (exactPerson) return person(exactPerson.handle);
  if (people[0]) return person(people[0].handle);
  if (text.startsWith("@")) return null;
  return tags[0] ? tagPath(tags[0].name) : null;
}
