// node --test (npm test). Where the launch wizard sends a Supporters campaign.
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { ownPageDestination, samePage } from "./ownPage.ts";

const PAGE = "https://thin.ly/@maria";

describe("samePage", () => {
  test("matches the page however it was typed", () => {
    for (const typed of ["thin.ly/@maria", "http://www.thin.ly/@Maria/", "https://thin.ly/@maria?utm_source=ig", "  HTTPS://THIN.LY/@MARIA#top "]) {
      assert.equal(samePage(typed, PAGE), true, typed);
    }
  });

  test("tells other pages apart, and never matches an empty field", () => {
    assert.equal(samePage("https://thin.ly/@mariana", PAGE), false);
    assert.equal(samePage("https://thin.ly/@maria/posts", PAGE), false);
    assert.equal(samePage("https://maria.example", PAGE), false);
    assert.equal(samePage("", ""), false);
  });
});

describe("ownPageDestination", () => {
  test("fills an empty field with the customer's page", () => {
    assert.equal(ownPageDestination("", PAGE, null), PAGE);
    assert.equal(ownPageDestination("   ", PAGE, null), PAGE);
  });

  test("keeps filling what it filled in before, when the goal changes back", () => {
    assert.equal(ownPageDestination(PAGE, PAGE, PAGE), PAGE);
  });

  test("leaves an address the customer chose alone", () => {
    assert.equal(ownPageDestination("maria-ceramics.example", PAGE, null), null);
    assert.equal(ownPageDestination("maria-ceramics.example", PAGE, PAGE), null);
  });

  test("does nothing until the page is known", () => {
    assert.equal(ownPageDestination("", null, null), null);
  });
});
