import { test } from "node:test";
import assert from "node:assert/strict";
import { assemble, framing, inspect, looks, scoreFrame } from "./insight.ts";
import { graphics, lengthOf, scenesFor, type Template } from "./timeline.ts";

const build: Template = {
  id: "build", name: "Build in Public", titles: ["One", "Two", "Three"],
  closing: "Follow", destination: "thin.ly/@studio", qr: [],
};
const config = {
  templates: [build], max_seconds: 90, can_post: false,
  automatic: { title: "IronVane", closing: "Visit my page", outro: true },
};
const black = inspect(new Uint8ClampedArray(100 * 4), 10, 10);

test("flat light and blank images give bounded, deterministic enhancements", () => {
  assert.deepEqual([black.focusX, black.focusY], [0.5, 0.5]);
  assert.equal(looks(black, "", false)[0].lift, 25);
  assert.equal(looks({ ...black, light: 250 }, "", false)[0].lift, -20);
  assert.equal(looks(black, "gameplay", false)[1].crop, 0);
  assert.equal(looks(black, "portrait", true)[1].crop, 1);
});

test("detail pulls a bounded crop toward the subject, away from blank space", () => {
  const data = new Uint8ClampedArray(100 * 4);
  for (let i = 0; i < 100; i++) if (i % 10 > 6) data.fill(240, i * 4, i * 4 + 3);
  const focus = inspect(data, 10, 10);
  assert.ok(focus.focusX > 0.65);
  assert.ok(scoreFrame(focus) > scoreFrame(black));
  const box = framing(1200, 600, focus, 0.8);
  assert.equal(box.width, 480);
  assert.ok(box.x > 360 && box.x + box.width <= 1200);
  assert.deepEqual(framing(1200, 600, focus, 0), { x: 0, y: 0, width: 1200, height: 600 });
});

test("automatic clips respect duration, use a subject hint, preserve order and append a real closing card", () => {
  const input = graphics(build).map((c, i) => ({ ...c, limit: i ? 70 : 13, kind: "video" as const }));
  const draft = assemble(input, config, ["gameplay"], [20, 40, 5]);
  assert.deepEqual(draft.clips.map(c => [c.start, c.end, c.text]), [[0, 13, "IronVane"], [25, 70, "In the game"], [5, 50, ""]]);
  assert.deepEqual(input.map(c => c.start), [0, 0, 0]);
  assert.equal(lengthOf(scenesFor(draft.clips, build, draft.closing, draft.outro)), 133);
});

test("no automatic QR without a published public page; a full selection fits in one post", () => {
  const input = Array(10).fill({ ...graphics(build)[0], kind: "video", limit: 6000 });
  for (const automatic of [undefined, { ...config.automatic, outro: false }]) {
    const draft = assemble(input, { ...config, automatic }, [], []);
    assert.equal(draft.outro, false);
    assert.equal(lengthOf(scenesFor(draft.clips, build, draft.closing, draft.outro)), 450);
  }
});
