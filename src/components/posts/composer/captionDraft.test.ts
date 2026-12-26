import assert from "node:assert/strict";
import { test } from "node:test";
import { offerCaption } from "./captionDraft.ts";

const idea = { caption: "Meet the pilots", tags: ["IronVane"] };

test("writing and rewriting can be undone back to the creator's text", () => {
  for (const text of ["", "Flight test"]) {
    const first = offerCaption({ text }, text, idea);
    assert.deepEqual(first, { text: idea.caption, tags: idea.tags, previous: text });
    const second = offerCaption(first, first.text, { caption: "Take off", tags: [] });
    assert.equal(second.previous, text);
  }
});

test("a delayed caption waits for the creator if they kept writing", () => {
  const text = "Flight test complete";
  const draft = offerCaption({ text }, "Flight test", idea);
  assert.deepEqual(draft, { text, pending: idea });
  assert.equal(offerCaption(draft, text, draft.pending!).previous, text);
});
