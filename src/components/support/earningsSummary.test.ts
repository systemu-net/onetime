// node --test (npm test). What the Earnings page says about one-time support
// and members' money.
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { earningsSummary, sourcePeople, sourcesHeading, type EarningsFigures } from "./earningsSummary.ts";

const money = (cents: number, currency: string) => `${currency === "USD" ? "$" : `${currency} `}${cents / 100}`;

function figures(overrides: Partial<EarningsFigures> = {}): EarningsFigures {
  return {
    total_cents: 12_000,
    last_30_days_cents: 8_000,
    previous_30_days_cents: 4_000,
    supporters_count: 5,
    members: { count: 0, paid_cents: 0, last_30_days_cents: 0, previous_30_days_cents: 0 },
    ...overrides,
  };
}

describe("earningsSummary", () => {
  test("without members, the figures are one-time support, worded as before", () => {
    const summary = earningsSummary(figures(), "USD", money);

    assert.equal(summary.withMembers, false);
    assert.equal(summary.total_cents, 12_000);
    assert.equal(summary.last_30_days_cents, 8_000);
    assert.equal(summary.change, 1);
    assert.deepEqual(summary.totalLines, ["5 supporters"]);
    assert.equal(summary.last30Note, null);
  });

  test("an older server that sends no members figures reads the same", () => {
    const summary = earningsSummary(figures({ members: undefined }), "USD", money);

    assert.equal(summary.withMembers, false);
    assert.equal(summary.total_cents, 12_000);
    assert.deepEqual(summary.totalLines, ["5 supporters"]);
  });

  test("with members, the sum is shown and each figure is named on its own", () => {
    const summary = earningsSummary(
      figures({ members: { count: 2, paid_cents: 4_500, last_30_days_cents: 1_500, previous_30_days_cents: 1_000 } }),
      "USD",
      money,
    );

    assert.equal(summary.withMembers, true);
    assert.equal(summary.total_cents, 16_500);
    assert.equal(summary.last_30_days_cents, 9_500);
    assert.equal(summary.change, 9_500 / 5_000 - 1);
    assert.deepEqual(summary.totalLines, ["$120 from 5 supporters", "$45 from 2 members"]);
    assert.equal(summary.last30Note, "$15 of it from members");
  });

  test("members only: no line for one-time support that never came", () => {
    const summary = earningsSummary(
      figures({
        total_cents: 0,
        last_30_days_cents: 0,
        previous_30_days_cents: 0,
        supporters_count: 0,
        members: { count: 1, paid_cents: 700, last_30_days_cents: 700, previous_30_days_cents: 0 },
      }),
      "USD",
      money,
    );

    assert.equal(summary.total_cents, 700);
    assert.deepEqual(summary.totalLines, ["$7 from 1 member"]);
    assert.equal(summary.change, null);
    assert.equal(summary.last30Note, "All of it from members");
  });

  test("nothing from members in the last 30 days: no note under it", () => {
    const summary = earningsSummary(
      figures({ members: { count: 1, paid_cents: 700, last_30_days_cents: 0, previous_30_days_cents: 700 } }),
      "USD",
      money,
    );

    assert.equal(summary.last30Note, null);
    assert.equal(summary.change, 8_000 / 4_700 - 1);
  });
});

describe("sourcesHeading", () => {
  test("names members only once there are some", () => {
    assert.equal(sourcesHeading(false).title, "Where your supporters came from");
    assert.equal(sourcesHeading(true).title, "Where your supporters and members came from");
    assert.match(sourcesHeading(true).hint, /A member counts once/);
  });
});

describe("sourcePeople", () => {
  test("one-time supporters only", () => {
    assert.equal(sourcePeople({ supporters: 3, members: 0 }), "3 supporters");
    assert.equal(sourcePeople({ supporters: 1 }), "1 supporter");
  });

  test("supporters and members who came the same way", () => {
    assert.equal(sourcePeople({ supporters: 3, members: 1 }), "2 supporters · 1 member");
    assert.equal(sourcePeople({ supporters: 2, members: 1 }), "1 supporter · 1 member");
  });

  test("members only", () => {
    assert.equal(sourcePeople({ supporters: 2, members: 2 }), "2 members");
    assert.equal(sourcePeople({ supporters: 1, members: 1 }), "1 member");
  });
});
