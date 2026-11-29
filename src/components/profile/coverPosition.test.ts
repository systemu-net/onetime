// node --test (npm test). Moving a cover photo within its wide frame.
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { canMove, dragCover, nudgeCover, overhang } from "./coverPosition.ts";

// A 1000×250 frame (4:1) and a 2000×1500 photo (4:3): it fills the width,
// 1000×750 on screen, so 500px of it is cut off top and bottom together.
const frame = { width: 1000, height: 250 };
const photo = { width: 2000, height: 1500 };

describe("cover position", () => {
  test("the photo fills the frame and overhangs only one way", () => {
    assert.deepEqual(overhang(frame, photo), { x: 0, y: 500 });
    assert.deepEqual(overhang(frame, { width: 4000, height: 500 }), { x: 1000, y: 0 });
  });

  test("dragging down shows more of the top", () => {
    assert.deepEqual(dragCover({ x: 0.5, y: 0.5 }, 0, 100, frame, photo), { x: 0.5, y: 0.3 });
    assert.deepEqual(dragCover({ x: 0.5, y: 0.5 }, 0, -100, frame, photo), { x: 0.5, y: 0.7 });
  });

  test("stops at the photo's edges, and sideways does nothing when nothing is cut off sideways", () => {
    assert.deepEqual(dragCover({ x: 0.5, y: 0.5 }, 300, 900, frame, photo), { x: 0.5, y: 0 });
    assert.deepEqual(dragCover({ x: 0.5, y: 0.5 }, 0, -900, frame, photo), { x: 0.5, y: 1 });
  });

  test("a photo the frame's own shape has nothing to move", () => {
    assert.equal(canMove(frame, { width: 2000, height: 500 }), false);
    assert.equal(canMove(frame, photo), true);
    assert.equal(canMove({ width: 0, height: 0 }, photo), false);
  });

  test("arrow keys move the photo the way they point", () => {
    assert.deepEqual(nudgeCover({ x: 0.5, y: 0.5 }, "ArrowUp", 0.05), { x: 0.5, y: 0.55 });
    assert.deepEqual(nudgeCover({ x: 0.5, y: 0.98 }, "ArrowUp", 0.05), { x: 0.5, y: 1 });
    assert.deepEqual(nudgeCover({ x: 0.5, y: 0.5 }, "ArrowRight", 0.05), { x: 0.45, y: 0.5 });
    assert.equal(nudgeCover({ x: 0.5, y: 0.5 }, "Enter", 0.05), null);
  });
});
