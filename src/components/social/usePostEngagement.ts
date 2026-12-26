// Like and Save on one post (CREATOR_PAGES.md §1, phase 4): instant on the
// screen, settled with the server one request at a time, rolled back with a
// notice if it fails. Signed out, the first tap opens the sign-in sheet and
// the like or save follows once they're in.
import { savePost } from "@/apis/social";
import type { FullPost } from "@/types/posts";
import { useRef } from "react";
import type { RequireAccount } from "./comments/CommentsList";
import { socialError, toast } from "./toast";
import { usePostReactions } from "./useReactions";
import { useToggle } from "./useToggle";

export function usePostEngagement({
  post,
  handle,
  token,
  requireAccount,
}: {
  post: FullPost;
  handle: string;
  token?: string;
  requireAccount: RequireAccount;
}) {
  const tokenRef = useRef(token);
  if (token) tokenRef.current = token;
  const forPost = usePostReactions(token, requireAccount);
  const control = forPost(handle, post.code, {
    reaction: post.viewer?.reaction ?? (post.viewer?.liked ? "heart" : null),
    likes_count: post.likes_count,
    reaction_counts: post.reaction_counts ?? { heart: post.likes_count },
  });
  const [saved, save] = useToggle(post.viewer?.saved ?? false, (on) => savePost(tokenRef.current ?? "", handle, post.code, on), {
    onError: (error) => toast(socialError(error, "That didn't save. Try again.")),
  });

  const withAccount = (why: string, run: () => void) => {
    if (tokenRef.current) return run();
    requireAccount(why, async (jwt) => {
      tokenRef.current = jwt;
      run();
      return true;
    }).catch(() => {});
  };

  return {
    control,
    // A double tap never undoes or replaces a deliberate reaction.
    likeOnce: () => { if (!control.reaction) control.choose("heart"); },
    saved,
    toggleSave: () => withAccount("to save posts", () => save.toggle()),
  };
}
