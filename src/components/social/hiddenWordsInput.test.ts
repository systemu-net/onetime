// node --test (npm test). Adding hidden words: one or a pasted list, one of
// each, within the limits, as thin.ly's HiddenWords.tidy keeps them.
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { addWords, LENGTH, LIMIT, removeWord, wordKey } from "./hiddenWordsInput.ts";

describe("addWords", () => {
  test("adds a word or a phrase, trimmed and squeezed", () => {
    assert.deepEqual(addWords([], "  free   followers "), { list: ["free followers"], added: 1, problem: null });
  });

  test("takes a pasted list split by commas, semicolons or new lines", () => {
    const result = addWords(["spam"], "idiot, scam;\nfree followers\n\n");
    assert.deepEqual(result.list, ["spam", "idiot", "scam", "free followers"]);
    assert.equal(result.added, 3);
  });

  test("keeps one of each, ignoring capitals and accents", () => {
    const result = addWords(["Café"], "cafe, CAFÉ, SPAM, spam");
    assert.deepEqual(result.list, ["Café", "SPAM"]);
    assert.equal(result.added, 1);
    assert.equal(wordKey("Ｃafé"), wordKey("cafe"));
  });

  test("says why something too long didn't go in, and keeps the rest", () => {
    const result = addWords([], `ok, ${"x".repeat(LENGTH + 1)}`);
    assert.deepEqual(result.list, ["ok"]);
    assert.match(result.problem ?? "", /up to 60 characters/);
  });

  test("stops at the limit", () => {
    const full = Array.from({ length: LIMIT }, (_, n) => `word${n}`);
    const result = addWords(full, "one more");
    assert.equal(result.list.length, LIMIT);
    assert.equal(result.problem, `You can hide up to ${LIMIT} words and phrases.`);
  });
});

describe("removeWord", () => {
  test("takes it out whatever its capitals", () => {
    assert.deepEqual(removeWord(["Spam", "scam"], "spam"), ["scam"]);
  });
});
