import { test } from "node:test";
import assert from "node:assert/strict";
import {
  clock, graphics, lengthOf, limitTicks, moveClip, sceneIndex, scenesFor, selectionError, splitAt,
  type Clip, type Template,
} from "./timeline.ts";

const template: Template = {
  id: "build", name: "Build in Public", titles: ["First", "Second", "Third"],
  closing: "Follow", destination: "thin.ly/@studio", qr: [],
};
const cards = graphics(template);
const movie: Clip = { ...cards[0], kind: "video", start: 10, end: 35, muted: false };

test("preview and MP4 have the same boundaries, including the last frame and QR", () => {
  const scenes = scenesFor([movie, cards[1]], template, "Subscribe", true);
  assert.deepEqual(scenes.map(s => s.offset), [0, 25, 55]);
  assert.equal(lengthOf(scenes), 85);
  assert.equal(scenes[2].title, "Subscribe");
  assert.deepEqual([0, 24, 25, 54, 55, 85].map(t => sceneIndex(scenes, t)), [0, 0, 1, 1, 2, 2]);
  assert.equal(lengthOf(scenesFor([movie, cards[1]], template, "Subscribe", false)), 55);
  assert.equal(scenesFor([], template, "Subscribe", true).length, 0);
  assert.equal(clock(713), "1:11.3");
});

test("split respects trimmed start, original title, source, minimum duration and total length", () => {
  assert.equal(splitAt(movie, 4, "right", "Text"), null);
  assert.equal(splitAt(movie, 21, "right", "Text"), null);
  assert.equal(splitAt(cards[0], 10, "right", "Text"), null);
  const parts = splitAt(movie, 5, "right", "Text")!;
  assert.deepEqual(parts.map(p => [p.start, p.end, p.text]), [[10, 15, "Text"], [15, 35, "Text"]]);
  assert.equal(lengthOf(scenesFor(parts, template, "", false)), 25);
  assert.equal(movie.end, 35);
});

test("only the promo closing card gets the tagline and additional scan time", () => {
  const tagline = "You create. thin.ly takes care of the rest.";
  const promo = { ...template, id: "promo" as const, tagline };
  const scenes = scenesFor([movie], promo, "Join today", true);
  assert.deepEqual(scenes[1], { clip: null, title: "Join today", offset: 25, ticks: 50, tagline });
  assert.equal(lengthOf(scenes), 75);
  assert.equal(scenes[0].tagline, undefined);
  assert.equal(scenesFor([movie], promo, "", false).length, 1);
  assert.equal(scenesFor([movie], { ...template, tagline }, "", true)[1].tagline, undefined);
  assert.equal(scenesFor([movie], { ...promo, tagline: undefined }, "", true)[1].ticks, 30);
});

test("reordering keeps default titles associated with clips, including after a template switch", () => {
  const next = moveClip([{ ...cards[0], text: "" }, cards[1], cards[2]], 1, 2);
  assert.deepEqual(scenesFor(next, template, "", false).map(s => s.title), ["", "Third", "Second"]);
  const promo = { ...template, titles: ["One", "Two", "Three"] };
  assert.deepEqual(scenesFor(next, promo, "", false).map(s => s.title), ["", "Three", "Two"]);
  assert.equal(moveClip(cards, 0, -1), cards);
  assert.equal(moveClip(cards, 2, 3), cards);
});

test("leave room for AAC padding at the 90 second container boundary", () => {
  assert.equal(limitTicks(90, [movie]), 899);
  assert.equal(limitTicks(90, [{ ...movie, muted: true }]), 900);
  assert.equal(limitTicks(90, cards), 900);
});

test("mixed inputs enforce per-file, timeline and combined budgets, counting split sources once", () => {
  const video = { type: "video/mp4", size: 100 * 1024 * 1024 } as File;
  const photo = { type: "image/png", size: 25 * 1024 * 1024 } as File;
  assert.equal(selectionError([], [video, photo]), null);
  assert.ok(selectionError([], [{ ...photo, size: photo.size + 1 }]));
  assert.ok(selectionError([], [{ ...video, size: video.size + 1 }]));
  assert.ok(selectionError([], [{ ...video, type: "video/webm" }]));
  assert.ok(selectionError([], [{ ...photo, size: 0 }]));
  assert.ok(selectionError(cards, Array(8).fill(photo)));
  assert.ok(selectionError([], [video, { ...video }, { ...video }]));
  const parts = splitAt({ ...movie, file: video }, 7, "second", "Fly")!;
  assert.equal(selectionError(parts, [{ ...video }, photo]), null);
});
