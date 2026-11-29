// node --test (npm test). Likes, saves and follows answer at once, send one
// request at a time, end on the last tap, and roll back cleanly.
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { createToggle, shownCount } from "./toggleQueue.ts";

/** A send whose answers the test releases by hand. */
function server() {
  const sent: boolean[] = [];
  const pending: { resolve: (value: boolean) => void; reject: (error: Error) => void }[] = [];
  const send = (on: boolean) =>
    new Promise<boolean>((resolve, reject) => {
      sent.push(on);
      pending.push({ resolve, reject });
    });
  const answer = async (ok = true) => {
    const next = pending.shift();
    if (!next) throw new Error("nothing in flight");
    if (ok) next.resolve(true);
    else next.reject(new Error("no"));
    // Let the toggle react to the answer.
    await new Promise((resolve) => setTimeout(resolve, 0));
  };
  return { sent, send, answer, inFlight: () => pending.length };
}

describe("createToggle", () => {
  test("shows the tap at once and sends it", async () => {
    const api = server();
    const shown: boolean[] = [];
    const like = createToggle({ initial: false, send: api.send, onShown: (on) => shown.push(on) });
    like.toggle();
    assert.equal(like.shown, true);
    assert.deepEqual(shown, [true]);
    assert.deepEqual(api.sent, [true]);
    await api.answer();
    assert.equal(api.inFlight(), 0);
  });

  test("sends one request at a time and ends on the last tap", async () => {
    const api = server();
    const like = createToggle({ initial: false, send: api.send, onShown: () => {} });
    like.toggle(); // like (sent)
    like.toggle(); // unlike (waits)
    like.toggle(); // like again (waits)
    assert.deepEqual(api.sent, [true]);
    await api.answer();
    // The server already says "liked", which is where the taps ended.
    assert.deepEqual(api.sent, [true]);
    assert.equal(like.shown, true);

    like.toggle(); // unlike (sent)
    like.toggle(); // like (waits)
    like.toggle(); // ends on "not liked", which is already on its way
    await api.answer();
    assert.deepEqual(api.sent, [true, false]);
    assert.equal(api.inFlight(), 0);
    assert.equal(like.shown, false);

    like.toggle(); // like (sent)
    like.toggle(); // unlike (waits): has to follow once the like lands
    await api.answer();
    assert.deepEqual(api.sent, [true, false, true, false]);
    await api.answer();
    assert.equal(like.shown, false);
  });

  test("a failure puts back what the server last agreed to and says so", async () => {
    const api = server();
    const errors: unknown[] = [];
    const like = createToggle({ initial: false, send: api.send, onShown: () => {}, onError: (error) => errors.push(error) });
    like.toggle();
    await api.answer(false);
    assert.equal(like.shown, false);
    assert.equal(errors.length, 1);
  });

  test("set only ever moves towards what's asked (a double-tap never unlikes)", async () => {
    const api = server();
    const like = createToggle({ initial: true, send: api.send, onShown: () => {} });
    like.set(true);
    assert.deepEqual(api.sent, []);
    like.set(false);
    assert.deepEqual(api.sent, [false]);
  });

  test("takes the server's word from a reload only while nothing is pending", async () => {
    const api = server();
    const like = createToggle({ initial: false, send: api.send, onShown: () => {} });
    like.sync(true);
    assert.equal(like.shown, true);

    like.toggle();
    like.sync(true);
    assert.equal(like.shown, false);
    await api.answer();
    assert.equal(like.shown, false);
  });

  test("reports each answer in order", async () => {
    const api = server();
    const settled: boolean[] = [];
    const save = createToggle({ initial: false, send: api.send, onShown: () => {}, onSettled: (_result, on) => settled.push(on) });
    save.toggle();
    await api.answer();
    save.toggle();
    await api.answer();
    assert.deepEqual(settled, [true, false]);
  });
});

describe("shownCount", () => {
  test("moves the server's count by one when what's shown differs", () => {
    assert.equal(shownCount(10, false, true), 11);
    assert.equal(shownCount(10, true, false), 9);
    assert.equal(shownCount(10, true, true), 10);
    assert.equal(shownCount(0, true, false), 0);
  });
});
