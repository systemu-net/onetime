// Follow / Following (CREATOR_PAGES.md §1, phase 4). The page's main button
// for visitors, and a small one beside the creator's name in an open post.
// "Following" reads "Unfollow" under a mouse, so taking it back is plain.
// The state behind it is useFollow.ts.
import { cx } from "@/components/copilot/classes";
import { Check, UserPlus } from "lucide-react";

export type FollowControl = { following: boolean; toggle: () => void };

export default function FollowButton({
  following,
  onToggle,
  variant = "hero",
}: {
  following: boolean;
  onToggle: () => void;
  /** "hero": the page's button; "link": the small one beside a name. */
  variant?: "hero" | "link";
}) {
  if (variant === "link") {
    return (
      <button type="button" className={cx("tlp-follow-link", following && "is-on")} aria-pressed={following} onClick={onToggle}>
        {following ? "Following" : "Follow"}
      </button>
    );
  }
  return (
    <button
      type="button"
      className={cx("tlp-btn tlp-follow", following ? "tlp-btn--ghost is-on" : "tlp-btn--accent")}
      aria-pressed={following}
      onClick={onToggle}
    >
      {following ? <Check size={16} aria-hidden /> : <UserPlus size={16} aria-hidden />}
      {following ? (
        <>
          <span className="tlp-follow-on">Following</span>
          <span className="tlp-follow-off" aria-hidden>
            Unfollow
          </span>
        </>
      ) : (
        "Follow"
      )}
    </button>
  );
}
