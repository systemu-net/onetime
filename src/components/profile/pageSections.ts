// Which parts of a creator's page show, and to whom (CREATOR_PAGES.md §1).
// Pure, so the rules are tested on their own (`npm test`).
//
//   visitor  anyone else, signed in or not
//   preview  the owner looking at their page as visitors do
//   owner    the owner, with the page's edit controls

export type PageMode = "visitor" | "preview" | "owner";
export type PageTab = "posts" | "links" | "supporters" | "shop" | "exclusives";

export type SectionInput = {
  mode: PageMode;
  postsEnabled: boolean;
  postsCount: number;
  exclusivesCount?: number;
  shop?: boolean;
  /** Links visitors can see (shown, and working). */
  linksCount: number;
  /** `live`: the Support card takes payments on this page. */
  support: { live: boolean; emoji?: string | null; wallCount: number };
  members: { enabled: boolean; tiersCount: number; isMember: boolean; returning?: boolean };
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
  showBar: boolean;
};

export function pageSections(input: SectionInput): Sections {
  const owner = input.mode === "owner";
  // Owners see a section they can fill; visitors only see what has something in it.
  const posts = input.postsEnabled && (input.postsCount > 0 || owner);
  const wall = input.support.live && input.support.wallCount > 0;
  const links = input.linksCount > 0 || owner || (!posts && !input.support.live && !input.shop);
  const tabs: PageTab[] = [];
  if (posts) tabs.push("posts");
  if (input.shop) tabs.push("shop");
  if (input.postsEnabled && input.members.enabled && (input.exclusivesCount || (owner && input.exclusivesCount === 0))) tabs.push("exclusives");
  if (links) tabs.push("links");
  if (wall) tabs.push("supporters");

  const emoji = input.support.emoji?.trim() || "☕";
  const support = input.support.live ? "card" : owner ? "placeholder" : null;
  // Monthly support has the same Stripe return as a tier, even on a page
  // that has never offered tiers.
  const hasMembers = ((input.support.live || owner) && input.members.tiersCount > 0) || input.members.isMember || input.members.returning;
  const members = input.members.enabled && hasMembers ? "tiers" : owner && input.members.enabled ? "owner-empty" : null;

  const heroSupport = support === "card" ? `${emoji} Support` : null;
  const heroJoin = !owner && members === "tiers" && input.members.tiersCount > 0 && !input.members.isMember && input.support.live ? "Join" : null;

  // The owner opens the same sheet from the "$" button at the top of their
  // page (OwnerBar) instead: a bar pinned to the bottom of their own page got
  // in the way of editing it (2026-12-21). Preview shows the visitors' bar.

  return {
    tabs,
    defaultTab: tabs[0] ?? "links",
    support,
    members,
    wall,
    heroSupport,
    heroJoin,
    showBar: !owner && (support === "card" || members === "tiers"),
  };
}
