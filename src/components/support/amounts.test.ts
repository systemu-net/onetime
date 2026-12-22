import assert from "node:assert/strict";
import { test } from "node:test";
import { availablePicks, customAmount, goalProgress } from "./amounts.ts";

test("custom support accepts decimal points and commas without silently changing malformed amounts", () => {
  assert.equal(customAmount(" 12,35 "), 1235);
  assert.equal(customAmount("1.2"), 120);
  assert.equal(customAmount("2000"), 200000);
  for (const value of ["1..5", "-8", "5.009", "1,000", "2e3", "$5", ""]) {
    assert.equal(customAmount(value), 0);
  }
});

test("support suggestions stay within the checkout limits", () => {
  const card = {
    headline: null,
    goal: null,
    currency: "USD",
    unit_name: "print",
    unit_emoji: "",
    supporters_count: 0,
    unit_price_cents: 50_000,
    allow_custom_amount: false,
    min_amount_cents: 100,
    max_amount_cents: 200_000,
    suggested_quantities: [2, 4, 10],
  };
  assert.deepEqual(availablePicks(card), [2, 4]);
  assert.deepEqual(availablePicks({ ...card, suggested_quantities: [5] }), [1]);
});

test("a goal is only reached at its exact target, and progress never overflows", () => {
  const goal = { title: null, amount_cents: 50_000, raised_cents: 49_999, pct: 1 };
  assert.deepEqual(goalProgress(goal), { reached: false, percentage: 99 });
  assert.deepEqual(goalProgress({ ...goal, raised_cents: 50_000 }), { reached: true, percentage: 100 });
  assert.deepEqual(goalProgress({ ...goal, raised_cents: 60_000 }), { reached: true, percentage: 100 });
});
