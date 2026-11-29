// Following whoever made each post, where one screen steps through posts by
// many creators (a #tag's, CREATOR_PAGES.md Phase 6). Every post by the same
// creator agrees, and each creator's button keeps toggleQueue's rules: it
// answers at once, the last tap wins, a failure puts it back. Signed out, the
// tap asks them to sign in and the follow goes through once they're in. No
// button beside your own name.
import { followPage } from "@/apis/social";
import type { FullPost } from "@/types/posts";
import { useRef, useState } from "react";
import type { RequireAccount } from "./comments/CommentsList";
import type { FollowControl } from "./FollowButton";
import { socialError, toast } from "./toast";
import { createToggle, type Toggle } from "./toggleQueue";

export function useFollows(token: string | undefined, requireAccount: RequireAccount) {
  const tokenRef = useRef(token);
  if (token) tokenRef.current = token;
  // What's shown, per handle, once someone has tapped; the post's own word before that.
  const [shown, setShown] = useState<Record<string, boolean>>({});
  const toggles = useRef(new Map<string, Toggle>());

  const toggleFor = (handle: string, initial: boolean) => {
    let toggle = toggles.current.get(handle);
    if (!toggle) {
      toggle = createToggle({
        initial,
        send: (on) => followPage(tokenRef.current ?? "", handle, on),
        onShown: (on) => setShown((current) => ({ ...current, [handle]: on })),
        onError: (error) => toast(socialError(error)),
      });
      toggles.current.set(handle, toggle);
    }
    return toggle;
  };

  return (post: FullPost): FollowControl | undefined => {
    if (post.viewer?.owner) return undefined;
    const handle = post.author.handle;
    const server = post.viewer?.following ?? false;
    return {
      following: shown[handle] ?? server,
      toggle: () => {
        if (tokenRef.current) return toggleFor(handle, server).toggle();
        requireAccount(`to follow @${handle}`, async (jwt) => {
          tokenRef.current = jwt;
          toggleFor(handle, false).set(true);
          return true;
        }).catch(() => {});
      },
    };
  };
}
