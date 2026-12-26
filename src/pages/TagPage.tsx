/**
 * TagPage: thin.ly/tags/<name>, every post with that #tag, newest first, from
 * every creator whose page is open (CREATOR_PAGES.md, Phase 6).
 *
 * A post opens over the grid, at /tags/<name>/@handle/p/<code>, and ←/→ (on a
 * phone, scrolling on) step through the tag's posts, whoever made them,
 * loading more as the end nears. Closing it comes back to the same place in
 * the grid. A post that isn't among the tag's loaded posts (a link to one
 * further down) steps through its own creator's posts instead. Support on a
 * post goes to whoever made it.
 */
import { fetchTagPage } from "@/apis/discovery";
import { PostApiError } from "@/apis/posts";
import DiscoveryShell from "@/components/discovery/DiscoveryShell";
import { tagPath, tagPostPath, tagSequence } from "@/components/discovery/searchQuery";
import { useSignInGate } from "@/components/fans/useSignInGate";
import PostViewer from "@/components/posts/PostViewer";
import { Tile } from "@/components/posts/PostsSection";
import { formatCount } from "@/components/profile/format";
import ToastHost from "@/components/social/ToastHost";
import { useFollows } from "@/components/social/useFollows";
import { useSessionKey } from "@/hooks/useSessionKey";
import { SEARCH_ROUTE } from "@/routes";
import type { SearchTag, TaggedPost } from "@/types/discovery";
import { Hash } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useCookies } from "react-cookie";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";

type Loaded = { tag: SearchTag; posts: TaggedPost[]; cursor: string | null };
type State = { status: "loading" } | { status: "not_a_tag" } | { status: "error" } | ({ status: "ready" } & Loaded);

// What was on screen when they left (for a creator's page, say), so Back
// finds the grid as it was: for this visit only, and only for a few minutes
// so a tag never looks stale.
const KEEP_MS = 5 * 60 * 1000;
type Kept = Loaded & { token?: string; scroll: number; at: number };
const kept = new Map<string, Kept>();

function keptFor(name: string, token?: string): Kept | null {
  const entry = kept.get(name);
  return entry && entry.token === token && Date.now() - entry.at < KEEP_MS ? entry : null;
}

// The open post this close to the end of what's loaded: load the next page.
const AHEAD = 4;
const NONE: TaggedPost[] = [];

export default function TagPage() {
  const { name = "" } = useParams();
  const tag = name.replace(/^#/, "").toLocaleLowerCase();
  // A different tag starts afresh; opening one of its posts keeps the grid.
  return <TagPosts key={tag} name={tag} />;
}

function TagPosts({ name }: { name: string }) {
  const { handle: handleParam, code } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [cookies] = useCookies(["token"]);
  const token: string | undefined = cookies.token;
  const session = useSessionKey(token);
  const gate = useSignInGate(token);
  const followFor = useFollows(token, gate.requireAccount);

  const restored = useRef(keptFor(name, token));
  const [state, setState] = useState<State>(() => {
    const from = restored.current;
    return from ? { status: "ready", tag: from.tag, posts: from.posts, cursor: from.cursor } : { status: "loading" };
  });
  const [attempt, setAttempt] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreFailed, setMoreFailed] = useState(false);
  const sentinel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Back to the grid, as the same person: it's already here.
    if (restored.current && restored.current.token === token) return;
    let active = true;
    fetchTagPage(name, null, token)
      .then((page) => active && setState({ status: "ready", tag: page.tag, posts: page.posts, cursor: page.next_cursor }))
      .catch((err: unknown) => {
        if (active) setState({ status: err instanceof PostApiError && err.status === 404 ? "not_a_tag" : "error" });
      });
    return () => {
      active = false;
    };
  }, [name, token, attempt]);

  // Back to the grid: where they were.
  useLayoutEffect(() => {
    if (restored.current) window.scrollTo(0, restored.current.scroll);
  }, []);

  // Leaving: keep the grid and the scroll for Back (the last scroll before
  // leaving, since the next page may already have moved it).
  const latest = useRef<{ loaded: Loaded | null; token?: string }>({ loaded: null });
  latest.current = { loaded: state.status === "ready" ? { tag: state.tag, posts: state.posts, cursor: state.cursor } : null, token };
  useEffect(() => {
    let scroll = window.scrollY;
    const onScroll = () => {
      scroll = window.scrollY;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      const { loaded, token: who } = latest.current;
      if (loaded) kept.set(name, { ...loaded, token: who, scroll, at: Date.now() });
    };
  }, [name]);

  // The next page of posts: from the grid's end, or from the open post nearing it.
  const more = useRef({ cursor: null as string | null, busy: false, failed: false, token });
  more.current.cursor = state.status === "ready" ? state.cursor : null;
  more.current.failed = moreFailed;
  more.current.token = token;
  const loadMore = useCallback(() => {
    const now = more.current;
    if (!now.cursor || now.busy || now.failed) return;
    now.busy = true;
    setLoadingMore(true);
    fetchTagPage(name, now.cursor, now.token)
      .then((page) =>
        setState((current) =>
          current.status === "ready"
            ? {
                ...current,
                posts: [...current.posts, ...page.posts.filter((row) => !current.posts.some((p) => p.tile.code === row.tile.code))],
                cursor: page.next_cursor,
              }
            : current,
        ),
      )
      .catch(() => setMoreFailed(true))
      .finally(() => {
        more.current.busy = false;
        setLoadingMore(false);
      });
  }, [name]);

  const cursor = state.status === "ready" ? state.cursor : null;
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !cursor || loadingMore || moreFailed) return;
    const observer = new IntersectionObserver((entries) => entries.some((entry) => entry.isIntersecting) && loadMore(), {
      rootMargin: "800px 0px",
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [cursor, loadingMore, moreFailed, loadMore]);

  // The tag's posts in order, and whose each one is, for the open post.
  const posts = state.status === "ready" ? state.posts : NONE;
  const codes = useMemo(() => posts.map((row) => row.tile.code), [posts]);
  const authors = useMemo(() => new Map(posts.map((row) => [row.tile.code, row.handle])), [posts]);
  const authorOf = useCallback((of: string) => authors.get(of), [authors]);
  const onShow = useCallback(
    (seen: string) => {
      const at = codes.indexOf(seen);
      if (at >= 0 && at >= codes.length - AHEAD) loadMore();
    },
    [codes, loadMore],
  );

  const openHandle = handleParam?.replace(/^@/, "");
  // Opened from the grid: closing steps back to it. Opened from a link: the grid.
  const fromGrid = Boolean((location.state as { fromPage?: boolean } | null)?.fromPage);
  const openPost = (next: string) =>
    navigate(tagPostPath(name, authors.get(next) ?? openHandle ?? "", next), { replace: true, state: location.state });
  const closePost = () => {
    if (fromGrid) return navigate(-1);
    navigate(tagPath(name), { replace: true });
  };

  const count = state.status === "ready" ? state.tag.posts_count : null;

  return (
    <DiscoveryShell title={`#${name}`} gate={gate}>
      <div className="tlp-tagpage">
        <header className="tlp-tag-head">
          <span className="tlp-tag-mark" aria-hidden>
            <Hash />
          </span>
          <div className="tlp-tag-who">
            <h1 className="tlp-tag-title">#{name}</h1>
            <p className="tlp-tag-count">
              {count === null ? " " : count === 1 ? <><b>1</b> post</> : <><b>{formatCount(count)}</b> posts</>}
            </p>
          </div>
        </header>

        {state.status === "loading" && (
          <div className="tlp-grid" aria-busy="true">
            {Array.from({ length: 9 }).map((_, i) => (
              <div key={i} className="tlp-tile tlp-skel" aria-hidden />
            ))}
          </div>
        )}

        {state.status === "not_a_tag" && (
          <div className="tlp-grid-empty">
            “{name}” isn’t a tag. A tag starts with a letter, then letters, numbers or _.{" "}
            <Link to={SEARCH_ROUTE} className="tlp-inline-link">
              Search instead
            </Link>
          </div>
        )}

        {state.status === "error" && (
          <div className="tlp-grid-empty">
            Couldn’t load these posts.{" "}
            <button type="button" className="tlp-inline-link" onClick={() => setAttempt((n) => n + 1)}>
              Try again
            </button>
          </div>
        )}

        {state.status === "ready" &&
          (state.posts.length === 0 ? (
            <div className="tlp-grid-empty">
              No posts with #{name} yet.{" "}
              <Link to={SEARCH_ROUTE} className="tlp-inline-link">
                Search for something else
              </Link>
            </div>
          ) : (
            <div className="tlp-grid">
              {state.posts.map((row, index) => (
                <Tile
                  key={row.tile.code}
                  handle={row.handle}
                  tile={row.tile}
                  eager={index < 6}
                  by={row.display_name?.trim() || `@${row.handle}`}
                  to={tagPostPath(name, row.handle, row.tile.code)}
                />
              ))}
              {loadingMore && Array.from({ length: 3 }).map((_, i) => <div key={`s${i}`} className="tlp-tile tlp-skel" aria-hidden />)}
            </div>
          ))}

        <div ref={sentinel} className="tlp-grid-more">
          {moreFailed && (
            <button type="button" className="tlp-chip" onClick={() => setMoreFailed(false)}>
              Couldn't load more. Try again
            </button>
          )}
        </div>
      </div>

      {/* Outside .tlp-tagpage: its container query would hold a fixed overlay. */}
      {code && openHandle && (
        <PostViewer
          key={`${name}:${session}`}
          handle={openHandle}
          code={code}
          // Until the tag's posts are here, no arrows rather than the wrong ones.
          sequence={state.status === "loading" ? [code] : tagSequence(codes, code)}
          authorOf={authorOf}
          followFor={followFor}
          onShow={onShow}
          token={token}
          supportAuthors
          onNavigate={openPost}
          onClose={closePost}
          onSignIn={gate.signIn}
          requireAccount={gate.requireAccount}
        />
      )}
      <ToastHost />
    </DiscoveryShell>
  );
}
