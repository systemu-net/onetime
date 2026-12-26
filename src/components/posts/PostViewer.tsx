// Opening a post (CREATOR_PAGES.md §1). On a desktop: the photos on the left
// and a panel on the right, as systemu.net's post page had it, with ←/→
// between posts and Esc to close. On a phone it's full screen, and scrolling
// down moves on through the creator's next posts.
//
// The address follows along (/@handle/p/<code>), so any post can be shared
// and Back closes it. Each post shown counts one view.
//
// Phase 4: like (or double-tap the photo), save, comment and reply, and
// follow the creator from beside their name. On a desktop the comments sit in
// the panel; on a phone they open in a sheet.
//
// Phase 6: a #tag's posts, by many creators, step one into the next the same
// way (`authorOf` says whose each is), and Support on each goes to its own
// creator (`supportAuthors`).
import { fetchPost, recordView } from "@/apis/posts";
import PostSupportSheet from "@/components/support/PostSupportSheet";
import type { FullPost } from "@/types/posts";
import type { SupportCardInfo } from "@/types/support";
import { X, ChevronLeft, ChevronRight } from "lucide-react";
import { type KeyboardEvent, type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import type { RequireAccount } from "@/components/social/comments/CommentsList";
import type { FollowControl } from "@/components/social/FollowButton";
import PostPanel from "./PostPanel";
import { PageReactions, usePostReactions } from "@/components/social/useReactions";

const PHONE = "(max-width: 899px)";

function usePhone() {
  const [phone, setPhone] = useState(() => typeof window !== "undefined" && window.matchMedia(PHONE).matches);
  useEffect(() => {
    const query = window.matchMedia(PHONE);
    const update = () => setPhone(query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return phone;
}

type Props = {
  /** Whose posts these are; with `authorOf`, the open post's creator. */
  handle: string;
  code: string;
  /** A highlight's posts, in its order (or a #tag's); otherwise newer and older posts. */
  sequence?: string[] | null;
  /** Posts by several creators (a #tag's): whose each one is. Without it, all are `handle`'s. */
  authorOf?: (code: string) => string | undefined;
  /** Following each post's creator, when the posts are by several; otherwise `follow`. */
  followFor?: (post: FullPost) => FollowControl | undefined;
  /** Each post as it's shown: a #tag's page loads more as the end nears. */
  onShow?: (code: string) => void;
  token?: string;
  /** The page's Support: none when it's null or left out. */
  support?: SupportCardInfo | null;
  /** Posts by several creators: Support on each goes to its own creator,
   * whose card comes with the post. */
  supportAuthors?: boolean;
  /** The page's colour, for sheets drawn outside the page. */
  accent?: string | null;
  onNavigate: (code: string) => void;
  onClose: () => void;
  /** "Already a member? Sign in", for a visitor who isn't signed in. */
  onSignIn?: () => void;
  /** The creator viewing their own post: "Support this post" shows but doesn't pay. */
  ownerView?: boolean;
  /** The creator's own buttons, after Share and QR code ("Edit post"). */
  ownerActions?: (post: FullPost) => ReactNode;
  /** Phase 4: sign in first when needed, then carry on. */
  requireAccount: RequireAccount;
  /** Following the creator, shared with the page's own button. */
  follow?: FollowControl;
  /** A comment to bring into view (a link from a notice or an email). */
  focusComment?: number | null;
  /** The owner: open what their hidden words held on a post. */
  onReviewHeld?: (code: string) => void;
};

export default function PostViewer({
  handle,
  code,
  sequence,
  authorOf,
  followFor,
  onShow,
  token,
  support = null,
  supportAuthors = false,
  accent,
  onNavigate,
  onClose,
  onSignIn,
  ownerView = false,
  ownerActions,
  requireAccount,
  follow,
  focusComment,
  onReviewHeld,
}: Props) {
  const phone = usePhone();
  const reactions = usePostReactions(token, requireAccount);
  // Posts as this visitor sees them: signing in (say, as a member) starts afresh.
  // Codes are unique across creators, so posts by several share the one cache.
  const cache = useRef({ token, posts: new Map<string, FullPost>() });
  const counted = useRef(new Set<string>());
  const closeButton = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const startedOnBackdrop = useRef(false);
  const [post, setPost] = useState<FullPost | null>(null);
  const [missing, setMissing] = useState(false);
  const [supporting, setSupporting] = useState<FullPost | null>(null);

  // Whose a post is: the page's, or (a #tag's posts) each its own creator.
  const authors = useRef(authorOf);
  authors.current = authorOf;
  const shown = useRef(onShow);
  shown.current = onShow;
  const handleOf = useCallback((of: string) => authors.current?.(of) ?? handle, [handle]);

  const load = useCallback(
    async (next: string) => {
      if (cache.current.token !== token) cache.current = { token, posts: new Map() };
      const posts = cache.current.posts;
      const known = posts.get(next);
      if (known) return known;
      const fetched = await fetchPost(handleOf(next), next, token, { withSupport: supportAuthors });
      posts.set(next, fetched);
      return fetched;
    },
    [handleOf, token, supportAuthors],
  );

  const count = useCallback(
    (seen: string) => {
      shown.current?.(seen);
      if (counted.current.has(seen)) return;
      counted.current.add(seen);
      recordView(handleOf(seen), seen, token);
    },
    [handleOf, token],
  );

  useEffect(() => {
    let active = true;
    setMissing(false);
    load(code)
      .then((loaded) => {
        if (!active) return;
        setPost(loaded);
        count(loaded.code);
      })
      .catch(() => active && setMissing(true));
    return () => {
      active = false;
    };
  }, [code, load, count]);

  // While open, the page underneath stays put and focus starts on Close.
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButton.current?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = overflow;
      before?.focus?.({ preventScroll: true });
    };
  }, []);

  // Moving on to another post takes away whatever had focus (Follow, Like, in
  // the last one), and keys pressed outside the viewer go nowhere: keep focus
  // in it, so ←/→ and Esc go on working.
  useEffect(() => {
    const box = dialog.current;
    if (box && !box.contains(document.activeElement)) box.focus({ preventScroll: true });
  }, [post]);

  const position = sequence ? sequence.indexOf(code) : -1;
  const newer = sequence ? (position > 0 ? sequence[position - 1] : null) : post?.newer_code ?? null;
  const older = sequence ? (position >= 0 && position < sequence.length - 1 ? sequence[position + 1] : null) : post?.older_code ?? null;

  // Warm the next one so the arrow feels instant.
  useEffect(() => {
    if (older) load(older).catch(() => {});
  }, [older, load]);

  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    // Dialogs such as the profile photo viewer portal outside this element.
    if (!event.currentTarget.contains(event.target as Node)) return;
    if (supporting) {
      if (event.key === "Escape") setSupporting(null);
      return;
    }
    // Typing a comment: the arrows move the cursor, not the post, and Escape
    // doesn't throw away what's written.
    if (event.target instanceof HTMLVideoElement && event.key !== "Escape") return;
    const field = (event.target as HTMLElement).closest<HTMLTextAreaElement | HTMLInputElement>("textarea, input");
    if (event.key === "Escape") {
      if (!field?.value) onClose();
      return;
    }
    if (field) return;
    if (!phone && event.key === "ArrowRight" && older) onNavigate(older);
    else if (!phone && event.key === "ArrowLeft" && newer) onNavigate(newer);
  };

  // Whom Support on a post goes to: the page's creator, or each post's own.
  // On a phone a #tag's feed runs on through several creators' posts.
  const supportOf = (item: FullPost) => (supportAuthors ? item.author.support ?? null : support);
  const supportingCard = supporting ? supportOf(supporting) : null;

  const panel = (item: FullPost, index: number, inline: boolean) => (
    <PageReactions.Provider value={reactions} key={item.code}>
      <PostPanel
        post={item}
        handle={handleOf(item.code)}
        support={supportOf(item)}
        accent={accent}
        priority={index === 0}
        inline={inline}
        token={token}
        onSupport={setSupporting}
        onSignIn={token ? undefined : onSignIn}
        ownerView={ownerView || item.viewer?.owner === true}
        ownerActions={ownerActions}
        requireAccount={requireAccount}
        follow={followFor ? followFor(item) : follow}
        focusComment={item.code === code ? focusComment : null}
        onReviewHeld={onReviewHeld}
      />
    </PageReactions.Provider>
  );

  return (
    <div
      ref={dialog}
      tabIndex={-1}
      className="tlp-viewer"
      role="dialog"
      aria-modal="true"
      aria-label={`Post by @${handle}`}
      onKeyDown={onKey}
      onPointerDownCapture={(event) => {
        // Selecting text inside the post and releasing outside is not a backdrop click.
        startedOnBackdrop.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        if (startedOnBackdrop.current && event.target === event.currentTarget) onClose();
      }}
    >
      <button type="button" className="tlp-viewer-close" onClick={onClose} ref={closeButton} aria-label="Close">
        <X size={20} />
      </button>
      {!phone && newer && (
        <button type="button" className="tlp-viewer-nav tlp-viewer-nav--prev" onClick={() => onNavigate(newer)} aria-label="Newer post">
          <ChevronLeft size={22} />
        </button>
      )}
      {!phone && older && (
        <button type="button" className="tlp-viewer-nav tlp-viewer-nav--next" onClick={() => onNavigate(older)} aria-label="Older post">
          <ChevronRight size={22} />
        </button>
      )}

      {phone ? (
        <>
          <div className="tlp-viewer-bar">Posts</div>
          <PhoneFeed first={post} missing={missing} sequence={sequence ?? null} load={load} count={count} renderPost={(item, index) => panel(item, index, false)} />
        </>
      ) : missing ? (
        <div className="tlp-viewer-panel" style={{ display: "block", padding: 40, maxWidth: 420, textAlign: "center" }}>
          This post isn't here anymore.
        </div>
      ) : post ? (
        panel(post, 0, true)
      ) : (
        <div className="tlp-viewer-panel" aria-busy="true">
          <div className="tlp-viewer-media tlp-skel" style={{ minHeight: "70vh" }} />
          <div className="tlp-viewer-side" />
        </div>
      )}

      {/* The post's own creator, and never the viewer's own post. */}
      {supporting && supportingCard && (
        <PostSupportSheet
          post={supporting}
          support={supportingCard}
          ownerView={ownerView || supporting.viewer?.owner === true}
          onClose={() => setSupporting(null)}
        />
      )}
    </div>
  );
}

// On a phone: the opened post, then the next ones as you scroll.
function PhoneFeed({
  first,
  missing,
  sequence,
  load,
  count,
  renderPost,
}: {
  first: FullPost | null;
  missing: boolean;
  sequence: string[] | null;
  load: (code: string) => Promise<FullPost>;
  count: (code: string) => void;
  renderPost: (post: FullPost, index: number) => React.ReactNode;
}) {
  const [items, setItems] = useState<FullPost[]>([]);
  const [done, setDone] = useState(false);
  const loading = useRef(false);
  const sentinel = useRef<HTMLDivElement>(null);
  // The list as it is now: a #tag's grows while they scroll.
  const order = useRef(sequence);
  order.current = sequence;

  useEffect(() => {
    setItems(first ? [first] : []);
    setDone(false);
  }, [first]);

  // More of the list arrived: carry on past where it had ended.
  const length = sequence?.length ?? 0;
  useEffect(() => setDone(false), [length]);

  const nextCode = (last: FullPost) => {
    const list = order.current;
    if (!list) return last.older_code;
    const at = list.indexOf(last.code);
    return at >= 0 && at < list.length - 1 ? list[at + 1] : null;
  };

  useEffect(() => {
    const el = sentinel.current;
    if (!el || done || items.length === 0) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting) || loading.current) return;
        const following = nextCode(items[items.length - 1]);
        if (!following) {
          setDone(true);
          return;
        }
        loading.current = true;
        load(following)
          .then((next) => {
            setItems((list) => (list.some((p) => p.code === next.code) ? list : [...list, next]));
            count(next.code);
          })
          .catch(() => setDone(true))
          .finally(() => {
            loading.current = false;
          });
      },
      { rootMargin: "600px 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [items, done, load, count]);

  if (missing) return <div style={{ padding: 32, textAlign: "center" }}>This post isn't here anymore.</div>;
  return (
    <div className="tlp-viewer-feed">
      {items.length === 0 && <div className="tlp-skel" style={{ aspectRatio: "4 / 5" }} />}
      {items.map((item, index) => renderPost(item, index))}
      <div ref={sentinel} className="tlp-grid-more" aria-hidden>
        {done && items.length > 1 ? <span className="tlp-eyebrow">That's everything</span> : null}
      </div>
    </div>
  );
}
