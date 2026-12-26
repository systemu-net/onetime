// Follows, likes, saves, comments and the bell (CREATOR_PAGES.md, phase 4).
// Shapes match thin.ly's follows, post_engagement, post_comments, comments,
// feed, saved and notifications controllers.
import type { FullPost, PostTile } from "./posts";

/** Why the comment box is shut, or "open" (PostEngagement#comment_rule). */
export type CommentRule = "open" | "sign_in" | "supporters" | "off" | "locked" | "closed";

/** Who may comment on a post: the creator's choice in the composer. */
export type CommentsMode = "everyone" | "supporters" | "off";

export type Reaction = "heart" | "thumbs_up" | "smile" | "laugh" | "wow" | "fire";
export type ReactionCounts = Partial<Record<Reaction, number>>;
export type ReactionState = { reaction: Reaction | null; reaction_counts: ReactionCounts; likes_count: number };

/** What this visitor has done to a post. */
/** `owner`: the post is their own (no Follow beside their name). */
export type ViewerState = { reaction?: Reaction | null; liked: boolean; saved: boolean; following: boolean; owner?: boolean };

export type CommentAuthor = {
  name: string;
  handle: string | null;
  avatar_url: string | null;
  verified: boolean;
  official_organization?: string | null;
  /** The post's creator wrote it. */
  creator: boolean;
  /** Their page, when it's a public one (fans' pages are private). */
  href: string | null;
};

export type PostComment = {
  id: number;
  body: string;
  parent_id: number | null;
  replies_count: number;
  created_at: string;
  author: CommentAuthor;
  mine: boolean;
  /** The post's creator may take it down. */
  can_remove: boolean;
  /** false for a comment waiting for review (only its writer sees it). */
  replyable?: boolean;
};

export type CommentsPage = {
  comments: PostComment[];
  next_cursor: string | null;
  count: number;
  rule: CommentRule;
  /** The creator only: how many on this post wait for their review. */
  held_count?: number | null;
};

/** A comment the creator's hidden words held, in their review list. */
export type HeldComment = PostComment & {
  held_for: string[];
  /** Held by thin.ly's list of common offensive words (not quoted). */
  held_offensive: boolean;
  post: { code: string; caption: string | null; cover: string | null };
};
export type RepliesPage = { replies: PostComment[]; next_cursor: string | null };
/** One thread, for a link from a notice or an email. */
export type CommentThreadPage = { comment: PostComment; replies: PostComment[]; next_cursor: string | null; rule: CommentRule };

export type Follower = {
  id: number;
  name: string;
  handle: string | null;
  avatar_url: string | null;
  href: string | null;
  followed_at: string;
};

export type FollowedCreator = {
  handle: string;
  display_name: string;
  avatar_url: string | null;
  accent: string;
  followed_at: string;
};

export type SavedPost = {
  saved_at: string;
  handle: string;
  display_name: string;
  avatar_url: string | null;
  tile: PostTile;
};

export type FeedPage = { posts: FullPost[]; next_cursor: string | null; following: number };

export type NotificationItem = {
  id: number;
  kind: string;
  text: string;
  href: string | null;
  read: boolean;
  created_at: string;
  actor: { name: string; avatar_url: string | null } | null;
};

export type NotificationsPage = {
  notifications: NotificationItem[];
  unread: number;
  more: boolean;
  next_cursor: string | null;
};
