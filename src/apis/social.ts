// Follows, likes, saves, comments, the following feed, Saved and the bell
// (CREATOR_PAGES.md, phase 4). Errors come back as PostApiError carrying the
// server's own words ("Comments are off for this post.").
import type {
  CommentsPage,
  CommentThreadPage,
  FeedPage,
  Follower,
  HeldComment,
  NotificationsPage,
  PostComment,
  Reaction,
  ReactionState,
  RepliesPage,
  SavedPost,
} from "@/types/social";
import { call } from "./posts";

const json = (body: unknown) => JSON.stringify(body);
const page = (handle: string) => `/api/v1/profiles/${encodeURIComponent(handle)}`;
const post = (handle: string, code: string) => `${page(handle)}/posts/${encodeURIComponent(code)}`;
const cursorQuery = (cursor?: string | null) => (cursor ? `?cursor=${encodeURIComponent(cursor)}` : "");

// ── Follow, like, save ──────────────────────────────────────────────────────

export type FollowState = { following: boolean; followers_count: number | null };

export const followPage = (token: string, handle: string, on: boolean) =>
  call<FollowState>(`${page(handle)}/follow`, { token, method: on ? "POST" : "DELETE" });

export const likePost = (token: string, handle: string, code: string, reaction: Reaction | null) =>
  call<ReactionState>(`${post(handle, code)}/like`, {
    token,
    method: reaction ? "POST" : "DELETE",
    body: reaction ? json({ reaction }) : undefined,
  });

export const savePost = (token: string, handle: string, code: string, on: boolean) =>
  call<{ saved: boolean }>(`${post(handle, code)}/save`, { token, method: on ? "POST" : "DELETE" });

// ── Comments ────────────────────────────────────────────────────────────────

export const fetchComments = (handle: string, code: string, cursor?: string | null, token?: string) =>
  call<CommentsPage>(`${post(handle, code)}/comments${cursorQuery(cursor)}`, { token });

export const fetchThread = (handle: string, code: string, id: number, token?: string) =>
  call<CommentThreadPage>(`${post(handle, code)}/comments/${id}`, { token });

export const fetchReplies = (handle: string, code: string, id: number, cursor?: string | null, token?: string) =>
  call<RepliesPage>(`${post(handle, code)}/comments/${id}/replies${cursorQuery(cursor)}`, { token });

export const postComment = (token: string, handle: string, code: string, body: string, replyToId?: number | null) =>
  call<{ comment: PostComment; comments_count: number }>(`${post(handle, code)}/comments`, {
    token,
    method: "POST",
    body: json(replyToId ? { body, reply_to_id: replyToId } : { body }),
  });

/** Your own: deleted. Someone else's on your post: removed. */
export const deleteComment = (token: string, id: number) =>
  call<{ comments_count: number }>(`/api/v1/comments/${id}`, { token, method: "DELETE" });

export const reportComment = (token: string | undefined, id: number, reason: string, details?: string) =>
  call<{ ok: boolean }>("/api/v1/reports", { token, method: "POST", body: json({ comment_id: id, reason, details }) });

export const blockCommenter = (token: string, commentId: number) =>
  call<{ block: { id: number; user_id: number } }>("/api/v1/blocks", { token, method: "POST", body: json({ comment_id: commentId }) });

// ── Hidden words: what they held, for the creator's review ──────────────────

export const fetchHeldComments = (token: string, options: { post?: string | null; cursor?: string | null } = {}) => {
  const query = new URLSearchParams();
  if (options.post) query.set("post", options.post);
  if (options.cursor) query.set("cursor", options.cursor);
  const search = query.toString();
  return call<{ comments: HeldComment[]; next_cursor: string | null; count: number }>(
    `/api/v1/profile/held_comments${search ? `?${search}` : ""}`,
    { token },
  );
};

/** "Show": out for everyone. Remove is deleteComment. */
export const approveComment = (token: string, id: number) =>
  call<{ comment: PostComment; comments_count: number }>(`/api/v1/comments/${id}/approve`, { token, method: "POST" });

// ── Your followers, your corner ─────────────────────────────────────────────

export const fetchFollowers = (token: string, cursor?: string | null) =>
  call<{ followers: Follower[]; next_cursor: string | null; count: number }>(`/api/v1/profile/followers${cursorQuery(cursor)}`, { token });

export const fetchFeed = (token: string, cursor?: string | null) => call<FeedPage>(`/api/v1/feed${cursorQuery(cursor)}`, { token });

export const fetchSaved = (token: string, cursor?: string | null) =>
  call<{ posts: SavedPost[]; next_cursor: string | null }>(`/api/v1/saved${cursorQuery(cursor)}`, { token });

// ── The bell ────────────────────────────────────────────────────────────────

export const fetchNotifications = (token: string, before?: string | null) =>
  call<NotificationsPage>(`/api/v1/notifications${before ? `?before=${encodeURIComponent(before)}` : ""}`, { token });

export const fetchUnread = (token: string) => call<{ unread: number }>("/api/v1/notifications/unread", { token });

export const markNotificationsRead = (token: string, ids?: number[]) =>
  call<{ unread: number }>("/api/v1/notifications/read", { token, method: "POST", body: json(ids ? { ids } : {}) });

// ── The email about comments and replies ────────────────────────────────────

export const fetchCommentEmails = (token: string) =>
  call<{ comments: boolean }>("/api/v1/email_preferences", { token }).then((prefs) => prefs.comments);

export const setCommentEmails = (token: string, on: boolean) =>
  call<{ comments: boolean }>("/api/v1/email_preferences", { token, method: "PATCH", body: json({ comments: on }) }).then(
    (prefs) => prefs.comments,
  );
