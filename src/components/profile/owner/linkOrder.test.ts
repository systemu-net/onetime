// node --test (npm test). The owner's link order matches what visitors see.
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { canMove, moveLink, ordered, togglePin } from "./linkOrder.ts";

const rows = [
  { link_id: 1, position: 1, pinned: false },
  { link_id: 2, position: 2, pinned: true },
  { link_id: 3, position: 3, pinned: false },
  { link_id: 4, position: 4, pinned: true },
];
const ids = (list: { link_id: number }[]) => list.map((row) => row.link_id);

describe("link order", () => {
  test("pinned first, then the rest, each in order", () => {
    assert.deepEqual(ids(ordered(rows)), [2, 4, 1, 3]);
  });

  test("moves one step within its group and renumbers", () => {
    const moved = moveLink(rows, 3, -1);
    assert.deepEqual(ids(moved), [2, 4, 3, 1]);
    assert.deepEqual(moved.map((row) => row.position), [1, 2, 3, 4]);
  });

  test("never crosses the pinned line, or the ends", () => {
    assert.deepEqual(ids(moveLink(rows, 1, -1)), [2, 4, 1, 3]);
    assert.deepEqual(ids(moveLink(rows, 2, -1)), [2, 4, 1, 3]);
    assert.deepEqual(ids(moveLink(rows, 3, 1)), [2, 4, 1, 3]);
    assert.equal(canMove(rows, 1, -1), false);
    assert.equal(canMove(rows, 4, -1), true);
  });

  test("pinning puts a link last among the pinned; unpinning, first among the rest", () => {
    assert.deepEqual(ids(togglePin(rows, 3)), [2, 4, 3, 1]);
    assert.deepEqual(ids(togglePin(rows, 2)), [4, 2, 1, 3]);
    assert.equal(togglePin(rows, 2).find((row) => row.link_id === 2)?.pinned, false);
  });
});
