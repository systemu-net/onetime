// node --test (npm test). Tag links and where Enter goes in search.
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { cleanQuery, enterTarget, tagPath, tagPostPath, tagSequence } from "./searchQuery.ts";

const result = {
  people: [
    { handle: "mariana", display_name: "Mariana", avatar_url: null, verified: false, bio: null, followers_count: 3 },
    { handle: "maria", display_name: "Maria Ortiz", avatar_url: null, verified: true, bio: null, followers_count: 9 },
  ],
  tags: [
    { name: "mariachi", posts_count: 2 },
    { name: "maria", posts_count: 1 },
  ],
};

describe("tagPath", () => {
  test("is lowercase, without the #, and safe in an address", () => {
    assert.equal(tagPath("#Animation"), "/tags/animation");
    assert.equal(tagPath("Café"), "/tags/caf%C3%A9");
  });
});

describe("a post opened over its tag's page", () => {
  test("has the tag's address, then the post's", () => {
    assert.equal(tagPostPath("#Animation", "@maria", "UAFrFPt"), "/tags/animation/@maria/p/UAFrFPt");
    assert.equal(tagPostPath("art", "demo", "X1"), "/tags/art/@demo/p/X1");
  });

  test("steps through the tag's posts when it's one of them, else its creator's", () => {
    const codes = ["a1", "b2", "c3"];
    assert.equal(tagSequence(codes, "b2"), codes);
    assert.equal(tagSequence(codes, "zz"), null);
    assert.equal(tagSequence(codes, undefined), null);
  });
});

describe("cleanQuery", () => {
  test("squeezes spaces and keeps it short", () => {
    assert.equal(cleanQuery("  maria   ortiz "), "maria ortiz");
    assert.equal(cleanQuery("x".repeat(80)).length, 50);
  });
});

describe("enterTarget", () => {
  test("goes to an exact @handle before anyone else", () => {
    assert.equal(enterTarget("Maria", result), "/@maria");
    assert.equal(enterTarget("@mari", result), "/@mariana");
  });

  test("goes to a #tag: the exact one, else the first, else the tag typed", () => {
    assert.equal(enterTarget("#maria", result), "/tags/maria");
    assert.equal(enterTarget("#mari", result), "/tags/mariachi");
    assert.equal(enterTarget("#brandnew", { people: [], tags: [] }), "/tags/brandnew");
    assert.equal(enterTarget("#not a tag", { people: [], tags: [] }), null);
  });

  test("falls back to the first tag, and nowhere when nothing matches", () => {
    assert.equal(enterTarget("mari", { people: [], tags: result.tags }), "/tags/mariachi");
    assert.equal(enterTarget("@nobody", { people: [], tags: result.tags }), null);
    assert.equal(enterTarget("  ", result), null);
  });
});
