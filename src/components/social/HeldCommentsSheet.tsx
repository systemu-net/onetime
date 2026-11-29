// What the owner's hidden words held, waiting for their review
// (CREATOR_PAGES.md §11, phase 4): across their posts, or one post's. Show
// puts a comment out for everyone; Remove takes it down for good.
import { approveComment, deleteComment, fetchHeldComments } from "@/apis/social";
import RichText from "@/components/posts/richText";
import SupportSheet from "@/components/profile/SupportSheet";
import { LetterAvatar } from "@/components/support/comments";
import type { HeldComment } from "@/types/social";
import { fullDate } from "@/utils/timeAgo";
import { useEffect, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { emitModerated } from "./moderation";
import { shortAgo } from "./time";
import { socialError, toast } from "./toast";

/** "Held for “spam”", "Held as offensive language", or both. */
function heldReason(row: HeldComment): string {
  const words = row.held_for.map((word) => `“${word}”`).join(", ");
  if (words && row.held_offensive) return `Held for ${words} and as offensive language`;
  if (row.held_offensive) return "Held as offensive language";
  return `Held for ${words}`;
}

export default function HeldCommentsSheet({
  open,
  onClose,
  token,
  handle,
  accent,
  post,
  onChanged,
}: {
  open: boolean;
  onClose: () => void;
  token: string;
  handle: string;
  accent?: string | null;
  /** One post's code, or all posts. */
  post?: string | null;
  /** One fewer is waiting. */
  onChanged: () => void;
}) {
  const [rows, setRows] = useState<HeldComment[] | null>(null);
  const [next, setNext] = useState<string | null>(null);
  const [count, setCount] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setRows(null);
    setFailed(false);
    fetchHeldComments(token, { post })
      .then((page) => {
        if (!active) return;
        setRows(page.comments);
        setNext(page.next_cursor);
        setCount(page.count);
      })
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
  }, [open, token, post]);

  const more = async () => {
    if (!next || loading) return;
    setLoading(true);
    try {
      const page = await fetchHeldComments(token, { post, cursor: next });
      setRows((list) => [...(list ?? []), ...page.comments]);
      setNext(page.next_cursor);
    } catch (err) {
      toast(socialError(err, "More didn't load. Try again."));
    } finally {
      setLoading(false);
    }
  };

  const act = async (row: HeldComment, kind: "show" | "remove") => {
    setBusy(row.id);
    try {
      if (kind === "show") await approveComment(token, row.id);
      else await deleteComment(token, row.id);
      setRows((list) => (list ?? []).filter((other) => other.id !== row.id));
      setCount((value) => Math.max(0, (value ?? 1) - 1));
      onChanged();
      emitModerated();
      toast(kind === "show" ? `${row.author.name}'s comment is showing now.` : "Comment removed.");
    } catch (err) {
      toast(socialError(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <SupportSheet
      open={open}
      onClose={onClose}
      accent={accent}
      title={count ? `Waiting for review · ${count.toLocaleString()}` : "Waiting for review"}
    >
      {post && <p className="tlp-comments-note">On this post. Comments with your hidden words wait here until you show or remove them.</p>}
      {rows === null && !failed && (
        <div className="tlp-comments-skel" aria-busy="true" aria-label="Loading">
          <span />
          <span />
        </div>
      )}
      {failed && <p className="tlp-comments-note">These didn't load. Close this and try again.</p>}
      {rows && rows.length === 0 && (
        <p className="tlp-comments-note">Nothing is waiting. New comments with your hidden words wait here for you.</p>
      )}
      {rows && rows.length > 0 && (
        <ul className="tlp-held-list">
          {rows.map((row) => (
            <li key={row.id} className="tlp-held">
              <div className="tlp-comment-row">
                <LetterAvatar name={row.author.name} src={row.author.avatar_url} size={32} />
                <div className="tlp-comment-main">
                  <p className="tlp-comment-text">
                    <b className="tlp-comment-name">{row.author.name}</b> <RichText text={row.body} />
                  </p>
                  <p className="tlp-held-why">
                    {heldReason(row)} ·{" "}
                    <RouterLink to={`/@${handle}/p/${row.post.code}`} onClick={onClose}>
                      {row.post.caption ? `on “${row.post.caption}”` : "on your post"}
                    </RouterLink>{" "}
                    ·{" "}
                    <time dateTime={row.created_at} title={fullDate(row.created_at)}>
                      {shortAgo(row.created_at)}
                    </time>
                  </p>
                  <div className="tlp-held-actions">
                    <button type="button" className="tlp-chip tlp-chip--accent" disabled={busy === row.id} onClick={() => void act(row, "show")}>
                      Show
                    </button>
                    <button type="button" className="tlp-chip" disabled={busy === row.id} onClick={() => void act(row, "remove")}>
                      Remove
                    </button>
                  </div>
                </div>
                {row.post.cover && <img className="tlp-held-thumb" src={row.post.cover} alt="" loading="lazy" />}
              </div>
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
