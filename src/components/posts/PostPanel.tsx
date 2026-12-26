// One post: its photos, who posted it, the caption and (phase 4) like, comment,
// share, QR code and save, Instagram's order. Used by the viewer (a panel
// beside the photos on desktop, a card in the phone's feed) and by the
// following feed in a person's corner.
import { postQrUrl } from "@/apis/posts";
import CommentComposer from "@/components/social/comments/CommentComposer";
import CommentsList, { type RequireAccount } from "@/components/social/comments/CommentsList";
import { useComments } from "@/components/social/comments/useComments";
import FollowButton, { type FollowControl } from "@/components/social/FollowButton";
import { ReactionPicker, ReactionSummary } from "@/components/social/ReactionPicker";
import { reactions } from "@/components/social/reactions";
import { toast } from "@/components/social/toast";
import { usePostEngagement } from "@/components/social/usePostEngagement";
import IdentityBadge from "@/components/profile/IdentityBadge";
import { useOptionalOwnerPage } from "@/components/profile/owner/ownerContext";
import ProfilePhotoViewer from "@/components/profile/ProfilePhotoViewer";
import SupportSheet from "@/components/profile/SupportSheet";
import { profilePath } from "@/routes";
import type { FullPost } from "@/types/posts";
import type { SupportCardInfo } from "@/types/support";
import PostUnlock from "./PostUnlock";
import ReportDialog from "@/components/fans/ReportDialog";
import { Bookmark, Crown, EyeOff, Flag, Heart, MessageCircle, QrCode, Send } from "lucide-react";
import { type ReactNode, useRef, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import Caption from "./Caption";
import PhotoCarousel from "./PhotoCarousel";
import InlineVideo from "./InlineVideo";
import "@/components/social/social.css";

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


export default function PostPanel({
  post,
  handle,
  support,
  accent,
  priority,
  inline,
  token,
  onSupport,
  onSignIn,
  ownerView = false,
  ownerActions,
  requireAccount,
  follow,
  focusComment,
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
  onSignIn?: () => void;
  ownerView?: boolean;
  ownerActions?: (post: FullPost) => ReactNode;
  requireAccount: RequireAccount;
  follow?: FollowControl;
  focusComment?: number | null;
  /** The owner: open what their hidden words held on this post. */
  onReviewHeld?: (code: string) => void;
}) {
  const [qr, setQr] = useState(false);
  const [viewPhotos, setViewPhotos] = useState(false);
  const preview = useOptionalOwnerPage()?.preview ?? false;
  const [reporting, setReporting] = useState(false);
  const [sheet, setSheet] = useState(Boolean(focusComment) && !inline);
  const [focusKey, setFocusKey] = useState(0);
  const [burst, setBurst] = useState(0);
  const lastTap = useRef(0);
  const share = post.short_url || post.url;
  const canShare = typeof navigator !== "undefined" && "share" in navigator;
  const engagement = usePostEngagement({ post, handle, token, requireAccount });
  const control = engagement.control;
  const selected = reactions.find(({ kind }) => kind === control.reaction);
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
  const singleColumn = post.locked || post.photos.length === 0;
  const video = !post.locked && post.photos[0]?.video_url ? post.photos[0] : null;
  const commentsOn = open && rule !== null && rule !== "off";
  const { author } = post;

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
    <article className={`tlp-viewer-panel${singleColumn ? " tlp-viewer-panel--text" : ""}${post.locked ? " tlp-viewer-panel--locked" : ""}`} aria-label={`Post by @${handle}`}>
      {!singleColumn && (
        <div className="tlp-viewer-media" onDoubleClick={video ? undefined : onDoubleClick} onTouchEnd={video ? undefined : onTouchEnd}>
          {video ? (
            <InlineVideo key={video.id} video={video} handle={handle} code={post.code} token={token} />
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
          {author.avatar_url ? (
            <button
              type="button"
              className="tlp-viewer-avatar"
              aria-label={`View profile photos for @${author.handle}`}
              aria-haspopup="dialog"
              onClick={() => setViewPhotos(true)}
            >
              <img src={author.avatar_url} alt="" />
            </button>
          ) : (
            <span className="tlp-viewer-avatar">{initials(author.display_name)}</span>
          )}
          <RouterLink
            className="tlp-viewer-who"
            to={profilePath(author.handle) + (preview ? "?view=public" : "")}
            state={{ fromPost: true }}
          >
            <b>
              {author.display_name}{" "}
              <IdentityBadge
                verified={author.verified}
                officialOrganization={author.official_organization}
                size={14}
                className="inline align-[-2px]"
              />
            </b>
            <span>@{author.handle}</span>
          </RouterLink>
          {follow && !ownerView && (
            <span className="tlp-viewer-follow">
              <FollowButton variant="link" following={follow.following} onToggle={follow.toggle} />
            </span>
          )}
        </header>
        <div className="tlp-viewer-body">
          {post.locked ? (
            <PostUnlock post={post} requireAccount={requireAccount} onSignIn={onSignIn} />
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
              <>
                <button
                  type="button"
                  className="tlp-act tlp-act--like"
                  aria-pressed={Boolean(selected)}
                  aria-label={selected ? `Remove ${selected.label} reaction` : "Like"}
                  onClick={() => control.choose(selected?.kind ?? "heart")}
                >
                  {selected && selected.kind !== "heart" ? <span aria-hidden className="tlp-picked">{selected.emoji}</span>
                    : <Heart size={24} fill={selected ? "currentColor" : "none"} />}
                </button>
                {post.reaction_counts && <ReactionPicker control={control} />}
              </>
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
            <div className="tlp-engagement-summary">
              <ReactionSummary control={control} owner={ownerView} />
              {inline && commentsOn && commentsCount > 0 && (
                <button type="button" className="tlp-comments-open" onClick={openComments}>
                  {commentsCount.toLocaleString()} {commentsCount === 1 ? "comment" : "comments"}
                </button>
              )}
            </div>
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

      {viewPhotos && author.avatar_url && (
        <ProfilePhotoViewer
          name={author.display_name}
          handle={author.handle}
          avatar={author.avatar_url}
          token={token}
          owner={ownerView && !preview}
          preview={preview}
          onClose={() => setViewPhotos(false)}
        />
      )}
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
