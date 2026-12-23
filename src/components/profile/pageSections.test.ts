// node --test (npm test). Which parts of a creator's page show, and to whom.
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { pageSections, type SectionInput } from "./pageSections.ts";

const base: SectionInput = {
  mode: "visitor",
  postsEnabled: true,
  postsCount: 6,
  linksCount: 3,
  support: { live: true, emoji: "☕", wallCount: 0 },
  members: { enabled: true, tiersCount: 1, isMember: false },
};

const sections = (change: Partial<SectionInput> = {}) => pageSections({ ...base, ...change });

describe("tabs", () => {
  test("shop and exclusive posts are discoverable only with content or owner tools", () => {
    assert.deepEqual(sections({ shop: true, exclusivesCount: 2 }).tabs, ["posts", "shop", "exclusives", "links"]);
    assert.deepEqual(sections({ shop: true, exclusivesCount: 0, mode: "owner" }).tabs, ["posts", "shop", "exclusives", "links"]);
    assert.deepEqual(sections({ shop: true, postsCount: 0, linksCount: 0, support: { live: false, wallCount: 0 } }).tabs, ["shop"]);
    assert.deepEqual(sections({ exclusivesCount: 0, mode: "preview" }).tabs, ["posts", "links"]);
  });
  test("posts first, then links", () => {
    assert.deepEqual(sections().tabs, ["posts", "links"]);
    assert.equal(sections().defaultTab, "posts");
  });

  test("visitors don't get an empty Posts tab, or an empty Links tab beside posts", () => {
    assert.deepEqual(sections({ postsCount: 0 }).tabs, ["links"]);
    assert.deepEqual(sections({ linksCount: 0 }).tabs, ["posts"]);
  });

  test("a standalone support page never advertises missing links", () => {
    assert.deepEqual(sections({ postsEnabled: false, linksCount: 0 }).tabs, []);
    assert.deepEqual(sections({ postsEnabled: false, linksCount: 0, support: { live: true, wallCount: 1 } }).tabs, ["supporters"]);
    assert.deepEqual(sections({ postsEnabled: false, linksCount: 0, support: { live: false, wallCount: 0 } }).tabs, ["links"]);
    assert.equal(sections({ postsEnabled: false }).defaultTab, "links");
  });

  test("the owner gets both tabs, to fill them", () => {
    assert.deepEqual(sections({ mode: "owner", postsCount: 0, linksCount: 0 }).tabs, ["posts", "links"]);
  });

  test("preview follows the visitor rules", () => {
    assert.deepEqual(sections({ mode: "preview", postsCount: 0 }).tabs, ["links"]);
  });
});

describe("support and membership", () => {
  test("owners manage paid tiers instead of joining them, but preview keeps the visitor action", () => {
    const owner = sections({ mode: "owner" });
    assert.equal(owner.members, "tiers");
    assert.equal(owner.heroJoin, null);
    assert.equal(sections({ mode: "preview" }).heroJoin, "Join");
  });

  test("a live card, the wall and Join for visitors", () => {
    const s = sections({ support: { ...base.support, wallCount: 2 } });
    assert.deepEqual(s.tabs, ["posts", "links", "supporters"]);
    assert.equal(s.support, "card");
    assert.equal(s.wall, true);
    assert.equal(s.members, "tiers");
    assert.equal(s.heroSupport, "☕ Support");
    assert.equal(s.heroJoin, "Join");
    assert.equal(s.showBar, true);
  });

  test("nothing in its place for visitors when support isn't live", () => {
    const s = sections({ support: { live: false, wallCount: 0 } });
    assert.equal(s.support, null);
    assert.equal(s.members, null);
    assert.equal(s.wall, false);
    assert.equal(s.heroSupport, null);
    assert.equal(s.heroJoin, null);
    assert.equal(s.showBar, false);
  });

  test("closing payments keeps existing memberships and owner controls available", () => {
    const support = { live: false, wallCount: 0 };
    assert.equal(sections({ support, mode: "owner" }).members, "tiers");
    for (const members of [{ ...base.members, isMember: true }, { ...base.members, tiersCount: 0, returning: true }]) {
      const s = sections({ support, members });
      assert.equal(s.members, "tiers");
      assert.equal(s.showBar, true);
      assert.equal(s.heroSupport, null);
      assert.equal(s.heroJoin, null);
    }
  });

  test("the owner gets prompts to set up what's missing, and no bottom bar (the $ at the top opens them)", () => {
    const s = sections({ mode: "owner", support: { live: false, wallCount: 0 }, members: { enabled: true, tiersCount: 0, isMember: false } });
    assert.equal(s.support, "placeholder");
    assert.equal(s.members, "owner-empty");
    assert.equal(s.showBar, false);
    assert.equal(sections({ mode: "owner" }).showBar, false);
  });

  test("the owner's preview keeps the visitors' bar", () => {
    assert.equal(sections({ mode: "preview" }).showBar, true);
    assert.equal(sections({ mode: "preview", support: { live: false, wallCount: 0 } }).showBar, false);
  });

  test("monthly supporters without tiers can see their confirmation and current membership", () => {
    const members = { enabled: true, tiersCount: 0, isMember: false };
    assert.equal(sections({ members: { ...members, returning: true } }).members, "tiers");
    assert.equal(sections({ members: { ...members, isMember: true } }).members, "tiers");
    assert.equal(sections({ members: { ...members, returning: true } }).heroJoin, null);
  });

  test("members never see Join again, and no tiers means no membership section", () => {
    assert.equal(sections({ members: { enabled: true, tiersCount: 1, isMember: true } }).heroJoin, null);
    assert.equal(sections({ members: { enabled: true, tiersCount: 0, isMember: false } }).members, null);
    assert.equal(sections({ members: { enabled: false, tiersCount: 2, isMember: false } }).members, null);
  });

  test("an empty wall stays hidden, and the creator's own emoji leads the button", () => {
    assert.equal(sections({ support: { live: true, emoji: "🍕", wallCount: 0 } }).wall, false);
    assert.equal(sections({ support: { live: true, emoji: "🍕", wallCount: 0 } }).heroSupport, "🍕 Support");
  });

  test("no bar when there's nothing to open", () => {
    const s = sections({ support: { live: false, wallCount: 0 }, members: { enabled: false, tiersCount: 0, isMember: false } });
    assert.equal(s.showBar, false);
  });
});
