// node --test (npm test). What Home's setup steps say.
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { pageAddress, setupHeading, setupSteps, type SetupFacts } from "./pageSetup.ts";

const money = (cents: number, currency: string) => `${currency === "USD" ? "$" : `${currency} `}${cents / 100}`;

function facts(overrides: Partial<SetupFacts> = {}): SetupFacts {
  return {
    payments: true,
    steps: [
      { key: "page", done: false },
      { key: "support", done: false },
      { key: "share", done: false },
      { key: "first_support", done: false },
    ],
    done: 0,
    total: 4,
    next: "page",
    page: { handle: "maria", url: "https://thin.ly/@maria", public: true, photo: false, bio: false, links: 0 },
    stripe: { connected: false, ready: false },
    support_on: false,
    share: { link: null, qr: false, scans: 0, opens: 0, followers: 0 },
    supporters: 0,
    member_payments: 0,
    earned_cents: 0,
    currency: "USD",
    ...overrides,
  };
}

const byKey = (list: ReturnType<typeof setupSteps>) => Object.fromEntries(list.map((step) => [step.key, step]));

describe("Home's setup steps", () => {
  test("number the steps the server sends and mark the next one", () => {
    const list = setupSteps(facts(), money);
    assert.deepEqual(
      list.map((step) => [step.label, step.title, step.current]),
      [
        ["Step 1", "Make your page", true],
        ["Step 2", "Switch on support", false],
        ["Step 3", "Share your page", false],
        ["Step 4", "Receive your first support", false],
      ],
    );
    assert.deepEqual(setupHeading(facts(), money), { title: "Four steps to your first supporter", sub: "0 of 4 done" });
  });

  test("say what the page still needs", () => {
    assert.equal(byKey(setupSteps(facts(), money)).page.status, "Add a photo, a short bio and a link");
    const almost = facts({ page: { handle: "maria", url: "https://thin.ly/@maria", public: false, photo: true, bio: true, links: 2 } });
    assert.equal(byKey(setupSteps(almost, money)).page.status, "It's private: make it public");
    const done = facts({
      steps: [{ key: "page", done: true }, { key: "support", done: false }, { key: "share", done: false }, { key: "first_support", done: false }],
      next: "support",
      page: { handle: "maria", url: "https://thin.ly/@maria", public: true, photo: true, bio: true, links: 1 },
    });
    assert.equal(byKey(setupSteps(done, money)).page.body, "A photo, a bio and 1 link are on it.");
    assert.equal(byKey(setupSteps(done, money)).support.current, true);
  });

  test("follow Stripe from not connected to ready", () => {
    assert.equal(byKey(setupSteps(facts(), money)).support.status, null);
    assert.equal(byKey(setupSteps(facts({ stripe: { connected: true, ready: false } }), money)).support.status, "Stripe needs a few more details");
    assert.equal(byKey(setupSteps(facts({ stripe: { connected: true, ready: true } }), money)).support.status, "Stripe is ready · Support is off");
  });

  test("show what sharing has done: opens, scans, followers", () => {
    const shared = facts({ share: { link: "Ab3dE9x", qr: true, scans: 12, opens: 1, followers: 3 } });
    assert.equal(byKey(setupSteps(shared, money)).share.status, "Opened 1 time from your links · QR code scanned 12 times · 3 followers");
    const fresh = facts({ share: { link: "Ab3dE9x", qr: true, scans: 0, opens: 0, followers: 0 } });
    assert.equal(byKey(setupSteps(fresh, money)).share.status, "QR code ready");
    assert.match(byKey(setupSteps(facts(), money)).share.body, /^Put thin\.ly\/@maria in your bio/);
  });

  test("count the money once it arrives", () => {
    const paid = facts({
      steps: ["page", "support", "share", "first_support"].map((key) => ({ key: key as SetupFacts["steps"][number]["key"], done: true })),
      done: 4,
      next: null,
      supporters: 3,
      member_payments: 1,
      earned_cents: 2000,
    });
    assert.equal(byKey(setupSteps(paid, money)).first_support.title, "First support received");
    assert.equal(byKey(setupSteps(paid, money)).first_support.body, "$20 so far, from 3 supporters and 1 membership payment.");
    assert.deepEqual(setupHeading(paid, money), { title: "Your page takes support", sub: "$20 so far, from 3 supporters and 1 membership payment" });
  });

  test("don't promise a first supporter who already came", () => {
    const early = facts({
      steps: [
        { key: "page", done: false },
        { key: "support", done: true },
        { key: "share", done: true },
        { key: "first_support", done: true },
      ],
      done: 3,
      next: "page",
      supporters: 1,
      earned_cents: 500,
    });
    assert.deepEqual(setupHeading(early, money), { title: "Finish setting up your page", sub: "3 of 4 done · $5 so far, from 1 supporter" });
  });

  test("promise no payments while they're off", () => {
    const off = facts({
      payments: false,
      steps: [
        { key: "page", done: true },
        { key: "share", done: false },
      ],
      done: 1,
      total: 2,
      next: "share",
    });
    const list = setupSteps(off, money);
    assert.deepEqual(list.map((step) => [step.label, step.key]), [["Step 1", "page"], ["Step 2", "share"]]);
    assert.deepEqual(setupHeading(off, money), { title: "Get your page ready to share", sub: "1 of 2 done" });
    const words = [setupHeading(off, money).title, ...list.flatMap((step) => [step.title, step.body, step.status ?? ""])].join(" ");
    assert.doesNotMatch(words, /support|stripe|pay|money|earn/i);
  });

  test("read the page's address without the https", () => {
    assert.equal(pageAddress(facts()), "thin.ly/@maria");
    assert.equal(pageAddress(facts({ page: { ...facts().page, url: "http://localhost:4000/@maria/" } })), "localhost:4000/@maria");
    assert.equal(pageAddress(facts({ page: { ...facts().page, url: null } })), "thin.ly/@maria");
  });
});
