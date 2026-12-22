// A person's own corner (CREATOR_PAGES.md §3): the following feed, what they
// saved, and the creators they follow and support (phase 1 had only the last).
// Fans land here; creators reach it from "Following & saved".
//
//   Following  new posts from creators they follow or are a member of, newest
//              first, to like, save, comment on and support right here
//   Saved      the posts they bookmarked
//   Creators   who they follow and support, the people they blocked, the
//              comment emails switch, and (fans) a page of their own
import { ArrowRight, Bookmark, Heart, Lock, Rss, ShoppingBag, Sparkles, Users } from "lucide-react";
import Orders from "@/components/shop/Orders";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  becomeCreator,
  FanApiError,
  fetchFanHome,
  listBlocks,
  unblock,
  type BlockRow,
  type FanUser,
  type SupportedCreator,
} from "@/apis/fans";
import { fetchCommentEmails, fetchFeed, fetchSaved, followPage, setCommentEmails } from "@/apis/social";
import { useCookies } from "react-cookie";
import { logoutApi } from "@/apis/authentication";
import { cx } from "@/components/copilot/classes";
import { Btn, ErrorNote, Skeleton } from "@/components/copilot/ui";
import { useFanSession } from "@/components/fans/useFanSession";
import HeldMemberships from "@/components/memberships/HeldMemberships";
import PostPanel from "@/components/posts/PostPanel";
import type { RequireAccount } from "@/components/social/comments/CommentsList";
import NotificationsBell from "@/components/social/NotificationsBell";
import SearchButton from "@/components/discovery/SearchButton";
import PostSupportSheet from "@/components/support/PostSupportSheet";
import { socialError, toast } from "@/components/social/toast";
import ToastHost from "@/components/social/ToastHost";
import { DASHBOARD_ROUTE, FAN_HOME_ROUTE } from "@/routes";
import type { FullPost } from "@/types/posts";
import type { FollowedCreator, SavedPost } from "@/types/social";
import { getCachedUser, invalidateUserCache } from "@/utils/userCache";
import "@/components/profile/profile.css";
import "@/components/posts/posts.css";
import "@/components/social/social.css";

type Tab = "following" | "saved" | "creators" | "purchases";
const TABS: { key: Tab; label: string; Icon: typeof Rss }[] = [
  { key: "following", label: "Following", Icon: Rss },
  { key: "saved", label: "Saved", Icon: Bookmark },
  { key: "creators", label: "Creators", Icon: Users },
  { key: "purchases", label: "Purchases", Icon: ShoppingBag },
];

export default function FanHomePage() {
  const { token } = useFanSession();
  const [, , removeCookie] = useCookies(["token"]);
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const tab: Tab = TABS.some((option) => option.key === searchParams.get("tab")) ? (searchParams.get("tab") as Tab) : "following";

  const signOut = async () => {
    try {
      await logoutApi(token);
    } catch {
      /* signed out here either way */
    }
    invalidateUserCache();
    removeCookie("token", { path: "/" });
    navigate("/", { replace: true });
  };
  const [user, setUser] = useState<FanUser | null>(null);
  const [creators, setCreators] = useState<SupportedCreator[] | null>(null);
  const [following, setFollowing] = useState<FollowedCreator[] | null>(null);
  const [blocks, setBlocks] = useState<BlockRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [making, setMaking] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const [home, blocked] = await Promise.all([fetchFanHome(token), listBlocks(token)]);
      setUser(home.user);
      setCreators(home.creators);
      setFollowing(home.following ?? []);
      setBlocks(blocked);
    } catch (err) {
      setError(err instanceof FanApiError ? err.message : "Couldn't load this page. Try again.");
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const makePage = async () => {
    if (!token) return;
    setMaking(true);
    setError(null);
    try {
      await becomeCreator(token);
      invalidateUserCache();
      navigate(DASHBOARD_ROUTE, { replace: true });
    } catch (err) {
      setError(err instanceof FanApiError ? err.message : "Something went wrong. Try again.");
      setMaking(false);
    }
  };

  const first = user?.name?.split(" ")[0];
  // Creators come here from their app; fans live here.
  const creator = (user?.onboarding ?? getCachedUser()?.onboarding) !== "fan";
  const choose = (next: Tab) => setSearchParams(next === "following" ? {} : { tab: next }, { replace: true });

  return (
    <div className="tly-ui min-h-screen bg-canvas font-sans text-ink dark:bg-zinc-950 dark:text-zinc-100">
      <header className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-5 sm:px-6">
        <Link to={FAN_HOME_ROUTE} className="font-display text-[22px] font-bold tracking-[-0.02em]">
          thin<span className="text-violetBrand">.ly</span>
        </Link>
        <div className="flex items-center gap-2">
          <SearchButton />
          <NotificationsBell token={token} />
          {creator ? (
            <Link to={DASHBOARD_ROUTE} className="text-[13.5px] text-ink-3 hover:text-ink dark:text-zinc-400 dark:hover:text-white">
              Your page
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => void signOut()}
              className="text-[13.5px] text-ink-3 hover:text-ink dark:text-zinc-400 dark:hover:text-white"
            >
              Sign out
            </button>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-6 px-4 pb-16 sm:px-6">
        <section>
          <h1 className="font-display text-[30px] font-bold leading-tight tracking-[-0.02em]">{first ? `Hi ${first}` : "Following"}</h1>
          <p className="mt-1 text-[14.5px] text-ink-3 dark:text-zinc-400">New posts from the creators you follow, what you saved, and who you support.</p>
        </section>

        {error && <ErrorNote message={error} />}
        {token && <HeldMemberships token={token} />}

        <div role="tablist" aria-label="Your corner" className="grid grid-cols-2 gap-1 rounded-2xl bg-black/[0.04] p-1 dark:bg-white/5 sm:grid-cols-4 sm:rounded-full">
          {TABS.map(({ key, label, Icon }) => (
            <button
              key={key}
              type="button"
              role="tab"
              id={`tab-${key}`}
              aria-selected={tab === key}
              aria-controls={`panel-${key}`}
              onClick={() => choose(key)}
              className={cx(
                "inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-2 text-[13.5px] font-semibold transition",
                tab === key
                  ? "bg-canvas-2 text-ink shadow-sm dark:bg-zinc-800 dark:text-zinc-100"
                  : "text-ink-3 hover:text-ink dark:text-zinc-400 dark:hover:text-zinc-100",
              )}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>

        <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
          {token && tab === "following" && <FeedTab token={token} onFindCreators={() => choose("creators")} />}
          {token && tab === "saved" && <SavedTab token={token} />}
          {token && tab === "purchases" && <Orders token={token} />}
          {tab === "creators" && (
            <div className="space-y-8">
              <FollowingList token={token} rows={following} onChange={setFollowing} />
              <SupportedList creators={creators} />
              {token && <CommentEmailsSwitch token={token} />}

              {user?.onboarding === "fan" && (
                <section className="rounded-bento bg-ink p-6 text-canvas-2 dark:bg-zinc-900">
                  <Sparkles className="h-5 w-5 text-sun" aria-hidden="true" />
                  <h2 className="mt-2 font-display text-[22px] font-bold tracking-[-0.02em]">Make a page of your own</h2>
                  <p className="mt-1 max-w-md text-[14px] text-canvas-2/80">
                    Your links, a support button and your photos, at thin.ly/@you. Free to start; you keep your audience.
                  </p>
                  <Btn variant="brand" className="mt-4" loading={making} onClick={() => void makePage()}>
                    Make my page
                  </Btn>
                </section>
              )}

              {blocks.length > 0 && (
                <section aria-labelledby="blocked-title">
                  <h2 id="blocked-title" className="text-[13px] font-semibold uppercase tracking-wide text-ink-3">
                    People you blocked
                  </h2>
                  <ul className="mt-3 divide-y divide-dashline rounded-bento bg-canvas-2 dark:divide-zinc-800 dark:bg-zinc-900">
                    {blocks.map((row) => (
                      <li key={row.id} className="flex items-center justify-between gap-3 px-4 py-3 text-[14px]">
                        <span className="min-w-0 truncate">
                          {row.name} {row.handle && <span className="text-ink-3">@{row.handle}</span>}
                        </span>
                        <Btn
                          variant="soft"
                          size="sm"
                          onClick={async () => {
                            if (!token) return;
                            await unblock(token, row.id);
                            setBlocks((rows) => rows.filter((other) => other.id !== row.id));
                          }}
                        >
                          Unblock
                        </Btn>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          )}
        </div>
      </main>
      <ToastHost />
    </div>
  );
}

// ── Following: one post a card, newest first ────────────────────────────────

function FeedTab({ token, onFindCreators }: { token: string; onFindCreators: () => void }) {
  const [posts, setPosts] = useState<FullPost[] | null>(null);
  const [next, setNext] = useState<string | null>(null);
  const [followingCount, setFollowingCount] = useState(0);
  const [failed, setFailed] = useState(false);
  // "Support this post": each post's own creator, whose card comes with it.
  const [supporting, setSupporting] = useState<FullPost | null>(null);
  const loading = useRef(false);
  const sentinel = useRef<HTMLDivElement>(null);
  // Signed in already: anything that asks for an account just carries on.
  const requireAccount: RequireAccount = (_why, action) => action(token);

  useEffect(() => {
    let active = true;
    fetchFeed(token)
      .then((page) => {
        if (!active) return;
        setPosts(page.posts);
        setNext(page.next_cursor);
        setFollowingCount(page.following);
      })
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
  }, [token]);

  const more = useCallback(async () => {
    if (!next || loading.current) return;
    loading.current = true;
    try {
      const page = await fetchFeed(token, next);
      setPosts((list) => [...(list ?? []), ...page.posts.filter((post) => !list?.some((known) => known.code === post.code))]);
      setNext(page.next_cursor);
    } catch (err) {
      toast(socialError(err, "More posts didn't load. Try again."));
    } finally {
      loading.current = false;
    }
  }, [next, token]);

  // More as the last card comes into view.
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !next) return;
    const observer = new IntersectionObserver((entries) => entries.some((entry) => entry.isIntersecting) && void more(), { rootMargin: "800px 0px" });
    observer.observe(el);
    return () => observer.disconnect();
  }, [more, next]);

  if (failed) return <ErrorNote message="Your feed didn't load. Try again in a moment." />;
  if (posts === null) {
    return (
      <div className="grid gap-4">
        <Skeleton className="h-[420px]" />
        <Skeleton className="h-[420px]" />
      </div>
    );
  }
  if (posts.length === 0) {
    return (
      <div className="rounded-bento border border-dashed border-dashline p-6 text-[14px] text-ink-3 dark:border-zinc-800 dark:text-zinc-400">
        <Rss className="mb-2 h-5 w-5 text-violetBrand" aria-hidden="true" />
        {followingCount > 0
          ? "The creators you follow haven't posted yet. Their new posts show up here."
          : "Follow creators on their pages, and their new posts show up here."}{" "}
        <button type="button" onClick={onFindCreators} className="font-semibold text-ink underline underline-offset-2 dark:text-zinc-100">
          Your creators
        </button>
      </div>
    );
  }
  return (
    <div className="tlp tlp-feed">
      {posts.map((post, index) => (
        <PostPanel
          key={post.code}
          post={post}
          handle={post.author.handle}
          support={post.author.support ?? null}
          priority={index === 0}
          inline={false}
          token={token}
          onSupport={setSupporting}
          ownerView={post.viewer?.owner === true}
          requireAccount={requireAccount}
          authorHref={`/@${post.author.handle}`}
        />
      ))}
      <div ref={sentinel} className="tlp-grid-more" aria-hidden>
        {!next && posts.length > 1 ? <span className="tlp-eyebrow">You're all caught up</span> : null}
      </div>
      {supporting?.author.support && (
        <PostSupportSheet
          post={supporting}
          support={supporting.author.support}
          ownerView={supporting.viewer?.owner === true}
          onClose={() => setSupporting(null)}
        />
      )}
    </div>
  );
}

// ── Saved: the posts they bookmarked ────────────────────────────────────────

function SavedTab({ token }: { token: string }) {
  const [rows, setRows] = useState<SavedPost[] | null>(null);
  const [next, setNext] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    fetchSaved(token)
      .then((page) => {
        if (!active) return;
        setRows(page.posts);
        setNext(page.next_cursor);
      })
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
  }, [token]);

  const more = async () => {
    if (!next || loading) return;
    setLoading(true);
    try {
      const page = await fetchSaved(token, next);
      setRows((list) => [...(list ?? []), ...page.posts]);
      setNext(page.next_cursor);
    } catch (err) {
      toast(socialError(err, "More saved posts didn't load. Try again."));
    } finally {
      setLoading(false);
    }
  };

  if (failed) return <ErrorNote message="Your saved posts didn't load. Try again in a moment." />;
  if (rows === null) {
    return (
      <div className="grid grid-cols-3 gap-1">
        {[0, 1, 2].map((key) => (
          <Skeleton key={key} className="aspect-[4/5]" />
        ))}
      </div>
    );
  }
  if (rows.length === 0) {
    return (
      <div className="rounded-bento border border-dashed border-dashline p-6 text-[14px] text-ink-3 dark:border-zinc-800 dark:text-zinc-400">
        <Bookmark className="mb-2 h-5 w-5 text-violetBrand" aria-hidden="true" />
        Tap the bookmark on a post to save it, and it waits for you here. Only you see what you save.
      </div>
    );
  }
  return (
    <div className="tlp">
      <div className="tlp-saved-grid">
        {rows.map(({ handle, display_name, tile }) => {
          const src = tile.cover?.src ?? tile.cover?.placeholder ?? null;
          return (
            <Link
              key={`${handle}-${tile.code}`}
              to={`/@${handle}/p/${tile.code}`}
              className={cx("tlp-tile", tile.locked && "tlp-tile--locked")}
              style={{ background: tile.cover?.color ?? undefined }}
              aria-label={tile.locked ? `Members-only post by ${display_name}` : `${tile.cover?.alt ?? "Post"}, by ${display_name}`}
            >
              {src && <img src={src} alt="" loading="lazy" decoding="async" />}
              {tile.locked && (
                <span className="tlp-tile-lock" aria-hidden>
                  <Lock size={22} />
                </span>
              )}
            </Link>
          );
        })}
      </div>
      {next && (
        <div className="tlp-grid-more">
          <button type="button" className="tlp-comments-more" onClick={() => void more()} disabled={loading}>
            {loading ? "Loading…" : "More"}
          </button>
        </div>
      )}
    </div>
  );
}

// ── Creators: who they follow, and who they support ─────────────────────────

function FollowingList({
  token,
  rows,
  onChange,
}: {
  token: string | undefined;
  rows: FollowedCreator[] | null;
  onChange: (rows: FollowedCreator[]) => void;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const unfollow = async (row: FollowedCreator) => {
    if (!token || !rows) return;
    setBusy(row.handle);
    try {
      await followPage(token, row.handle, false);
      onChange(rows.filter((other) => other.handle !== row.handle));
      toast(`You unfollowed @${row.handle}.`);
    } catch (err) {
      toast(socialError(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <section aria-labelledby="following-title">
      <h2 id="following-title" className="text-[13px] font-semibold uppercase tracking-wide text-ink-3">
        Creators you follow
      </h2>
      {rows === null ? (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
      ) : rows.length === 0 ? (
        <div className="mt-3 rounded-bento border border-dashed border-dashline p-6 text-[14px] text-ink-3 dark:border-zinc-800 dark:text-zinc-400">
          Tap Follow on a creator's page, and they show up here.
        </div>
      ) : (
        <ul className="mt-3 grid gap-3 sm:grid-cols-2">
          {rows.map((row) => (
            <li key={row.handle} className="flex items-center gap-3 rounded-bento bg-canvas-2 p-4 dark:bg-zinc-900">
              <Link to={`/@${row.handle}`} className="flex min-w-0 flex-1 items-center gap-3">
                <Avatar name={row.display_name} src={row.avatar_url} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{row.display_name}</span>
                  <span className="block truncate text-[13px] text-ink-3 dark:text-zinc-400">@{row.handle}</span>
                </span>
              </Link>
              <Btn variant="soft" size="sm" loading={busy === row.handle} onClick={() => void unfollow(row)}>
                Unfollow
              </Btn>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function SupportedList({ creators }: { creators: SupportedCreator[] | null }) {
  return (
    <section aria-labelledby="supported-title">
      <h2 id="supported-title" className="text-[13px] font-semibold uppercase tracking-wide text-ink-3">
        Creators you support
      </h2>
      {creators === null ? (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Skeleton className="h-20" />
        </div>
      ) : creators.length === 0 ? (
        <div className="mt-3 rounded-bento border border-dashed border-dashline p-6 text-[14px] text-ink-3 dark:border-zinc-800 dark:text-zinc-400">
          <Heart className="mb-2 h-5 w-5 text-coral" aria-hidden="true" />
          When you support a creator on thin.ly, they show up here.
        </div>
      ) : (
        <ul className="mt-3 grid gap-3 sm:grid-cols-2">
          {creators.map((creator) => (
            <li key={creator.handle}>
              <Link to={`/@${creator.handle}`} className="flex items-center gap-3 rounded-bento bg-canvas-2 p-4 transition hover:shadow-md dark:bg-zinc-900">
                <Avatar name={creator.display_name} src={creator.avatar_url} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{creator.display_name}</span>
                  <span className="block truncate text-[13px] text-ink-3 dark:text-zinc-400">
                    @{creator.handle} · supported {creator.supports === 1 ? "once" : `${creator.supports} times`}
                    {creator.last_supported_at &&
                      ` · last ${new Date(creator.last_supported_at).toLocaleDateString(undefined, { month: "short", day: "numeric" })}`}
                  </span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-ink-3" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Avatar({ name, src }: { name: string; src: string | null }) {
  return src ? (
    <img src={src} alt="" className="h-12 w-12 shrink-0 rounded-full object-cover" />
  ) : (
    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-lilac-2 font-display font-bold text-violetBrand">
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}

/** "Email me about replies": the comment email, switched here for fans. */
function CommentEmailsSwitch({ token }: { token: string }) {
  const [on, setOn] = useState<boolean | null>(null);
  useEffect(() => {
    fetchCommentEmails(token).then(setOn, () => setOn(null));
  }, [token]);
  if (on === null) return null;

  const change = async (next: boolean) => {
    setOn(next);
    try {
      setOn(await setCommentEmails(token, next));
    } catch (err) {
      setOn(!next);
      toast(socialError(err));
    }
  };

  return (
    <section aria-labelledby="emails-title">
      <h2 id="emails-title" className="text-[13px] font-semibold uppercase tracking-wide text-ink-3">
        Emails
      </h2>
      <label className="mt-3 flex cursor-pointer items-start gap-3 rounded-bento bg-canvas-2 p-4 dark:bg-zinc-900">
        <input type="checkbox" className="peer sr-only" checked={on} onChange={(event) => void change(event.target.checked)} />
        <span
          aria-hidden="true"
          className="mt-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full bg-black/15 p-0.5 transition peer-checked:bg-ink peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-violetBrand dark:bg-white/15 dark:peer-checked:bg-zinc-100"
        >
          <span className={cx("h-4 w-4 rounded-full bg-white shadow transition dark:bg-zinc-900", on && "translate-x-4")} />
        </span>
        <span>
          <span className="block text-[14px] font-medium">Email me about replies to my comments</span>
          <span className="block text-[12.5px] text-ink-3 dark:text-zinc-400">At most one email an hour. You always see replies in the bell.</span>
        </span>
      </label>
    </section>
  );
}
