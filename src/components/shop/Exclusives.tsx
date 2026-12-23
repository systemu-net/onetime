import { fetchGridPage } from "@/apis/posts";
import PostsSection from "@/components/posts/PostsSection";
import { revealSection } from "@/components/profile/layout";
import { useOptionalOwnerPage } from "@/components/profile/owner/ownerContext";
import type { GridPage } from "@/types/posts";
import { Crown, Plus } from "lucide-react";
import { useEffect, useState } from "react";

export default function Exclusives({
  handle,
  token,
  count,
  editing,
  join,
}: {
  handle: string;
  token?: string;
  count: number;
  editing: boolean;
  join?: "members" | "support";
}) {
  const owner = useOptionalOwnerPage();
  const [first, setFirst] = useState<GridPage>();
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!count) return;
    let active = true;
    setFailed(false);
    fetchGridPage(handle, "", token, true)
      .then((page) => {
        if (active) setFirst(page);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [handle, token, count, retry]);
  return (
    <section id="exclusives" className="shop-section">
      <div className="shop-toolbar">
        <h2>
          <Crown size={19} aria-hidden /> Members only{count > 0 && <small>{count}</small>}
        </h2>
        {editing && owner ? (
          <button type="button" className="tlp-chip tlp-chip--accent" aria-haspopup="dialog" onClick={() => owner.openComposer(true)}>
            <Plus size={16} /> New exclusive
          </button>
        ) : (
          join && (
            <button
              className="tlp-chip tlp-chip--accent"
              type="button"
              onClick={() => revealSection(join, join === "support" ? "monthly-support" : undefined)}
            >
              View membership
            </button>
          )
        )}
      </div>
      {!count ? (
        <p className="shop-empty">No members-only posts yet.</p>
      ) : failed ? (
        <button className="tlp-chip" onClick={() => setRetry(retry + 1)}>
          Couldn't load posts. Retry
        </button>
      ) : first ? (
        <PostsSection handle={handle} first={first} token={token} exclusives />
      ) : (
        <div className="tlp-skel h-32" aria-label="Loading exclusives" />
      )}
    </section>
  );
}
