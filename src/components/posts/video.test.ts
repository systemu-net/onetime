import { test } from "node:test";
import assert from "node:assert/strict";
import { MAX_VIDEO_BYTES, playbackCoverage, videoSelectionError, watchedThrough } from "./video.ts";

test("one MP4 only, on enabled accounts and within the limit", () => {
  const clip = { type: "video/mp4", size: MAX_VIDEO_BYTES } as File;
  const photo = { type: "image/jpeg" } as File;
  assert.equal(videoSelectionError([clip], true, 0, false), null);
  assert.equal(videoSelectionError([photo], false, 2, false), null);
  assert.ok(videoSelectionError([clip], false, 0, false));
  assert.ok(videoSelectionError([clip, photo], true, 0, false));
  assert.ok(videoSelectionError([clip, clip], true, 0, false));
  assert.ok(videoSelectionError([photo], true, 1, true));
  assert.ok(videoSelectionError([clip], true, 1, false));
  assert.ok(videoSelectionError([{ ...clip, size: MAX_VIDEO_BYTES + 1 } as File], true, 0, false));
});

test("seeking to the end does not count as a completion", () => {
  const player = (...ranges: number[][]) => ({
    duration: 10,
    played: { length: ranges.length, start: (i: number) => ranges[i][0], end: (i: number) => ranges[i][1] },
  });
  assert.equal(watchedThrough(player([0, 1], [9, 10])), false);
  assert.equal(watchedThrough(player([0, 5], [5.3, 10])), true);
  assert.equal(watchedThrough(player([0, 5], [5.3, 10]), 1), false);
  assert.equal(watchedThrough(player([0, 10]), 1), true);
});

test("a replay must earn its own completion after a full first play", () => {
  const first = playbackCoverage(0);
  first.progress(10);
  assert.equal(first.complete(10), true);

  const replay = playbackCoverage(0);
  replay.progress(0.5);
  replay.seek(9.9);
  replay.progress(10);
  assert.equal(replay.complete(10), false);
});

test("coverage counts overlapping segments once and keeps progress across pauses", () => {
  const play = playbackCoverage(0);
  play.progress(4);
  play.progress(7);
  play.seek(2);
  play.progress(8);
  assert.equal(play.complete(10), false);
  play.seek(8.5);
  play.progress(10);
  assert.equal(play.complete(10), true);
  assert.equal(play.complete(NaN), false);
});
