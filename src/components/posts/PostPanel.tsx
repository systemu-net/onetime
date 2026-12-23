// One post: its photos, who posted it, the caption and (phase 4) like, comment,
// share, QR code and save, Instagram's order. Used by the viewer (a panel
// beside the photos on desktop, a card in the phone's feed) and by the
// following feed in a person's corner.
import { postQrUrl } from "@/apis/posts";
import CommentComposer from "@/components/social/comments/CommentComposer";
import CommentsList, { type RequireAccount } from "@/components/social/comments/CommentsList";
import { useComments } from "@/components/social/comments/useComments";
import FollowButton, { type FollowControl } from "@/components/social/FollowButton";
import { plural } from "@/components/social/time";
import { toast } from "@/components/social/toast";
import { usePostEngagement } from "@/components/social/usePostEngagement";
import IdentityBadge from "@/components/profile/IdentityBadge";
import SupportSheet from "@/components/profile/SupportSheet";
import type { FullPost } from "@/types/posts";
import type { SupportCardInfo } from "@/types/support";
import { moneyPer } from "@/utils/money";
import ReportDialog from "@/components/fans/ReportDialog";
import { Bookmark, Crown, EyeOff, Flag, Heart, Lock, MessageCircle, QrCode, Send } from "lucide-react";
import { type ReactNode, useRef, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import Caption from "./Caption";
import PhotoCarousel from "./PhotoCarousel";
import "@/components/social/social.css";

export type JoinHandler = (tierId: number) => Promise<boolean>;

function timeAgo(iso: string | null): string {
  if (!iso) return "";
  const seconds = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days} day${days === 1 ? "" : "s"} ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: "long", day: "numeric", year: days > 300 ? "numeric" : undefined });
}

function initials(name: string) {
  return name.replace(/[^\p{L}\p{N} ]/gu, " ").trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "@";
}

// A members-only post this visitor can't open: its public blur at the post's
// shape, and the way in (CREATOR_PAGES.md §1, phase 3).
function LockedMedia({
  post,
  onJoin,
  onSignIn,
  pageHref,
}: {
  post: FullPost;
  onJoin?: JoinHandler;
  onSignIn?: () => void;
  /** Away from the creator's page (the feed): join there. */
  pageHref?: string;
}) {
  const ratio = post.aspect === "1:1" ? "1 / 1" : post.aspect === "1.91:1" ? "1.91 / 1" : "4 / 5";
  const photo = post.photos[0];
  const offer = post.join;
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const join = async () => {
    if (!offer || !onJoin) return;
    setJoining(true);
    setError(null);
    try {
      // On the way to checkout: keep saying so until the page changes.
      if (!(await onJoin(offer.tier_id))) setJoining(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Nothing was charged.");
      setJoining(false);
    }
  };

  return (
    // `clip`, not `hidden`: a hidden box can still be scrolled (focus coming
    // back to "Sign in" did), which slid the blur and the text off-centre.
    <div className="tlp-carousel" style={{ aspectRatio: ratio, position: "relative", overflow: "clip", background: photo?.color ?? "#2b2b36" }}>
      {photo?.placeholder && (
        // Fills the box whatever its height works out to; scaled past the
        // edges so the blur never fades to the background there.
        <img
          src={photo.placeholder}
          alt=""
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", filter: "blur(18px)", transform: "scale(1.2)" }}
        />
      )}
      <div className="tlp-locked">
        <Lock size={28} aria-hidden />
        <b>{offer ? `For ${offer.name} members` : "For members"}</b>
        {offer && onJoin && (
          <button type="button" className="tlp-chip tlp-chip--accent" disabled={joining} onClick={join}>
            {joining ? "Opening checkout…" : `Join for ${moneyPer(offer.price_cents, offer.currency, offer.interval)} to see this`}
          </button>
        )}
        {!onJoin && pageHref && (
          <RouterLink className="tlp-chip tlp-chip--accent" to={pageHref}>
            {offer ? `Join for ${moneyPer(offer.price_cents, offer.currency, offer.interval)}` : "See how to join"}
          </RouterLink>
        )}
        {error && (
          <span className="tlp-locked-small" role="alert">
            {error}
          </span>
        )}
        {onSignIn && (
          <span className="tlp-locked-small">
            Already a member?{" "}
            <button type="button" onClick={onSignIn}>
              Sign in
            </button>
          </span>
        )}
      </div>
    </div>
  );
}

export default function PostPanel({
  post,
  handle,
  support,
  accent,
  priority,
  inline,
  token,
  onSupport,
  onJoin,
  onSignIn,
  ownerView = false,
  ownerActions,
  requireAccount,
  follow,
  focusComment,
  authorHref,
  onReviewHeld,
}: {
  post: FullPost;
  handle: string;
  support: SupportCardInfo | null;
  accent?: string | null;
  priority?: boolean;
  /** Comments in the panel (desktop viewer); otherwise in a sheet. */
  inline: boolean;
  token?: string;
  onSupport?: (post: FullPost) => void;
  onJoin?: JoinHandler;
  onSignIn?: () => void;
  ownerView?: boolean;
  ownerActions?: (post: FullPost) => ReactNode;
  requireAccount: RequireAccount;
  follow?: FollowControl;
  focusComment?: number | null;
  /** Link the name to the creator's page (the feed). */
  authorHref?: string;
  /** The owner: open what their hidden words held on this post. */
  onReviewHeld?: (code: string) => void;
}) {
  const [qr, setQr] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [sheet, setSheet] = useState(Boolean(focusComment) && !inline);
  const [focusKey, setFocusKey] = useState(0);
  const [burst, setBurst] = useState(0);
  const lastTap = useRef(0);
  const share = post.short_url || post.url;
  const canShare = typeof navigator !== "undefined" && "share" in navigator;
  const engagement = usePostEngagement({ post, handle, token, requireAccount });
  const open = !post.locked;
  const comments = useComments({
    handle,
    code: post.code,
    token,
    enabled: open && (inline || sheet),
    initialCount: post.comments_count,
    initialRule: post.comments.rule,
    focusId: focusComment,
  });
  const rule = comments.rule ?? post.comments.rule;
  const commentsCount = comments.status === "idle" ? post.comments_count : comments.count;

  // One sheet at a time: the phone's comments make way for the sign-in sheet
  // and come back after (what was written is kept).
  const sheetAccount: RequireAccount = (why, action) => {
    if (inline || !sheet) return requireAccount(why, action);
    setSheet(false);
    return requireAccount(why, action).finally(() => setSheet(true));
  };

  const onShare = async () => {
    if (canShare) {
      navigator.share({ title: `${post.author.display_name} on thin.ly`, url: share }).catch(() => {});
      return;
    }
    await navigator.clipboard?.writeText(share).catch(() => {});
    toast("Link copied.");
  };

  const openComments = () => {
    if (inline) setFocusKey((key) => key + 1);
    else setSheet(true);
  };

  const heart = () => {
    if (!open) return;
    setBurst((value) => value + 1);
    engagement.likeOnce();
  };
  // Double-tap on a phone (the second tap within 300 ms), double-click on a
  // computer; the click a phone sends after a double-tap is ignored.
  const onTouchEnd = () => {
    const now = Date.now();
    if (now - lastTap.current < 300) {
      lastTap.current = now + 400;
      heart();
    } else {
      lastTap.current = now;
    }
  };
  const onDoubleClick = () => {
    if (Date.now() < lastTap.current) return;
    heart();
  };

  const supporters = post.support.supporters_count;
  const textOnly = !post.locked && post.photos.length === 0;
  const commentsOn = open && rule !== null && rule !== "off";
  const name = (
    <b>
      {post.author.display_name}{" "}
      <IdentityBadge
        verified={post.author.verified}
        officialOrganization={post.author.official_organization}
        size={14}
        className="inline align-[-2px]"
      />
    </b>
  );

  // The owner: what their hidden words are holding on this post.
  const held =
    ownerView && onReviewHeld && comments.heldCount > 0 ? (
      <button type="button" className="tlp-held-line" onClick={() => onReviewHeld(post.code)}>
        <EyeOff size={15} aria-hidden />
        {comments.heldCount === 1 ? "1 comment is waiting for your review" : `${comments.heldCount} comments are waiting for your review`}
        <b>Review</b>
      </button>
    ) : null;
  const list = (
    <>
      {held}
      <CommentsList comments={comments} requireAccount={inline ? requireAccount : sheetAccount} onReply={(comment) => comments.setReplyTo(comment)} />
    </>
  );
  const composer = (
    <CommentComposer
      comments={comments}
      requireAccount={inline ? requireAccount : sheetAccount}
      focusKey={focusKey}
      onSupport={support && onSupport && !ownerView ? () => onSupport(post) : undefined}
      supportLabel={support ? `${support.unit_emoji} Support @${handle}` : undefined}
    />
  );

  return (
    <article className={`tlp-viewer-panel${textOnly ? " tlp-viewer-panel--text" : ""}`} aria-label={`Post by @${handle}`}>
      {!textOnly && (
        <div className="tlp-viewer-media" onDoubleClick={onDoubleClick} onTouchEnd={onTouchEnd}>
          {post.locked ? (
            <LockedMedia post={post} onJoin={onJoin} onSignIn={onSignIn} pageHref={authorHref ? `${authorHref}/p/${post.code}` : undefined} />
          ) : (
            <PhotoCarousel photos={post.photos} aspect={post.aspect} priority={priority} />
          )}
          {burst > 0 && (
            <span key={burst} className="tlp-heart-burst" aria-hidden>
              <Heart size={96} fill="currentColor" strokeWidth={0} />
            </span>
          )}
        </div>
      )}
      <div className="tlp-viewer-side">
        <header className="tlp-viewer-head">
          <span className="tlp-viewer-avatar">
            {post.author.avatar_url ? <img src={post.author.avatar_url} alt="" /> : initials(post.author.display_name)}
          </span>
          <span className="tlp-viewer-who">
            {authorHref ? (
              <RouterLink to={authorHref} className="tlp-viewer-who-link">
                {name}
              </RouterLink>
            ) : (
              name
            )}
            <span>@{post.author.handle}</span>
          </span>
          {follow && !ownerView && (
            <span className="tlp-viewer-follow">
              <FollowButton variant="link" following={follow.following} onToggle={follow.toggle} />
            </span>
          )}
        </header>
        <div className="tlp-viewer-body">
          {post.locked ? (
            <p className="tlp-viewer-caption" style={{ color: "var(--ink-3)" }}>
              <Lock size={14} style={{ display: "inline", verticalAlign: "-2px" }} aria-hidden /> This post is for members.
            </p>
          ) : post.caption ? (
            <Caption text={post.caption} />
          ) : null}
          {post.members_only && !post.locked && (
            <p className="tlp-viewer-note" style={{ marginTop: 10 }}>
              <Crown size={13} style={{ display: "inline", verticalAlign: "-2px" }} aria-hidden /> For members
            </p>
          )}
          <time className="tlp-viewer-time" dateTime={post.published_at ?? undefined}>
            {timeAgo(post.published_at)}
          </time>
          {/* Comments switched off are hidden too, as the composer says. */}
          {inline && open && rule !== "off" && list}
        </div>
        <footer className="tlp-viewer-foot">
          <div className="tlp-act-row">
            {open && (
              <button
                type="button"
                className="tlp-act tlp-act--like"
                aria-pressed={engagement.liked}
                aria-label={engagement.liked ? "Unlike" : "Like"}
                onClick={engagement.toggleLike}
              >
                <Heart size={24} fill={engagement.liked ? "currentColor" : "none"} />
              </button>
            )}
            {commentsOn && (
              <button type="button" className="tlp-act" aria-label="Comment" onClick={openComments}>
                <MessageCircle size={24} />
              </button>
            )}
            <button type="button" className="tlp-act" aria-label="Share" onClick={() => void onShare()}>
              <Send size={22} />
            </button>
            <button type="button" className="tlp-act" aria-label="QR code" aria-expanded={qr} onClick={() => setQr((v) => !v)}>
              <QrCode size={22} />
            </button>
            {open && !ownerView && !post.viewer?.owner && (
              <button type="button" className="tlp-act" aria-label="Report post" title="Report post" onClick={() => setReporting(true)}>
                <Flag size={20} aria-hidden />
              </button>
            )}
            {open && (
              <button
                type="button"
                className="tlp-act tlp-act--end"
                aria-pressed={engagement.saved}
                aria-label={engagement.saved ? "Remove from Saved" : "Save"}
                onClick={engagement.toggleSave}
              >
                <Bookmark size={24} fill={engagement.saved ? "currentColor" : "none"} />
              </button>
            )}
          </div>
          {open && (
            <p className="tlp-likes">
              {engagement.likes > 0 ? plural(engagement.likes, "like") : ownerView ? "No likes yet" : "Be the first to like this"}
            </p>
          )}
          {!inline && commentsOn && (
            <button type="button" className="tlp-comments-open" onClick={openComments}>
              {commentsCount > 0 ? `View ${commentsCount === 1 ? "1 comment" : `all ${commentsCount.toLocaleString()} comments`}` : "Add a comment…"}
            </button>
          )}
          {supporters !== null && supporters > 0 && (
            <p className="tlp-viewer-note">
              {supporters.toLocaleString()} {supporters === 1 ? "person" : "people"} supported after this post.
            </p>
          )}
          {((support && onSupport && open) || ownerActions) && (
            <div className="tlp-viewer-actions">
              {support && onSupport && open && (
                <button type="button" className={`tlp-chip${post.support.ask ? " tlp-chip--accent" : ""}`} onClick={() => onSupport(post)}>
                  <span aria-hidden>{support.unit_emoji}</span> Support this post
                </button>
              )}
              {ownerActions?.(post)}
            </div>
          )}
          {qr && (
            <div className="tlp-viewer-qr">
              <img src={postQrUrl(handle, post.code)} alt={`QR code for this post: ${share}`} />
              <p>
                Scan to open this post.
                <br />
                <b>{share.replace(/^https?:\/\//, "")}</b>
              </p>
            </div>
          )}
          {inline && open && composer}
        </footer>
      </div>

      {reporting && (
        <ReportDialog open onClose={() => setReporting(false)} handle={handle} postCode={post.code} token={token} layer="z-[100]" />
      )}
      {!inline && open && (
        <SupportSheet open={sheet} onClose={() => setSheet(false)} accent={accent} title={commentsCount > 0 ? `Comments · ${commentsCount.toLocaleString()}` : "Comments"}>
          <div className="tlp-csheet">
            {list}
            <div className="tlp-csheet-composer">{composer}</div>
          </div>
        </SupportSheet>
      )}
    </article>
  );
}
