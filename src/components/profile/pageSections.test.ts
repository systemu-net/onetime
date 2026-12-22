// node --test (npm test). Which parts of a creator's page show, and to whom.
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { pageSections, type SectionInput } from "./pageSections.ts";

const base: SectionInput = {
  mode: "visitor",
  postsEnabled: true,
  postsCount: 6,
  linksCount: 3,
  support: { live: true, emoji: "☕", wallCount: 2 },
  members: { enabled: true, tiersCount: 1, isMember: false },
};

const sections = (change: Partial<SectionInput> = {}) => pageSections({ ...base, ...change });

describe("tabs", () => {
  test("posts first, then links", () => {
    assert.deepEqual(sections().tabs, ["posts", "links"]);
    assert.equal(sections().defaultTab, "posts");
  });

  test("visitors don't get an empty Posts tab, or an empty Links tab beside posts", () => {
    assert.deepEqual(sections({ postsCount: 0 }).tabs, ["links"]);
    assert.deepEqual(sections({ linksCount: 0 }).tabs, ["posts"]);
  });

  test("with posts off, the page is its links (even none yet)", () => {
    assert.deepEqual(sections({ postsEnabled: false, linksCount: 0 }).tabs, ["links"]);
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
  test("a live card, the wall and Join for visitors", () => {
    const s = sections();
    assert.equal(s.support, "card");
    assert.equal(s.wall, true);
    assert.equal(s.members, "tiers");
    assert.equal(s.heroSupport, "☕ Support");
    assert.equal(s.heroJoin, "Join");
    assert.equal(s.barLabel, "☕ Support · Join");
  });

  test("nothing in its place for visitors when support isn't live", () => {
    const s = sections({ support: { live: false, wallCount: 0 } });
    assert.equal(s.support, null);
    assert.equal(s.wall, false);
    assert.equal(s.heroSupport, null);
    assert.equal(s.barLabel, "Join");
  });

  test("the owner gets prompts to set up what's missing, and no bottom bar (the $ at the top opens them)", () => {
    const s = sections({ mode: "owner", support: { live: false, wallCount: 0 }, members: { enabled: true, tiersCount: 0, isMember: false } });
    assert.equal(s.support, "placeholder");
    assert.equal(s.members, "owner-empty");
    assert.equal(s.barLabel, null);
    assert.equal(sections({ mode: "owner" }).barLabel, null);
  });

  test("the owner's preview keeps the visitors' bar", () => {
    assert.equal(sections({ mode: "preview" }).barLabel, "☕ Support · Join");
    assert.equal(sections({ mode: "preview", support: { live: false, wallCount: 0 } }).barLabel, "Join");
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
    assert.equal(s.barLabel, null);
  });
});
