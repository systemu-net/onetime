// Which parts of a creator's page show, and to whom (CREATOR_PAGES.md §1).
// Pure, so the rules are tested on their own (`npm test`).
//
//   visitor  anyone else, signed in or not
//   preview  the owner looking at their page as visitors do
//   owner    the owner, with the page's edit controls

export type PageMode = "visitor" | "preview" | "owner";
export type PageTab = "posts" | "links";

export type SectionInput = {
  mode: PageMode;
  postsEnabled: boolean;
  postsCount: number;
  /** Links visitors can see (shown, and working). */
  linksCount: number;
  /** `live`: the Support card takes payments on this page. */
  support: { live: boolean; emoji?: string | null; wallCount: number };
  members: { enabled: boolean; tiersCount: number; isMember: boolean };
};

export type Sections = {
  tabs: PageTab[];
  defaultTab: PageTab;
  /** "placeholder": the owner's prompt to set support up. */
  support: "card" | "placeholder" | null;
  /** "owner-empty": the owner's prompt to offer a membership. */
  members: "tiers" | "owner-empty" | null;
  /** The recent supporters wall. */
  wall: boolean;
  heroSupport: string | null;
  heroJoin: string | null;
  /** The phone's bottom bar, which opens support and membership: visitors' only. */
  barLabel: string | null;
};

export function pageSections(input: SectionInput): Sections {
  const owner = input.mode === "owner";
  // Owners see a section they can fill; visitors only see what has something in it.
  const posts = input.postsEnabled && (input.postsCount > 0 || owner);
  const links = input.linksCount > 0 || !posts || owner;
  const tabs: PageTab[] = [];
  if (posts) tabs.push("posts");
  if (links) tabs.push("links");

  const emoji = input.support.emoji?.trim() || "☕";
  const support = input.support.live ? "card" : owner ? "placeholder" : null;
  const members =
    input.members.enabled && input.members.tiersCount > 0 ? "tiers" : owner && input.members.enabled ? "owner-empty" : null;
  const wall = input.support.live && input.support.wallCount > 0;

  const heroSupport = support === "card" ? `${emoji} Support` : null;
  const heroJoin = members === "tiers" && !input.members.isMember ? "Join" : null;

  // The owner opens the same sheet from the "$" button at the top of their
  // page (OwnerBar) instead: a bar pinned to the bottom of their own page got
  // in the way of editing it (2026-12-21). Preview shows the visitors' bar.
  const bar: string[] = [];
  if (!owner) {
    if (support === "card") bar.push(`${emoji} Support`);
    if (heroJoin) bar.push(heroJoin);
  }

  return {
    tabs,
    defaultTab: tabs[0] ?? "links",
    support,
    members,
    wall,
    heroSupport,
    heroJoin,
    barLabel: bar.length > 0 ? bar.join(" · ") : null,
  };
}
