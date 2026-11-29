// Following a page, for the whole page (CREATOR_PAGES.md §3, phase 4): the
// hero's button and the open post's agree, the count moves at once, and a
// failure puts both back. Signed out, the tap opens the sign-in sheet and the
// follow goes through once they're in.
import { followPage } from "@/apis/social";
import { useEffect, useRef, useState } from "react";
import type { RequireAccount } from "./comments/CommentsList";
import { socialError, toast } from "./toast";
import { shownCount } from "./toggleQueue";
import { useToggle } from "./useToggle";

export function useFollow({
  handle,
  following: serverFollowing,
  count: serverCount,
  token,
  requireAccount,
}: {
  handle: string;
  following: boolean;
  /** null when the page hides how many follow it. */
  count: number | null;
  token?: string;
  requireAccount: RequireAccount;
}) {
  const tokenRef = useRef(token);
  if (token) tokenRef.current = token;
  const [counted, setCounted] = useState({ count: serverCount, following: serverFollowing });
  useEffect(() => setCounted({ count: serverCount, following: serverFollowing }), [serverCount, serverFollowing]);

  const [following, toggle] = useToggle(serverFollowing, (on) => followPage(tokenRef.current ?? "", handle, on), {
    onSettled: (result) => setCounted({ count: result.followers_count, following: result.following }),
    onError: (error) => toast(socialError(error)),
  });

  return {
    following,
    count: counted.count === null ? null : shownCount(counted.count, counted.following, following),
    toggle: () => {
      if (tokenRef.current) return toggle.toggle();
      requireAccount(`to follow @${handle}`, async (jwt) => {
        tokenRef.current = jwt;
        toggle.set(true);
        return true;
      }).catch(() => {});
    },
  };
}
