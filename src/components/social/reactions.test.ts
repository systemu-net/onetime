import assert from "node:assert/strict";
import { test } from "node:test";
import { reactions, withReaction } from "./reactions.ts";
import { createChoice } from "./toggleQueue.ts";
import type { Reaction, ReactionState } from "../../types/social.ts";

test("one choice per post, preserving everyone else's reactions", () => {
  const previous: ReactionState = { reaction: null, likes_count: 3, reaction_counts: { heart: 2, fire: 1 } };
  for (const { kind } of reactions) {
    const added = withReaction(previous, kind);
    assert.equal(added.likes_count, 4);
    assert.equal(added.reaction_counts[kind], (previous.reaction_counts[kind] ?? 0) + 1);
    assert.equal(withReaction(added, kind), added);
    const changed = withReaction(added, "wow");
    assert.deepEqual(changed.reaction_counts, { heart: 2, fire: 1, wow: 1 });
    assert.deepEqual(withReaction(changed, null), previous);
  }
});

test("rapid changes send in order and a failed switch restores the last confirmed reaction", async () => {
  const sent: (Reaction | null)[] = [];
  let answer!: () => void;
  let fail!: () => void;
  const queue = createChoice<Reaction | null, void>({
    initial: null,
    send: (choice) => new Promise((resolve, reject) => {
      sent.push(choice);
      answer = resolve;
      fail = reject;
    }),
    onShown: () => {},
  });
  queue.set("fire");
  queue.set("smile");
  queue.set("laugh");
  assert.equal(queue.shown, "laugh");
  assert.deepEqual(sent, ["fire"]);
  answer();
  await Promise.resolve();
  assert.deepEqual(sent, ["fire", "laugh"]);
  fail();
  await Promise.resolve();
  assert.equal(queue.shown, "fire");
});
