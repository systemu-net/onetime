// The comments of one post, for the viewer's side panel or the phone's sheet
// (CREATOR_PAGES.md §1, phase 4): the first page, more on demand, each
// thread's replies, posting, and taking one down. A link from a notice
// (`focusId`) brings that thread to the top, opened, with the comment marked.
import { deleteComment, fetchComments, fetchReplies, fetchThread, postComment } from "@/apis/social";
import type { CommentRule, PostComment } from "@/types/social";
import { useCallback, useEffect, useRef, useState } from "react";
import { onModerated } from "../moderation";
import { socialError, toast } from "../toast";

export type Replies = { items: PostComment[]; next: string | null; open: boolean; loading: boolean; loaded: boolean };

export type Comments = ReturnType<typeof useComments>;

const closed: Replies = { items: [], next: null, open: false, loading: false, loaded: false };

const merge = (list: PostComment[], more: PostComment[]) => [...list, ...more.filter((item) => !list.some((known) => known.id === item.id))];

export function useComments({
  handle,
  code,
  token,
  enabled,
  initialCount,
  initialRule,
  focusId,
}: {
  handle: string;
  code: string;
  token?: string;
  /** Load only once shown (the phone's sheet opens on demand). */
  enabled: boolean;
  initialCount: number;
  initialRule: CommentRule | null;
  focusId?: number | null;
}) {
  const [items, setItems] = useState<PostComment[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [count, setCount] = useState(initialCount);
  const [rule, setRule] = useState<CommentRule | null>(initialRule);
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [replies, setReplies] = useState<Record<number, Replies>>({});
  const [highlight, setHighlight] = useState<number | null>(null);
  const [replyTo, setReplyTo] = useState<PostComment | null>(null);
  // What's being written, kept here so it survives the phone's sheet closing
  // for the sign-in sheet.
  const [draft, setDraft] = useState("");
  // Whose comments to leave out here: people blocked from this list.
  const [hidden, setHidden] = useState<Set<string>>(() => new Set());
  const [loadingMore, setLoadingMore] = useState(false);
  // Signing in mid-action hands over a token before the page re-renders with it.
  const tokenRef = useRef(token);
  if (token) tokenRef.current = token;
  const [attempt, setAttempt] = useState(0);
  // The creator only: how many on this post wait for their review.
  const [heldCount, setHeldCount] = useState(0);

  useEffect(() => setCount(initialCount), [initialCount]);
  useEffect(() => setRule(initialRule), [initialRule]);
  // A held comment shown or removed elsewhere: load again.
  useEffect(() => onModerated(() => setAttempt((value) => value + 1)), []);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    setStatus((current) => (current === "ready" ? current : "loading"));
    const first = fetchComments(handle, code, null, token);
    const focused = focusId ? fetchThread(handle, code, focusId, token).catch(() => null) : Promise.resolve(null);
    Promise.all([first, focused])
      .then(([page, thread]) => {
        if (!active) return;
        let list = page.comments;
        if (thread) {
          list = [thread.comment, ...list.filter((item) => item.id !== thread.comment.id)];
          setReplies((current) => ({
            ...current,
            [thread.comment.id]: { items: thread.replies, next: thread.next_cursor, open: thread.replies.length > 0, loading: false, loaded: true },
          }));
          setHighlight(focusId ?? null);
        }
        setItems(list);
        setNext(page.next_cursor);
        setCount(page.count);
        setRule(page.rule);
        setHeldCount(page.held_count ?? 0);
        setStatus("ready");
      })
      .catch(() => active && setStatus("error"));
    return () => {
      active = false;
    };
  }, [enabled, handle, code, token, focusId, attempt]);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);

  const loadMore = useCallback(async () => {
    if (!next || loadingMore) return;
    setLoadingMore(true);
    try {
      const page = await fetchComments(handle, code, next, tokenRef.current);
      setItems((list) => merge(list, page.comments));
      setNext(page.next_cursor);
    } catch (error) {
      toast(socialError(error, "More comments didn't load. Try again."));
    } finally {
      setLoadingMore(false);
    }
  }, [code, handle, loadingMore, next]);

  const loadReplies = useCallback(
    async (top: PostComment, cursor: string | null = null) => {
      setReplies((current) => ({ ...current, [top.id]: { ...(current[top.id] ?? closed), open: true, loading: true } }));
      try {
        const page = await fetchReplies(handle, code, top.id, cursor, tokenRef.current);
        setReplies((current) => {
          const known = current[top.id] ?? closed;
          return { ...current, [top.id]: { items: merge(known.items, page.replies), next: page.next_cursor, open: true, loading: false, loaded: true } };
        });
      } catch (error) {
        setReplies((current) => ({ ...current, [top.id]: { ...(current[top.id] ?? closed), loading: false } }));
        toast(socialError(error, "Those replies didn't load. Try again."));
      }
    },
    [code, handle],
  );

  const toggleReplies = useCallback(
    (top: PostComment) => {
      const state = replies[top.id];
      if (state?.loaded) {
        setReplies((current) => ({ ...current, [top.id]: { ...state, open: !state.open } }));
        return;
      }
      void loadReplies(top);
    },
    [loadReplies, replies],
  );

  /** Post what's written (to `replyTo` when answering). Throws with words for the person. */
  const submit = useCallback(
    async (body: string, jwt?: string) => {
      const use = jwt ?? tokenRef.current;
      if (!use) throw new Error("Sign in first.");
      if (jwt) tokenRef.current = jwt;
      const { comment, comments_count } = await postComment(use, handle, code, body, replyTo?.id);
      setCount(comments_count);
      const parent = comment.parent_id;
      if (parent) {
        setItems((list) => list.map((item) => (item.id === parent ? { ...item, replies_count: item.replies_count + 1 } : item)));
        setReplies((current) => {
          const known = current[parent] ?? closed;
          return { ...current, [parent]: { ...known, items: merge(known.items, [comment]), open: true } };
        });
      } else {
        setItems((list) => [comment, ...list]);
      }
      setReplyTo(null);
      setDraft("");
      setHighlight(comment.id);
      return comment;
    },
    [code, handle, replyTo],
  );

  const remove = useCallback(async (comment: PostComment) => {
    const use = tokenRef.current;
    if (!use) return;
    const { comments_count } = await deleteComment(use, comment.id);
    setCount(comments_count);
    const parent = comment.parent_id;
    if (parent) {
      setItems((list) => list.map((item) => (item.id === parent ? { ...item, replies_count: Math.max(0, item.replies_count - 1) } : item)));
      setReplies((current) => {
        const known = current[parent];
        return known ? { ...current, [parent]: { ...known, items: known.items.filter((item) => item.id !== comment.id) } } : current;
      });
    } else {
      setItems((list) => list.filter((item) => item.id !== comment.id));
    }
    setReplyTo((current) => (current && (current.id === comment.id || current.parent_id === comment.id) ? null : current));
  }, []);

  const hideAuthor = useCallback((handleOf: string | null) => {
    if (!handleOf) return;
    setHidden((current) => new Set(current).add(handleOf));
  }, []);

  const shown = hidden.size ? items.filter((item) => !item.author.handle || !hidden.has(item.author.handle)) : items;
  const repliesFor = (id: number): Replies => {
    const state = replies[id] ?? closed;
    return hidden.size ? { ...state, items: state.items.filter((item) => !item.author.handle || !hidden.has(item.author.handle)) } : state;
  };

  return {
    items: shown,
    next,
    count,
    rule,
    status,
    highlight,
    replyTo,
    heldCount,
    draft,
    setDraft,
    loadingMore,
    retry,
    loadMore,
    loadReplies,
    toggleReplies,
    repliesFor,
    setReplyTo,
    submit,
    remove,
    hideAuthor,
    tokenRef,
  };
}
