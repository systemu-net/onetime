// Adding to a creator's hidden words (CREATOR_PAGES.md §11, phase 4): one
// word or phrase, or a pasted list (commas, semicolons or new lines between).
// Matches HiddenWords.tidy in thin.ly: trimmed, spaces squeezed, one of each
// ignoring capitals and accents, and the same limits. No React here, so it's
// unit-tested (hiddenWordsInput.test.ts).

export const LIMIT = 200;
export const LENGTH = 60;

/** The key two entries share when they're the same word to the filter. */
export function wordKey(word: string): string {
  return word
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLocaleLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export type AddResult = {
  list: string[];
  /** How many new ones went in. */
  added: number;
  /** Why something didn't go in, in plain words; null when all did. */
  problem: string | null;
};

export function addWords(list: string[], input: string): AddResult {
  const known = new Set(list.map(wordKey));
  const next = [...list];
  let added = 0;
  let problem: string | null = null;
  for (const raw of input.split(/[,;\n]+/)) {
    const word = raw.replace(/\s+/g, " ").trim();
    if (!word) continue;
    if (word.length > LENGTH) {
      problem = `“${word.slice(0, 24)}…” is too long: each word or phrase can be up to ${LENGTH} characters.`;
      continue;
    }
    const key = wordKey(word);
    if (known.has(key)) continue;
    if (next.length >= LIMIT) {
      problem = `You can hide up to ${LIMIT} words and phrases.`;
      break;
    }
    known.add(key);
    next.push(word);
    added += 1;
  }
  return { list: next, added, problem };
}

export function removeWord(list: string[], word: string): string[] {
  const key = wordKey(word);
  return list.filter((entry) => wordKey(entry) !== key);
}
