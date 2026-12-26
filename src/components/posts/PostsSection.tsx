// The Posts tab of a creator's page (CREATOR_PAGES.md §1): a responsive
// gallery, pinned posts first, more as you scroll. The first page
// arrives with the profile; the rest a page at a time.
//
// The highlights row (HighlightsRow, below) sits above the page's tabs, in
// the place of the calm divider (owner, 2026-11-28), so it shows whichever
// tab is open.
import { fetchGridPage, fetchHighlight, mediaUrl } from "@/apis/posts";
import { formatCount } from "@/components/profile/format";
import { useOptionalOwnerPage } from "@/components/profile/owner/ownerContext";
import { ReactionPicker } from "@/components/social/ReactionPicker";
import { PageReactions } from "@/components/social/useReactions";
import { postPath } from "@/routes";
import { fullDate } from "@/utils/timeAgo";
import type { GridPage, Highlight, PostTile } from "@/types/posts";
import { Crown, FileText, Grid3X3, Heart, Images, List, Lock, MessageCircle, Pin, Play } from "lucide-react";
import { type ReactNode, useContext, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import "./posts.css";
import "@/components/social/social.css";

/**
 * One post in a grid: on its creator's page, or among several creators' posts
 * on a #tag's page, where `by` says whose it is (on hover) and `to` opens it
 * over that page. Closing the post comes back to the grid it was opened from.
 */
export function Tile({
  handle,
  tile,
  eager,
  by,
  to,
  quickReact = false,
}: {
  handle: string;
  tile: PostTile;
  eager: boolean;
  by?: string;
  to?: string;
  quickReact?: boolean;
}) {
  const publicView = useOptionalOwnerPage()?.preview;
  const cover = tile.cover;
  const seconds = Math.ceil((tile.video_duration_ms ?? 0) / 1000);
  // A locked members-only tile shows its public blur, never the photo.
  const src = tile.locked ? cover?.placeholder : cover?.src ?? cover?.placeholder;
  const counts = !tile.locked && ((tile.likes_count ?? 0) > 0 || (tile.comments_count ?? 0) > 0);
  const preview = !tile.locked && !cover ? tile.text_preview : null;
  const label = tile.locked ? ["Members-only post", tile.public_preview].filter(Boolean).join(": ") : (cover?.alt || preview || "Post");
  return (
    <Link
      className={`tlp-tile${tile.locked ? " tlp-tile--locked" : ""}`}
      to={to ?? postPath(handle, tile.code) + (publicView ? "?view=public" : "")}
      state={{ fromPage: true }}
      style={{ background: cover?.color ?? undefined }}
      aria-label={by ? `${label.replace(/[.\s]+$/, "")}, by ${by}` : label}
    >
      {cover && src && (
        <img
          src={mediaUrl(src)}
          alt={tile.locked ? "" : cover.alt}
          width={cover.width}
          height={cover.height}
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          style={{ backgroundImage: !tile.locked && cover.placeholder && cover.src ? `url("${cover.placeholder}")` : undefined, backgroundSize: "cover" }}
        />
      )}
      {seconds > 0 && (
        <span className="tlp-video-duration">
          <Play size={12} fill="currentColor" aria-hidden="true" />
          {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
        </span>
      )}
      {preview && (
        <span className="tlp-tile-text" aria-hidden>
          <span dir="auto">{preview}</span>
        </span>
      )}
      {preview && tile.published_at && (
        <time className="tlp-tile-date" dateTime={tile.published_at} title={fullDate(tile.published_at)}>
          <span>{new Date(tile.published_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>
        </time>
      )}
      {tile.locked && (
        <span className="tlp-tile-lock" aria-hidden>
          <Lock size={22} />
          <span>Members only</span>
          {tile.public_preview && <span className="tlp-tile-teaser" dir="auto">{tile.public_preview}</span>}
        </span>
      )}
      {(tile.pinned || tile.photos_count > 1 || (tile.members_only && !tile.locked)) && (
        <span className="tlp-tile-badges" aria-hidden>
          {tile.pinned && <Pin fill="currentColor" />}
          {tile.members_only && !tile.locked && <Crown />}
          {tile.photos_count > 1 && <Images />}
        </span>
      )}
      {/* Photo counts appear on hover; text posts keep theirs in the footer. */}
      {!quickReact && (counts || by) && (
        <span className="tlp-tile-counts" aria-hidden>
          {counts && (
            <>
              <span>
                <Heart size={18} fill="currentColor" strokeWidth={0} /> {formatCount(tile.likes_count ?? 0)}
              </span>
              <span>
                <MessageCircle size={18} fill="currentColor" strokeWidth={0} /> {formatCount(tile.comments_count ?? 0)}
              </span>
            </>
          )}
          {by && <span className="tlp-tile-by">{by}</span>}
        </span>
      )}
    </Link>
  );
}

/** The page owner's tools in their grid (owner/OwnerPosts.tsx). */
export type PostsOwnerTools = {
  /** Place the layout switch alongside the owner's creation and planning tools. */
  toolbar?: (switcher: ReactNode) => ReactNode;
  /** Beside each tile (never inside its link): its menu. */
  tileActions?: (tile: PostTile) => ReactNode;
};

/** The page owner's tools in the highlights row (owner/OwnerHighlights.tsx). */
export type HighlightOwnerTools = {
  /** First in the row: "+ New". */
  addHighlight?: ReactNode;
  highlightActions?: (highlight: Highlight) => ReactNode;
};

/**
 * Highlights: sets of posts the creator keeps, each opened as one sequence.
 * Nothing at all when there are none and no "+ New" to show.
 */
export function HighlightsRow({
  handle,
  highlights,
  token,
  onOpenHighlight,
  owner,
}: {
  handle: string;
  highlights: Highlight[];
  /** The visitor's session: members see their members-only posts open. */
  token?: string;
  onOpenHighlight: (codes: string[], title: string) => void;
  owner?: HighlightOwnerTools;
}) {
  if (highlights.length === 0 && !owner?.addHighlight) return null;

  const openHighlight = async (highlight: Highlight) => {
    try {
      const data = await fetchHighlight(handle, highlight.id, token);
      onOpenHighlight(
        data.posts.map((post) => post.code),
        data.title,
      );
    } catch {
      // A highlight that just emptied simply doesn't open.
    }
  };

  const highlightButton = (highlight: Highlight) => (
    <button type="button" className="tlp-highlight" onClick={() => openHighlight(highlight)}>
      <span className="tlp-highlight-ring">
        <span style={{ background: highlight.cover?.color ?? undefined }}>
          {highlight.cover && (highlight.cover.src || highlight.cover.placeholder) ? (
            <img src={highlight.cover.src ?? highlight.cover.placeholder ?? undefined} alt="" loading="lazy" decoding="async" />
          ) : (
            <FileText className="m-auto h-full" size={22} aria-hidden />
          )}
        </span>
      </span>
      <span className="tlp-highlight-title">{highlight.title}</span>
    </button>
  );

  return (
    <div className="tlp-highlights" role="list" aria-label="Highlights">
      {owner?.addHighlight}
      {highlights.map((highlight) => (
        <div key={highlight.id} role="listitem" className="tlp-highlight-cell">
          {highlightButton(highlight)}
          {owner?.highlightActions?.(highlight)}
        </div>
      ))}
    </div>
  );
}

export default function PostsSection({
  handle,
  first,
  token,
  owner,
  exclusives = false,
}: {
  handle: string;
  first: GridPage;
  exclusives?: boolean;
  /** The visitor's session: members see their members-only posts open. */
  token?: string;
  owner?: PostsOwnerTools;
}) {
  const forPost = useContext(PageReactions);
  const [tiles, setTiles] = useState<PostTile[]>(() => [...first.pinned, ...first.posts]);
  const [cursor, setCursor] = useState<string | null>(first.next_cursor);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [reading, setReading] = useState(false);
  const sentinel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setTiles([...first.pinned, ...first.posts]);
    setCursor(first.next_cursor);
    setFailed(false);
    setLoading(false);
  }, [first]);

  useEffect(() => {
    const el = sentinel.current;
    if (!el || !cursor || failed) return;
    let active = true;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!active || !entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        setLoading(true);
        fetchGridPage(handle, cursor, token, exclusives)
          .then((page) => {
            if (!active) return;
            setTiles((list) => [...list, ...page.posts.filter((tile) => !list.some((t) => t.code === tile.code))]);
            setCursor(page.next_cursor);
            setLoading(false);
          })
          .catch(() => {
            if (!active) return;
            setFailed(true);
            setLoading(false);
          });
      },
      { rootMargin: "800px 0px" },
    );
    observer.observe(el);
    // Publishing resets the first page. Ignore an older request still in flight.
    return () => {
      active = false;
      observer.disconnect();
    };
  }, [cursor, failed, handle, token, exclusives, first]);

  // Older text posts unlock reading without reflowing the grid above them.
  const textGrid = [...first.pinned, ...first.posts].some((tile) => !tile.cover);
  const canRead = tiles.some((tile) => !tile.cover);
  const switcher = canRead && (
    <div className="tlp-post-layout" role="group" aria-label="Post layout">
      <button type="button" aria-label="Grid view" title="Grid view" aria-pressed={!reading} onClick={() => setReading(false)}>
        <Grid3X3 size={18} aria-hidden />
      </button>
      <button type="button" aria-label="Reading view" title="Reading view" aria-pressed={reading} onClick={() => setReading(true)}>
        <List size={20} aria-hidden />
      </button>
    </div>
  );

  return (
    <section id={exclusives ? undefined : "posts"} aria-label={exclusives ? "Exclusive posts" : "Posts"} className="tlp-posts">
      {owner?.toolbar ? owner.toolbar(switcher) : switcher}

      {tiles.length === 0 ? (
        <div className="tlp-grid-empty">No posts yet.</div>
      ) : (
        <div className={canRead && reading ? "tlp-reading" : textGrid ? "tlp-grid tlp-grid--text" : "tlp-grid"}>
          {tiles.map((tile, index) => {
            const control = !tile.locked && tile.reaction_counts && forPost?.(handle, tile.code, {
              reaction: tile.viewer_reaction ?? null,
              reaction_counts: tile.reaction_counts,
              likes_count: tile.likes_count ?? 0,
            });
            return (
              <div key={tile.code} className="tlp-tile-cell">
                <Tile handle={handle} tile={tile} eager={index < 6} quickReact={!!control} />
                {owner?.tileActions?.(tile)}
                {control && (
                  <div className="tlp-tile-feedback">
                    <ReactionPicker control={control} tile />
                    {!!tile.comments_count && (
                      <span className="tlp-tile-comments">
                        <MessageCircle size={15} aria-hidden />
                        {formatCount(tile.comments_count)}<span className="sr-only"> comments</span>
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })}
          {loading && Array.from({ length: 3 }).map((_, i) => <div key={`s${i}`} className="tlp-tile tlp-skel" aria-hidden />)}
        </div>
      )}
      <div ref={sentinel} className="tlp-grid-more">
        {failed && (
          <button type="button" className="tlp-chip" onClick={() => setFailed(false)}>
            Couldn't load more. Try again
          </button>
        )}
      </div>
    </section>
  );
}
