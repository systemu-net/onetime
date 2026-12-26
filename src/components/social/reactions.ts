import type { Reaction, ReactionState } from "../../types/social";

export const reactions = [
  { kind: "heart", emoji: "❤️", label: "Love" },
  { kind: "thumbs_up", emoji: "👍", label: "Like" },
  { kind: "smile", emoji: "😊", label: "Smile" },
  { kind: "laugh", emoji: "😂", label: "Laugh" },
  { kind: "wow", emoji: "😮", label: "Wow" },
  { kind: "fire", emoji: "🔥", label: "Fire" },
] as const;

export function withReaction(current: ReactionState, next: Reaction | null): ReactionState {
  const previous = current.reaction;
  if (previous === next) return current;
  const counts = { ...current.reaction_counts };
  if (previous) {
    const remaining = (counts[previous] ?? 0) - 1;
    if (remaining > 0) counts[previous] = remaining;
    else delete counts[previous];
  }
  if (next) counts[next] = (counts[next] ?? 0) + 1;
  return {
    reaction: next,
    reaction_counts: counts,
    likes_count: Math.max(0, current.likes_count + Number(!!next) - Number(!!previous)),
  };
}
