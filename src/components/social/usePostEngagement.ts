// Like and Save on one post (CREATOR_PAGES.md §1, phase 4): instant on the
// screen, settled with the server one request at a time, rolled back with a
// notice if it fails. Signed out, the first tap opens the sign-in sheet and
// the like or save follows once they're in.
import { likePost, savePost } from "@/apis/social";
import type { FullPost } from "@/types/posts";
import { useEffect, useRef, useState } from "react";
import type { RequireAccount } from "./comments/CommentsList";
import { socialError, toast } from "./toast";
import { shownCount } from "./toggleQueue";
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
  const serverLiked = post.viewer?.liked ?? false;
  const [counted, setCounted] = useState({ count: post.likes_count, liked: serverLiked });
  useEffect(() => setCounted({ count: post.likes_count, liked: serverLiked }), [post.likes_count, serverLiked]);

  const [liked, like] = useToggle(serverLiked, (on) => likePost(tokenRef.current ?? "", handle, post.code, on), {
    onSettled: (result) => setCounted({ count: result.likes_count, liked: result.liked }),
    onError: (error) => toast(socialError(error, "That like didn't go through. Try again.")),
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
    liked,
    likes: shownCount(counted.count, counted.liked, liked),
    toggleLike: () => withAccount("to like posts", () => like.toggle()),
    /** A double-tap: only ever likes. */
    likeOnce: () => withAccount("to like posts", () => like.set(true)),
    saved,
    toggleSave: () => withAccount("to save posts", () => save.toggle()),
  };
}
