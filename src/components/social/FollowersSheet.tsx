// Who follows the owner's page, newest first (CREATOR_PAGES.md §3, phase 4).
// Only the owner sees it; a follower's own page is linked when it's public.
import { fetchFollowers } from "@/apis/social";
import SupportSheet from "@/components/profile/SupportSheet";
import { LetterAvatar } from "@/components/support/comments";
import type { Follower } from "@/types/social";
import { timeAgo } from "@/utils/timeAgo";
import { useEffect, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { socialError } from "./toast";

export default function FollowersSheet({
  open,
  onClose,
  token,
  accent,
}: {
  open: boolean;
  onClose: () => void;
  token: string;
  accent?: string | null;
}) {
  const [rows, setRows] = useState<Follower[] | null>(null);
  const [next, setNext] = useState<string | null>(null);
  const [count, setCount] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setError(null);
    fetchFollowers(token)
      .then((page) => {
        if (!active) return;
        setRows(page.followers);
        setNext(page.next_cursor);
        setCount(page.count);
      })
      .catch((err) => active && setError(socialError(err, "Your followers didn't load. Try again.")));
    return () => {
      active = false;
    };
  }, [open, token]);

  const more = async () => {
    if (!next || loading) return;
    setLoading(true);
    try {
      const page = await fetchFollowers(token, next);
      setRows((list) => [...(list ?? []), ...page.followers]);
      setNext(page.next_cursor);
    } catch (err) {
      setError(socialError(err, "More followers didn't load. Try again."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <SupportSheet open={open} onClose={onClose} accent={accent} title={count !== null ? `Followers · ${count.toLocaleString()}` : "Followers"}>
      {rows === null && !error && (
        <div className="tlp-comments-skel" aria-busy="true" aria-label="Loading followers">
          <span />
          <span />
        </div>
      )}
      {error && <p className="tlp-comments-note">{error}</p>}
      {rows && rows.length === 0 && <p className="tlp-comments-note">No followers yet. Share your page, and people who follow it show up here.</p>}
      {rows && rows.length > 0 && (
        <ul className="tlp-people">
          {rows.map((row) => (
            <li key={row.id} className="tlp-person">
              <LetterAvatar name={row.name} src={row.avatar_url} size={40} />
              <span className="tlp-person-who">
                {row.href ? (
                  <RouterLink to={row.href} onClick={onClose}>
                    <b>{row.name}</b>
                  </RouterLink>
                ) : (
                  <b>{row.name}</b>
                )}
                <span>
                  {row.handle ? `@${row.handle} · ` : ""}followed {timeAgo(row.followed_at)}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
      {next && (
        <button type="button" className="tlp-comments-more" onClick={() => void more()} disabled={loading}>
          {loading ? "Loading…" : "More"}
        </button>
      )}
    </SupportSheet>
  );
}
