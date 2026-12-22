// The owner's posts on their page: the grid visitors see, plus "+ New post",
// a menu on each tile (its numbers, Edit, Share, Pin, Archive, Delete), the
// drafts, scheduled and archived lists, and the way to the calendar (Phase 6).
// This replaces the separate "Your page" posts screen. Highlights to make and
// change sit above the page's tabs (OwnerHighlights.tsx).
import { deletePost, listPosts, lookupPosts, PostApiError, updatePost } from "@/apis/posts";
import { Btn, Drawer, Modal, Skeleton } from "@/components/copilot/ui";
import PostsSection, { type PostsOwnerTools } from "@/components/posts/PostsSection";
import ShareSheet from "@/components/posts/ShareSheet";
import StudioPostCard from "@/components/posts/StudioPostCard";
import { postEditPath, POST_NEW_ROUTE, POSTS_CALENDAR_ROUTE } from "@/routes";
import type { GridPage, PostStatus, PostTile, StudioPost } from "@/types/posts";
import { count, money } from "@/utils/money";
import { Menu, MenuButton, MenuItem, MenuItems } from "@headlessui/react";
import { Archive, CalendarDays, Ellipsis, Eye, Heart, MousePointerClick, Pencil, Pin, Plus, Share2, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useOwnerPage } from "./ownerContext";

type ListStatus = "draft" | "scheduled" | "archived";
const LISTS: { status: ListStatus; label: string }[] = [
  { status: "draft", label: "Drafts" },
  { status: "scheduled", label: "Scheduled" },
  { status: "archived", label: "Archived" },
];
type Change = Parameters<typeof updatePost>[2];

export default function OwnerPosts({ handle, first }: { handle: string; first: GridPage }) {
  const { token, save, refreshPublic, payload } = useOwnerPage();
  const [params, setParams] = useSearchParams();
  const wanted = params.get("status");
  const listStatus = LISTS.some((list) => list.status === wanted) ? (wanted as ListStatus) : null;

  const [counts, setCounts] = useState<Record<PostStatus, number> | null>(null);
  const [currency, setCurrency] = useState("USD");
  const [sharing, setSharing] = useState<StudioPost | null>(null);
  const [deleting, setDeleting] = useState<StudioPost | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  // Bumped after every change, so open lists read again.
  const [version, setVersion] = useState(0);

  const loadCounts = useCallback(
    () =>
      lookupPosts(token, [])
        .then((data) => {
          setCounts(data.counts);
          setCurrency(data.currency);
        })
        .catch(() => {}),
    [token],
  );
  useEffect(() => {
    void loadCounts();
  }, [loadCounts]);

  // Highlights too: archiving or deleting a post can empty one.
  const refreshAll = useCallback(async () => {
    setVersion((v) => v + 1);
    await Promise.all([refreshPublic(["grid", "posts_count", "highlights", "exclusives_count"]).catch(() => {}), loadCounts()]);
  }, [refreshPublic, loadCounts]);

  const act = async (post: StudioPost, change: Change, what: string) => {
    setBusy(post.id);
    try {
      await save(what, () => updatePost(token, post.id, change));
      await refreshAll();
    } catch {
      // Shown in the owner bar.
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    if (!deleting) return;
    const post = deleting;
    setBusy(post.id);
    try {
      await save("post", () => deletePost(token, post.id));
      setDeleting(null);
      await refreshAll();
    } catch {
      // Shown in the owner bar.
    } finally {
      setBusy(null);
    }
  };

  const setList = (status: ListStatus | null) => {
    const next = new URLSearchParams(params);
    if (status) next.set("status", status);
    else next.delete("status");
    setParams(next, { replace: true });
  };

  const owner: PostsOwnerTools = {
    toolbar: <PostsToolbar counts={counts} onOpen={setList} />,
    newTile: (
      <Link to={POST_NEW_ROUTE} className="tlp-tile tlp-tile--new" data-owner>
        <Plus size={26} aria-hidden="true" />
        <span>New post</span>
      </Link>
    ),
    tileActions: (tile) => (
      <TileMenu
        key={`${tile.code}:${version}`}
        tile={tile}
        currency={currency}
        busy={busy}
        onAct={act}
        onShare={setSharing}
        onDelete={setDeleting}
      />
    ),
  };

  return (
    <>
      <PostsSection handle={handle} first={first} token={token} owner={owner} />

      <PostListSheet
        status={listStatus}
        counts={counts}
        version={version}
        handle={handle}
        currency={currency}
        busy={busy}
        onChangeStatus={setList}
        onAct={act}
        onShare={setSharing}
        onDelete={setDeleting}
      />

      <Modal open={Boolean(sharing)} onClose={() => setSharing(null)} title="Share this post" layer="z-[96]">
        {sharing && <ShareSheet post={sharing} handle={handle} name={payload.display_name?.trim() || handle} />}
      </Modal>

      <Modal
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Delete this post?"
        layer="z-[96]"
        footer={
          <>
            <Btn variant="ghost" onClick={() => setDeleting(null)}>
              Keep it
            </Btn>
            <Btn variant="danger" onClick={remove} loading={busy === deleting?.id}>
              Delete
            </Btn>
          </>
        }
      >
        <p className="text-[14px] text-ink-2 dark:text-zinc-300">
          Its photos are deleted too. Its short link stays, so old shares land on your page instead of nowhere. To just take it off
          your page, archive it instead.
        </p>
      </Modal>
    </>
  );
}

/** The calendar (Phase 6), then Drafts · Scheduled · Archived when there are any. */
function PostsToolbar({ counts, onOpen }: { counts: Record<PostStatus, number> | null; onOpen: (status: ListStatus) => void }) {
  const lists = LISTS.filter((list) => (counts?.[list.status] ?? 0) > 0);
  return (
    <div className="tlp-posts-toolbar" data-owner>
      <Link to={POSTS_CALENDAR_ROUTE} className="tlp-chip">
        <CalendarDays size={14} aria-hidden="true" /> Calendar
      </Link>
      {lists.map((list) => (
        <button key={list.status} type="button" className="tlp-chip" onClick={() => onOpen(list.status)}>
          {list.label} <b>{counts?.[list.status]}</b>
        </button>
      ))}
    </div>
  );
}

/** The menu on a tile: what the post brought, and what to do with it. Its
 * numbers load when it opens, so they're always current. */
function TileMenu({
  tile,
  currency,
  busy,
  onAct,
  onShare,
  onDelete,
}: {
  tile: PostTile;
  currency: string;
  busy: number | null;
  onAct: (post: StudioPost, change: Change, what: string) => Promise<void>;
  onShare: (post: StudioPost) => void;
  onDelete: (post: StudioPost) => void;
}) {
  const { token } = useOwnerPage();
  const [post, setPost] = useState<StudioPost | null>(null);
  const [failed, setFailed] = useState(false);

  const load = () => {
    setFailed(false);
    lookupPosts(token, [tile.code])
      .then((data) => setPost(data.posts[0] ?? null))
      .catch(() => setFailed(true));
  };

  return (
    <Menu as="div" className="tlp-tile-owner" data-owner>
      <MenuButton className="tlp-tile-menu-btn" aria-label="This post: numbers and options" onClick={load}>
        <Ellipsis size={18} aria-hidden="true" />
      </MenuButton>
      <MenuItems anchor="bottom end" className="tlp tly-ui tlp-menu font-sans">
        <div className="tlp-menu-stats">
          {post ? (
            <>
              <span title="Views">
                <Eye size={13} aria-hidden="true" /> {count(post.stats.views)}
              </span>
              <span title="Link clicks">
                <MousePointerClick size={13} aria-hidden="true" /> {count(post.stats.clicks)}
              </span>
              <span title="Supporters">
                <Heart size={13} aria-hidden="true" /> {count(post.stats.supporters)}
              </span>
              {post.stats.revenue_cents > 0 && <b>{money(post.stats.revenue_cents, currency)}</b>}
            </>
          ) : failed ? (
            "Couldn't load this post's numbers."
          ) : (
            "Loading…"
          )}
        </div>
        {post && (
          <>
            <MenuItem>
              <Link to={postEditPath(post.id)} className="tlp-menu-item">
                <Pencil size={15} aria-hidden="true" /> Edit
              </Link>
            </MenuItem>
            <MenuItem>
              <button type="button" className="tlp-menu-item" onClick={() => onShare(post)}>
                <Share2 size={15} aria-hidden="true" /> Share
              </button>
            </MenuItem>
            <MenuItem disabled={busy === post.id}>
              <button type="button" className="tlp-menu-item" onClick={() => void onAct(post, { pinned: !post.pinned }, post.pinned ? "unpin" : "pin")}>
                <Pin size={15} aria-hidden="true" /> {post.pinned ? "Unpin" : "Pin to the top"}
              </button>
            </MenuItem>
            <MenuItem disabled={busy === post.id}>
              <button type="button" className="tlp-menu-item" onClick={() => void onAct(post, { status: "archived" }, "archive")}>
                <Archive size={15} aria-hidden="true" /> Archive
              </button>
            </MenuItem>
            <MenuItem>
              <button type="button" className="tlp-menu-item tlp-menu-item--danger" onClick={() => onDelete(post)}>
                <Trash2 size={15} aria-hidden="true" /> Delete
              </button>
            </MenuItem>
          </>
        )}
      </MenuItems>
    </Menu>
  );
}

/** The posts that aren't on the page: drafts, scheduled and archived. */
function PostListSheet({
  status,
  counts,
  version,
  handle,
  currency,
  busy,
  onChangeStatus,
  onAct,
  onShare,
  onDelete,
}: {
  status: ListStatus | null;
  counts: Record<PostStatus, number> | null;
  version: number;
  handle: string;
  currency: string;
  busy: number | null;
  onChangeStatus: (status: ListStatus | null) => void;
  onAct: (post: StudioPost, change: Change, what: string) => Promise<void>;
  onShare: (post: StudioPost) => void;
  onDelete: (post: StudioPost) => void;
}) {
  const { token } = useOwnerPage();
  const [posts, setPosts] = useState<StudioPost[] | null>(null);
  const [nextPage, setNextPage] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!status) return;
    let current = true;
    setPosts(null);
    setError(null);
    listPosts(token, status, 1)
      .then((data) => {
        if (!current) return;
        setPosts(data.posts);
        setNextPage(data.next_page);
      })
      .catch((err) => current && setError(err instanceof PostApiError ? err.message : "Your posts couldn't be loaded."));
    return () => {
      current = false;
    };
  }, [status, token, version]);

  const more = async () => {
    if (!status || !nextPage) return;
    try {
      const data = await listPosts(token, status, nextPage);
      setPosts((list) => [...(list ?? []), ...data.posts]);
      setNextPage(data.next_page);
    } catch {
      setError("Couldn't load more. Try again.");
    }
  };

  return (
    <Drawer
      open={status !== null}
      onClose={() => onChangeStatus(null)}
      title="Posts not on your page"
      subtitle="Drafts, posts waiting to go out, and archived posts."
      width="max-w-2xl"
    >
      <div className="mb-4 flex flex-wrap gap-1.5" role="tablist" aria-label="Which posts">
        {LISTS.map((list) => (
          <button
            key={list.status}
            type="button"
            role="tab"
            aria-selected={status === list.status}
            onClick={() => onChangeStatus(list.status)}
            className={
              status === list.status
                ? "rounded-full bg-ink px-3.5 py-1.5 text-[13px] font-medium text-white dark:bg-zinc-100 dark:text-zinc-900"
                : "rounded-full bg-black/[0.04] px-3.5 py-1.5 text-[13px] font-medium text-ink-2 hover:bg-black/[0.08] dark:bg-white/5 dark:text-zinc-300"
            }
          >
            {list.label} {counts ? <span className="opacity-60">{counts[list.status] ?? 0}</span> : null}
          </button>
        ))}
      </div>
      {error && <p className="mb-3 text-[13px] text-coral-d">{error}</p>}
      {posts === null ? (
        <div className="grid grid-cols-2 gap-3">
          <Skeleton className="aspect-[4/5] rounded-bento" />
          <Skeleton className="aspect-[4/5] rounded-bento" />
        </div>
      ) : posts.length === 0 ? (
        <p className="py-10 text-center text-[13.5px] text-ink-3">Nothing here.</p>
      ) : (
        <>
          <ul className="grid grid-cols-2 gap-3">
            {posts.map((post) => (
              <StudioPostCard
                key={post.id}
                post={post}
                handle={handle}
                currency={currency}
                busy={busy === post.id}
                onArchive={post.status === "archived" ? () => void onAct(post, { status: "published" }, "post") : undefined}
                onShare={() => onShare(post)}
                onDelete={() => onDelete(post)}
              />
            ))}
          </ul>
          {nextPage && (
            <div className="mt-4 text-center">
              <Btn variant="ghost" size="sm" onClick={more}>
                Show more
              </Btn>
            </div>
          )}
        </>
      )}
    </Drawer>
  );
}
