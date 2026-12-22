// node --test (npm test). The page-address rules the claim box and the
// register page check before asking the server.
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { claimSearch, claimedHandle, cleanHandleInput, handleProblem, typedUnusable } from "./handles.ts";

describe("cleanHandleInput", () => {
  test("keeps what an address can hold, in lowercase", () => {
    assert.equal(cleanHandleInput("Mira.Bakes_2-go"), "mira.bakes_2-go");
  });

  test("drops an @, spaces and anything else an address can't have", () => {
    assert.equal(cleanHandleInput("@Mira's Bakery!"), "mirasbakery");
    assert.equal(cleanHandleInput("мира"), "");
  });

  test("writes accented letters as plain ones", () => {
    assert.equal(cleanHandleInput("Café"), "cafe");
    assert.equal(cleanHandleInput("José Muñoz"), "josemunoz");
    assert.equal(cleanHandleInput("İpek.Çelik"), "ipek.celik");
  });

  test("stops at 30 characters", () => {
    assert.equal(cleanHandleInput("a".repeat(40)).length, 30);
  });
});

describe("typedUnusable", () => {
  test("true when the last thing typed was left out", () => {
    assert.equal(typedUnusable("mira!", "mira"), true);
    assert.equal(typedUnusable("mi ra", "mira"), true);
    assert.equal(typedUnusable("м", ""), true);
  });

  test("true when none of what replaced the name can be used", () => {
    assert.equal(typedUnusable("мира", "mira"), true);
  });

  test("false when something went in or was deleted", () => {
    assert.equal(typedUnusable("mira.", "mira"), false);
    assert.equal(typedUnusable("miraé", "mira"), false);
    assert.equal(typedUnusable("mir", "mira"), false);
    assert.equal(typedUnusable("", "mira"), false);
    assert.equal(typedUnusable("José García", ""), false);
  });

  test("false for an @ in front, which the field already shows", () => {
    assert.equal(typedUnusable("@", ""), false);
    assert.equal(typedUnusable("@mira", "mira"), false);
  });
});

describe("handleProblem", () => {
  test("none for an address the server could give", () => {
    assert.equal(handleProblem("mira"), null);
    assert.equal(handleProblem("m2"), null);
    assert.equal(handleProblem("a".repeat(30)), null);
  });

  test("too short, too long or the wrong characters", () => {
    assert.equal(handleProblem(""), "too_short");
    assert.equal(handleProblem("m"), "too_short");
    assert.equal(handleProblem("a".repeat(31)), "too_long");
    assert.equal(handleProblem("bad space"), "invalid");
    assert.equal(handleProblem("Mira"), "invalid");
  });
});

describe("a claim on its way to sign-up", () => {
  test("arrives as it left", () => {
    assert.equal(claimSearch("mira.bakes"), "?handle=mira.bakes");
    assert.equal(claimedHandle(claimSearch("mira.bakes")), "mira.bakes");
  });

  test("is read the way the server writes it", () => {
    assert.equal(claimedHandle("?handle=%40MiraBakes%20"), "mirabakes");
  });

  test("is left out when there's none or it could never be an address", () => {
    assert.equal(claimedHandle(""), null);
    assert.equal(claimedHandle("?handle="), null);
    assert.equal(claimedHandle("?ref=friend"), null);
    assert.equal(claimedHandle("?handle=m"), null);
    assert.equal(claimedHandle("?handle=%3Cb%3Ehi%3C%2Fb%3E"), null);
    assert.equal(claimedHandle(`?handle=${"a".repeat(31)}`), null);
  });
});
