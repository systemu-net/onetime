// node --test (npm test). Writes of one kind go one at a time, in order.
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { createQueue } from "./saveQueue.ts";

const later = <T>(value: T, ms: number) => new Promise<T>((resolve) => setTimeout(() => resolve(value), ms));

describe("createQueue", () => {
  test("runs writes one at a time, in the order they were made", async () => {
    const queue = createQueue();
    const log: string[] = [];
    const slow = queue.run(async () => {
      log.push("slow starts");
      await later(null, 20);
      log.push("slow ends");
      return "slow";
    });
    const quick = queue.run(async () => {
      log.push("quick starts");
      return "quick";
    });
    assert.deepEqual(await Promise.all([slow, quick]), ["slow", "quick"]);
    assert.deepEqual(log, ["slow starts", "slow ends", "quick starts"]);
  });

  test("a failed write doesn't hold up the next", async () => {
    const queue = createQueue();
    const failed = queue.run(async () => {
      throw new Error("no");
    });
    const next = queue.run(async () => "yes");
    await assert.rejects(failed, /no/);
    assert.equal(await next, "yes");
  });
});
