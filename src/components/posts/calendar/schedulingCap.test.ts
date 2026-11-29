// node --test (npm test). The plan's cap on posts waiting to go out.
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { capMessage, capNear, capReached, schedulingCap } from "./schedulingCap.ts";

const free = {
  name: "Free",
  features: [
    { name: "links", limit: 50, used: 3 },
    { name: "scheduled_posts", limit: 10, used: 4 },
  ],
};

describe("the cap on scheduled posts", () => {
  test("comes from the plan, with a fresher count when there is one", () => {
    assert.deepEqual(schedulingCap(free), { limit: 10, used: 4, plan: "Free" });
    assert.deepEqual(schedulingCap(free, 9), { limit: 10, used: 9, plan: "Free" });
  });

  test("isn't there on a plan without one, or before the app has heard", () => {
    assert.equal(schedulingCap({ name: "Creator", features: [{ name: "scheduled_posts", limit: null, used: 30 }] }), null);
    assert.equal(schedulingCap({ name: "Free", features: [{ name: "links", limit: 50, used: 3 }] }), null);
    assert.equal(schedulingCap(undefined), null);
    assert.equal(schedulingCap(null, 3), null);
  });

  test("is near from the last three places, and reached when they're all taken", () => {
    assert.equal(capNear(schedulingCap(free, 6)), false);
    assert.equal(capNear(schedulingCap(free, 7)), true);
    assert.equal(capReached(schedulingCap(free, 9)), false);
    assert.equal(capReached(schedulingCap(free, 10)), true);
    assert.equal(capReached(schedulingCap(free, 12)), true);
    assert.equal(capReached(null), false);
  });

  test("says what it is in plain words", () => {
    assert.equal(capMessage(schedulingCap(free, 10)!), "Free schedules up to 10 posts at a time, and you have 10 waiting to go out.");
  });
});
