import assert from "node:assert/strict";
import { test } from "node:test";
import { altChange, patchPhotos } from "./photoHistory.ts";
import type { ComposerPhoto } from "./usePhotoUploads";

function photo(key: string, originals?: ComposerPhoto[]): ComposerPhoto {
  return {
    key, originals, previewUrl: null, media: null, progress: 1, error: null,
    altText: "", altSuggested: false, attached: false,
  };
}

test("late descriptions survive restoring a video and then an enhanced photo", () => {
  const original = photo("source");
  const sibling = photo("untouched");
  const video = { ...photo("movie", [sibling, photo("look", [original])]), video: true };
  const tagged = patchPhotos([video], original.key, { subject: "gameplay" });
  const [updated] = patchPhotos(tagged, original.key, altChange("A game screen", true));
  const [other, look] = updated.originals!;

  assert.deepEqual(look.originals, [{ ...original, subject: "gameplay", altText: "A game screen", altSuggested: true }]);
  assert.equal(updated.subject, undefined);
  assert.equal(look.altText, "");
  assert.equal(other, sibling);
  assert.deepEqual(original, photo("source"));
});

test("a suggestion cannot overwrite a retained creator description", () => {
  const edited = patchPhotos([photo("source")], "source", altChange("Creator text", false));
  const [replacement] = patchPhotos([photo("look", edited)], "source", altChange("Suggestion", true));
  assert.equal(replacement.originals![0].altText, "Creator text");
  assert.equal(replacement.originals![0].altSuggested, false);
});

test("a late response for a removed photo leaves the current selection alone", () => {
  const photos = [photo("look", [photo("source")])];
  assert.equal(patchPhotos(photos, "deleted", { subject: "portrait" }), photos);
});
