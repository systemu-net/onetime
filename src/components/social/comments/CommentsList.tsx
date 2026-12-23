// A post's comments (CREATOR_PAGES.md §1, phase 4): newest first, each with
// its replies folded under it, Instagram-style ("anna  Love this", then the
// time, Reply and "⋯"). The "⋯" menu deletes your own, lets the creator
// remove anyone's, and reports or blocks the person who wrote it.
import { blockCommenter } from "@/apis/social";
import { cx } from "@/components/copilot/classes";
import ReportDialog from "@/components/fans/ReportDialog";
import RichText from "@/components/posts/richText";
import IdentityBadge from "@/components/profile/IdentityBadge";
import { LetterAvatar } from "@/components/support/comments";
import type { PostComment } from "@/types/social";
import { fullDate } from "@/utils/timeAgo";
import { Menu, MenuButton, MenuItem, MenuItems } from "@headlessui/react";
import { Flag, MoreHorizontal, ShieldOff, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import ConfirmDialog from "../ConfirmDialog";
import { plural, shortAgo } from "../time";
import { socialError, toast } from "../toast";
import type { Comments, Replies } from "./useComments";

/** Signs the visitor in first when needed, then runs the action with their token. */
export type RequireAccount = (why: string, action: (jwt: string) => Promise<boolean>) => Promise<boolean>;

type Confirm = { kind: "delete" | "remove" | "block"; comment: PostComment } | null;

export default function CommentsList({
  comments,
  requireAccount,
  onReply,
}: {
  comments: Comments;
  requireAccount: RequireAccount;
  /** Reply pressed: the composer takes it from here. */
  onReply: (comment: PostComment) => void;
}) {
  const [reporting, setReporting] = useState<PostComment | null>(null);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canReply = comments.rule === "open" || comments.rule === "sign_in";

  // A comment a notice pointed at comes into view once it's on screen.
  useEffect(() => {
    if (comments.status !== "ready" || !comments.highlight) return;
    const frame = requestAnimationFrame(() =>
      document.getElementById(`comment-${comments.highlight}`)?.scrollIntoView({ block: "nearest", behavior: "smooth" }),
    );
    return () => cancelAnimationFrame(frame);
  }, [comments.status, comments.highlight]);

  const blocked = (comment: PostComment) => {
    comments.hideAuthor(comment.author.handle);
    toast(`You blocked ${comment.author.handle ? `@${comment.author.handle}` : comment.author.name}.`);
  };

  // Signed out: the sign-in sheet is the confirmation; one dialog at a time.
  const signInToBlock = (comment: PostComment) =>
    requireAccount("to block someone", async (jwt) => {
      await blockCommenter(jwt, comment.id);
      blocked(comment);
      return true;
    }).catch((err) => toast(socialError(err)));

  const act = async () => {
    if (!confirm) return;
    const { kind, comment } = confirm;
    const token = comments.tokenRef.current;
    if (!token) return;
    setBusy(true);
    setError(null);
    try {
      if (kind === "block") {
        await blockCommenter(token, comment.id);
        blocked(comment);
      } else {
        await comments.remove(comment);
        toast(kind === "delete" ? "Comment deleted." : "Comment removed.");
      }
      setConfirm(null);
    } catch (err) {
      setError(socialError(err));
    } finally {
      setBusy(false);
    }
  };

  const menuFor = (comment: PostComment) => (
    <CommentMenu
      comment={comment}
      onDelete={() => setConfirm({ kind: "delete", comment })}
      onRemove={() => setConfirm({ kind: "remove", comment })}
      onReport={() => setReporting(comment)}
      onBlock={() => (comments.tokenRef.current ? setConfirm({ kind: "block", comment }) : void signInToBlock(comment))}
    />
  );

  const who = confirm?.comment.author.handle ? `@${confirm.comment.author.handle}` : (confirm?.comment.author.name ?? "");

  return (
    <section className="tlp-comments" aria-label="Comments">
      {comments.status === "loading" && (
        <div className="tlp-comments-skel" aria-busy="true" aria-label="Loading comments">
          <span />
          <span />
        </div>
      )}
      {comments.status === "error" && (
        <p className="tlp-comments-note">
          Comments didn't load.{" "}
          <button type="button" className="tlp-linkish" onClick={comments.retry}>
            Try again
          </button>
        </p>
      )}
      {comments.status === "ready" && comments.items.length === 0 && (
        <p className="tlp-comments-note">{canReply ? "No comments yet. Start the conversation." : "No comments yet."}</p>
      )}

      {comments.items.length > 0 && (
        <ul className="tlp-comment-list">
          {comments.items.map((comment) => (
            <TopComment
              key={comment.id}
              comment={comment}
              replies={comments.repliesFor(comment.id)}
              highlight={comments.highlight}
              canReply={canReply}
              onReply={onReply}
              onToggleReplies={() => comments.toggleReplies(comment)}
              onMoreReplies={(cursor) => void comments.loadReplies(comment, cursor)}
              menuFor={menuFor}
            />
          ))}
        </ul>
      )}

      {comments.next && (
        <button type="button" className="tlp-comments-more" onClick={() => void comments.loadMore()} disabled={comments.loadingMore}>
          {comments.loadingMore ? "Loading…" : "More comments"}
        </button>
      )}

      <ReportDialog
        open={reporting !== null}
        onClose={() => setReporting(null)}
        handle={reporting?.author.handle ?? ""}
        token={comments.tokenRef.current}
        commentId={reporting?.id}
        layer="z-[100]"
      />
      <ConfirmDialog
        open={confirm !== null}
        onClose={() => {
          setConfirm(null);
          setError(null);
        }}
        title={
          confirm?.kind === "block" ? `Block ${who}?` : confirm?.kind === "remove" ? "Remove this comment?" : "Delete your comment?"
        }
        confirmLabel={confirm?.kind === "block" ? "Block" : confirm?.kind === "remove" ? "Remove" : "Delete"}
        danger
        busy={busy}
        error={error}
        onConfirm={() => void act()}
      >
        {confirm?.kind === "block" ? (
          <p>
            Neither of you will be able to follow, like or comment on the other's posts, or reply to each other. Follows, likes and
            comments between you are removed. They aren't told.
          </p>
        ) : confirm?.kind === "remove" ? (
          <p>It's hidden from everyone{confirm.comment.parent_id ? "" : ", with its replies"}. {confirm.comment.author.name} isn't told.</p>
        ) : (
          <p>{confirm && !confirm.comment.parent_id && confirm.comment.replies_count > 0 ? "Its replies go too. " : ""}This can't be undone.</p>
        )}
      </ConfirmDialog>
    </section>
  );
}

function TopComment({
  comment,
  replies,
  highlight,
  canReply,
  onReply,
  onToggleReplies,
  onMoreReplies,
  menuFor,
}: {
  comment: PostComment;
  replies: Replies;
  highlight: number | null;
  canReply: boolean;
  onReply: (comment: PostComment) => void;
  onToggleReplies: () => void;
  onMoreReplies: (cursor: string | null) => void;
  menuFor: (comment: PostComment) => React.ReactNode;
}) {
  // Replies still on the server: those not loaded yet, or the next page.
  const more = replies.loaded ? replies.next !== null : comment.replies_count > replies.items.length;
  return (
    <li className={cx("tlp-comment", highlight === comment.id && "tlp-comment--marked")} id={`comment-${comment.id}`}>
      <CommentBody comment={comment} canReply={canReply} onReply={onReply} menu={menuFor(comment)} />
      {comment.replies_count > 0 && (
        <div className="tlp-replies">
          <button type="button" className="tlp-replies-toggle" aria-expanded={replies.open} onClick={onToggleReplies}>
            <span aria-hidden className="tlp-replies-line" />
            {replies.open ? "Hide replies" : `View ${plural(comment.replies_count, "reply", "replies")}`}
          </button>
          {replies.open && (
            <ul className="tlp-reply-list">
              {replies.items.map((reply) => (
                <li key={reply.id} className={cx("tlp-comment", highlight === reply.id && "tlp-comment--marked")} id={`comment-${reply.id}`}>
                  <CommentBody comment={reply} small canReply={canReply} onReply={onReply} menu={menuFor(reply)} />
                </li>
              ))}
              {replies.loading && <li className="tlp-comments-note">Loading replies…</li>}
              {more && !replies.loading && (
                <li>
                  <button type="button" className="tlp-comments-more" onClick={() => onMoreReplies(replies.loaded ? replies.next : null)}>
                    More replies
                  </button>
                </li>
              )}
            </ul>
          )}
        </div>
      )}
    </li>
  );
}

function CommentBody({
  comment,
  small = false,
  canReply,
  onReply,
  menu,
}: {
  comment: PostComment;
  small?: boolean;
  canReply: boolean;
  onReply: (comment: PostComment) => void;
  menu: React.ReactNode;
}) {
  const { author } = comment;
  const name = author.href ? (
    <RouterLink to={author.href} className="tlp-comment-name">
      {author.name}
    </RouterLink>
  ) : (
    <b className="tlp-comment-name">{author.name}</b>
  );
  return (
    <div className="tlp-comment-row">
      <LetterAvatar name={author.name} src={author.avatar_url} size={small ? 26 : 32} />
      <div className="tlp-comment-main">
        <p className="tlp-comment-text">
          {name}
          <IdentityBadge
            verified={author.verified}
            officialOrganization={author.official_organization}
            size={13}
            className="tlp-comment-tick"
          />
          {author.creator && <span className="tlp-comment-badge">Creator</span>} <RichText text={comment.body} />
        </p>
        <div className="tlp-comment-meta">
          <time dateTime={comment.created_at} title={fullDate(comment.created_at)}>
            {shortAgo(comment.created_at)}
          </time>
          {canReply && comment.replyable !== false && (
            <button type="button" onClick={() => onReply(comment)} aria-label={`Reply to ${author.name}`}>
              Reply
            </button>
          )}
          {menu}
        </div>
      </div>
    </div>
  );
}

function CommentMenu({
  comment,
  onDelete,
  onRemove,
  onReport,
  onBlock,
}: {
  comment: PostComment;
  onDelete: () => void;
  onRemove: () => void;
  onReport: () => void;
  onBlock: () => void;
}) {
  return (
    <Menu>
      <MenuButton className="tlp-comment-more" aria-label={`More for ${comment.author.name}'s comment`}>
        <MoreHorizontal size={16} aria-hidden />
      </MenuButton>
      <MenuItems anchor="bottom start" className="tlp tly-ui tlp-menu tlp-menu--top font-sans">
        {comment.mine && (
          <MenuItem>
            <button type="button" className="tlp-menu-item tlp-menu-item--danger" onClick={onDelete}>
              <Trash2 size={15} aria-hidden /> Delete
            </button>
          </MenuItem>
        )}
        {comment.can_remove && (
          <MenuItem>
            <button type="button" className="tlp-menu-item tlp-menu-item--danger" onClick={onRemove}>
              <Trash2 size={15} aria-hidden /> Remove
            </button>
          </MenuItem>
        )}
        {!comment.mine && (
          <MenuItem>
            <button type="button" className="tlp-menu-item" onClick={onReport}>
              <Flag size={15} aria-hidden /> Report
            </button>
          </MenuItem>
        )}
        {!comment.mine && comment.author.handle && (
          <MenuItem>
            <button type="button" className="tlp-menu-item" onClick={onBlock}>
              <ShieldOff size={15} aria-hidden /> Block @{comment.author.handle}
            </button>
          </MenuItem>
        )}
      </MenuItems>
    </Menu>
  );
}
