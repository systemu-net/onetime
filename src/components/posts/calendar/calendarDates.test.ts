// node --test (npm test). The posts calendar's days, in New York, where the
// clocks go back on 1 November 2026: the month the calendar opens on today.
process.env.TZ = "America/New_York";

import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  byDay,
  dayKey,
  edgeSpeed,
  futureInput,
  localInput,
  monthWeeks,
  movedTime,
  parseDayKey,
  plannedTime,
  rangeOf,
  startOfWeek,
  step,
  visibleDays,
} from "./calendarDates.ts";

const at = (y: number, m: number, d: number, h = 0, min = 0) => new Date(y, m - 1, d, h, min);

describe("the days on screen", () => {
  test("a month runs Monday to Sunday, from the week it starts in to the week it ends in", () => {
    const weeks = monthWeeks(at(2026, 11, 18));
    assert.equal(weeks.length, 6);
    assert.equal(dayKey(weeks[0][0]), "2026-10-26");
    assert.equal(dayKey(weeks[5][6]), "2026-12-06");
    // February 2027 starts on a Monday and ends on a Sunday: four weeks, nothing either side.
    const february = monthWeeks(at(2027, 2, 10));
    assert.equal(february.length, 4);
    assert.equal(dayKey(february[0][0]), "2027-02-01");
    assert.equal(dayKey(february[3][6]), "2027-02-28");
  });

  test("every day starts at midnight, across the clock change", () => {
    const days = visibleDays("month", at(2026, 11, 1));
    assert.equal(days.length, 42);
    assert.ok(days.every((day) => day.getHours() === 0 && day.getMinutes() === 0));
    assert.equal(new Set(days.map(dayKey)).size, 42);
  });

  test("asks the server from the first day's midnight to the day after the last, in local time", () => {
    const { from, to } = rangeOf(visibleDays("month", at(2026, 11, 18)));
    assert.equal(from.toISOString(), "2026-10-26T04:00:00.000Z");
    assert.equal(to.toISOString(), "2026-12-07T05:00:00.000Z");
  });

  test("a week is Monday to Sunday, and steps a week at a time", () => {
    assert.equal(dayKey(startOfWeek(at(2026, 11, 29))), "2026-11-23");
    assert.deepEqual(visibleDays("week", at(2026, 11, 28)).map(dayKey), [
      "2026-11-23", "2026-11-24", "2026-11-25", "2026-11-26", "2026-11-27", "2026-11-28", "2026-11-29",
    ]);
    assert.equal(dayKey(step("week", at(2026, 11, 28), 1)), "2026-12-05");
    assert.equal(dayKey(step("month", at(2026, 1, 31), 1)), "2026-02-01");
  });
});

describe("posts by day", () => {
  test("fall on the local day, in time order", () => {
    const days = byDay([
      { code: "late", at: "2026-11-28T03:30:00Z" }, // 22:30 on the 27th in New York
      { code: "noon", at: "2026-11-27T17:00:00Z" },
      { code: "first", at: "2026-11-27T14:00:00Z" },
    ]);
    assert.deepEqual(
      days.get("2026-11-27")?.map((post) => post.code),
      ["first", "noon", "late"],
    );
    assert.equal(days.get("2026-11-28"), undefined);
  });

  test("the address's day reads back, and nonsense doesn't", () => {
    assert.equal(dayKey(parseDayKey("2026-11-30")!), "2026-11-30");
    assert.equal(parseDayKey("2026-02-31"), null);
    assert.equal(parseDayKey("tomorrow"), null);
    assert.equal(parseDayKey(null), null);
  });
});

describe("planning and moving posts", () => {
  const now = at(2026, 11, 28, 14, 10);

  test("a new post goes out at 9:00, or today at the next whole hour half an hour away", () => {
    assert.equal(localInput(plannedTime(at(2026, 11, 30), now)!), "2026-11-30T09:00");
    assert.equal(localInput(plannedTime(at(2026, 11, 28), now)!), "2026-11-28T15:00");
    assert.equal(localInput(plannedTime(at(2026, 11, 28), at(2026, 11, 28, 7))!), "2026-11-28T09:00");
    assert.equal(plannedTime(at(2026, 11, 27), now), null);
    assert.equal(plannedTime(at(2026, 11, 28), at(2026, 11, 28, 23, 40)), null);
  });

  test("a moved post keeps its time of day, unless that's already gone today", () => {
    const nine = at(2026, 12, 2, 9, 30);
    assert.equal(localInput(movedTime(nine, at(2026, 12, 7), now)!), "2026-12-07T09:30");
    assert.equal(localInput(movedTime(nine, at(2026, 11, 28), now)!), "2026-11-28T15:00");
    assert.equal(localInput(movedTime(at(2026, 12, 2, 18), at(2026, 11, 28), now)!), "2026-11-28T18:00");
    assert.equal(movedTime(nine, at(2026, 11, 20), now), null);
  });

  test("dragging with a finger scrolls near the top and bottom, faster nearer the edge", () => {
    assert.equal(edgeSpeed(400, 800), 0);
    assert.equal(edgeSpeed(72, 800), 0);
    assert.ok(edgeSpeed(60, 800) < 0);
    assert.ok(edgeSpeed(0, 800) < edgeSpeed(60, 800));
    assert.equal(edgeSpeed(-30, 800), edgeSpeed(0, 800));
    assert.ok(edgeSpeed(780, 800) > edgeSpeed(740, 800));
    assert.equal(edgeSpeed(800, 800), -edgeSpeed(0, 800));
  });

  test("a time from the address must be a real one, at least five minutes away", () => {
    assert.equal(localInput(futureInput("2026-11-30T09:00", now)!), "2026-11-30T09:00");
    assert.equal(futureInput("2026-11-28T14:12", now), null);
    assert.equal(futureInput("2026-11-30", now), null);
    assert.equal(futureInput("<script>", now), null);
    assert.equal(futureInput(null, now), null);
  });
});
