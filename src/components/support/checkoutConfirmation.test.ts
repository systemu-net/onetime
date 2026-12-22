import assert from "node:assert/strict";
import { test } from "node:test";
import { pollConfirmation, type Confirmation } from "./checkoutConfirmation.ts";

function pendingRequest() {
  let resolve!: (value: Confirmation) => void;
  const promise = new Promise<Confirmation>((done) => { resolve = done; });
  return { promise, resolve };
}

test("stalled attempts are aborted, reach recovery and ignore a late payment", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const signals: AbortSignal[] = [];
  const results: (Confirmation | null)[] = [];
  const stalled = pendingRequest();
  const cancel = pollConfirmation("receipt", (_, signal) => {
    signals.push(signal);
    return stalled.promise;
  }, (result) => results.push(result));

  for (let i = 0; i < 3; i++) {
    assert.equal(signals.length, i + 1);
    t.mock.timers.tick(8000);
    assert.ok(signals[i].aborted);
    t.mock.timers.tick(1500);
  }
  assert.deepEqual(results, [null]);
  stalled.resolve({ status: "paid" });
  await stalled.promise;
  assert.deepEqual(results, [null]);
  cancel();
});

test("closing a receipt aborts the request without retrying or updating the page", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const request = pendingRequest();
  const signals: AbortSignal[] = [];
  const confirm = (_: string, signal: AbortSignal) => {
    signals.push(signal);
    return request.promise;
  };
  const finish = t.mock.fn();
  const cancel = pollConfirmation("receipt", confirm, finish);
  cancel();
  assert.ok(signals[0].aborted);
  request.resolve({ status: "active" });
  await request.promise;
  t.mock.timers.runAll();
  assert.equal(signals.length, 1);
  assert.equal(finish.mock.callCount(), 0);
});

test("a pending payment can settle after a timeout and completes only once", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const results: (Confirmation | null)[] = [];
  const statuses = ["pending", "paid"] as const;
  let attempts = 0;
  const cancel = pollConfirmation<Confirmation>("receipt", async () => {
    if (++attempts === 1) return new Promise(() => {});
    return { status: statuses[attempts - 2] };
  }, (result) => results.push(result));
  t.mock.timers.tick(8000);
  t.mock.timers.tick(1500);
  await Promise.resolve();
  t.mock.timers.tick(1500);
  await Promise.resolve();
  t.mock.timers.runAll();
  assert.deepEqual(results, [{ status: "paid" }]);
  assert.equal(attempts, 3);
  cancel();
});
