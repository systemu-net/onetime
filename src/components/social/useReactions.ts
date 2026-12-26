import { likePost } from "@/apis/social";
import type { Reaction, ReactionState } from "@/types/social";
import { createContext, useContext, useRef, useState } from "react";
import type { RequireAccount } from "./comments/CommentsList";
import { withReaction } from "./reactions";
import { socialError, toast } from "./toast";
import { createChoice } from "./toggleQueue";

// The gallery and viewer coexist. Keep one queue per touched post for the
// lifetime of this page/session, including when the viewer moves to a neighbour.
export function useReactions(token: string | undefined, requireAccount: RequireAccount) {
  const [updates, setUpdates] = useState(() => new Map<string, ReactionState>());
  const queues = useRef(new Map<string, ReturnType<typeof createChoice<Reaction | null, ReactionState>>>());

  return (handle: string, code: string, initial: ReactionState) => {
    const state = updates.get(code) ?? initial;
    const apply = (jwt: string, next: Reaction | null) => {
      let queue = queues.current.get(code);
      if (!queue) {
        let confirmed = initial;
        const show = (choice: Reaction | null) => {
          const shown = withReaction(confirmed, choice);
          setUpdates((current) => new Map(current).set(code, shown));
        };
        const created = createChoice<Reaction | null, ReactionState>({
          initial: initial.reaction,
          send: (choice) => likePost(jwt, handle, code, choice),
          onShown: show,
          onSettled: (result, choice) => {
            // An older server only returns the total and a liked flag.
            confirmed = result.reaction_counts ? result : {
              reaction: choice, likes_count: result.likes_count, reaction_counts: { heart: result.likes_count },
            };
            show(created.shown);
          },
          onError: (error) => toast(socialError(error, "Your reaction didn’t go through. Try again.")),
        });
        queue = created;
        queues.current.set(code, created);
      }
      queue.set(next);
    };
    const choose = (kind: Reaction) => {
      const next = state.reaction === kind ? null : kind;
      if (token) return apply(token, next);
      requireAccount("to react to posts", async (jwt) => {
        apply(jwt, next);
        return true;
      }).catch(() => {});
    };
    return { ...state, choose };
  };
}

export const PageReactions = createContext<ReturnType<typeof useReactions> | null>(null);

export function usePostReactions(token: string | undefined, requireAccount: RequireAccount) {
  const page = useContext(PageReactions);
  const local = useReactions(token, requireAccount);
  return page ?? local;
}
