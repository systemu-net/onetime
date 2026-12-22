// The Posts tab of a creator's page (CREATOR_PAGES.md §1): a three-column
// grid of 4:5 tiles, pinned posts first, more as you scroll. The first page
// arrives with the profile; the rest a page at a time.
//
// The highlights row (HighlightsRow, below) sits above the page's tabs, in
// the place of the calm divider (owner, 2026-11-28), so it shows whichever
// tab is open.
import { fetchGridPage, fetchHighlight } from "@/apis/posts";
import { formatCount } from "@/components/profile/format";
import type { GridPage, Highlight, PostTile } from "@/types/posts";
import { Crown, FileText, Heart, Images, Lock, MessageCircle, Pin } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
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
}: {
  handle: string;
  tile: PostTile;
  eager: boolean;
  by?: string;
  to?: string;
}) {
  const cover = tile.cover;
  // A locked members-only tile shows its public blur, never the photo.
  const src = cover?.src ?? cover?.placeholder ?? null;
  const counts = !tile.locked && ((tile.likes_count ?? 0) > 0 || (tile.comments_count ?? 0) > 0);
  const preview = !tile.locked && !cover ? tile.text_preview : null;
  const label = tile.locked ? "Members-only post" : (cover?.alt ?? preview ?? "Post");
  return (
    <Link
      className={`tlp-tile${tile.locked ? " tlp-tile--locked" : ""}`}
      to={to ?? `/@${handle}/p/${tile.code}`}
      state={{ fromPage: true }}
      style={{ background: cover?.color ?? undefined }}
      aria-label={by ? `${label.replace(/[.\s]+$/, "")}, by ${by}` : label}
    >
      {cover && src && (
        <img
          src={src}
          alt={tile.locked ? "" : cover.alt}
          width={cover.width}
          height={cover.height}
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          style={{ backgroundImage: cover.placeholder && cover.src ? `url("${cover.placeholder}")` : undefined, backgroundSize: "cover" }}
        />
      )}
      {preview && (
        <span className="tlp-tile-text" aria-hidden>
          <span dir="auto">{preview}</span>
        </span>
      )}
      {tile.locked && (
        <span className="tlp-tile-lock" aria-hidden>
          <Lock size={22} />
        </span>
      )}
      {(tile.pinned || tile.photos_count > 1 || (tile.members_only && !tile.locked)) && (
        <span className="tlp-tile-badges" aria-hidden>
          {tile.pinned && <Pin fill="currentColor" />}
          {tile.members_only && !tile.locked && <Crown />}
          {tile.photos_count > 1 && <Images />}
        </span>
      )}
      {/* Phase 4: likes and comments, on hover (and whose it is, on a tag's page). */}
      {(counts || by) && (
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
  /** Above the grid: the calendar, then drafts, scheduled, archived. */
  toolbar?: ReactNode;
  /** First in the grid: "+ New post". */
  newTile?: ReactNode;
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
    <button key={highlight.id} type="button" className="tlp-highlight" role="listitem" onClick={() => openHighlight(highlight)}>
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
      {highlights.map((highlight) =>
        owner?.highlightActions ? (
          <div key={highlight.id} className="tlp-highlight-cell">
            {highlightButton(highlight)}
            {owner.highlightActions(highlight)}
          </div>
        ) : (
          highlightButton(highlight)
        ),
      )}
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
  const [tiles, setTiles] = useState<PostTile[]>(() => [...first.pinned, ...first.posts]);
  const [cursor, setCursor] = useState<string | null>(first.next_cursor);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const sentinel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setTiles([...first.pinned, ...first.posts]);
    setCursor(first.next_cursor);
  }, [first]);

  useEffect(() => {
    const el = sentinel.current;
    if (!el || !cursor || loading || failed) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        setLoading(true);
        fetchGridPage(handle, cursor, token, exclusives)
          .then((page) => {
            setTiles((list) => [...list, ...page.posts.filter((tile) => !list.some((t) => t.code === tile.code))]);
            setCursor(page.next_cursor);
          })
          .catch(() => setFailed(true))
          .finally(() => setLoading(false));
      },
      { rootMargin: "800px 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [cursor, loading, failed, handle, token, exclusives]);

  return (
    <section aria-label="Posts">
      {owner?.toolbar}

      {tiles.length === 0 && !owner?.newTile ? (
        <div className="tlp-grid-empty">No posts yet.</div>
      ) : (
        <div className="tlp-grid">
          {owner?.newTile}
          {tiles.map((tile, index) =>
            owner?.tileActions ? (
              <div key={tile.code} className="tlp-tile-cell">
                <Tile handle={handle} tile={tile} eager={index < 6} />
                {owner.tileActions(tile)}
              </div>
            ) : (
              <Tile key={tile.code} handle={handle} tile={tile} eager={index < 6} />
            ),
          )}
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
