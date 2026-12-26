// Creator-page posts (CREATOR_PAGES.md, phase 2). Shapes match
// app/services/post_presenter.rb and public_posts.rb in thin.ly.

export type PostAspect = "4:5" | "1:1" | "1.91:1" | "9:16";
export type PostStatus = "draft" | "scheduled" | "published" | "archived";

/** A public grid tile: a photo crop or a short, access-checked text preview. */
export type PostTile = {
  video_duration_ms?: number | null;
  code: string;
  photos_count: number;
  text_preview?: string | null;
  public_preview?: string | null;
  pinned: boolean;
  aspect: PostAspect;
  published_at: string | null;
  /** Phase 3: for members; `locked` when this visitor can't open it. */
  members_only?: boolean;
  locked?: boolean;
  /** Phase 4: shown on hover. */
  likes_count?: number;
  reaction_counts?: import("./social").ReactionCounts;
  viewer_reaction?: import("./social").Reaction | null;
  comments_count?: number;
  cover: {
    /** null when locked: only the blurred placeholder is public. */
    src: string | null;
    width: number;
    height: number;
    placeholder: string | null;
    color: string | null;
    alt: string;
  } | null;
};

export type GridPage = {
  pinned: PostTile[];
  posts: PostTile[];
  next_cursor: string | null;
};

/** The wide photo across the top of a creator's page (Profile#cover_photo_json). */
export type PageCoverPhoto = {
  src: string;
  srcset: string | null;
  width: number | null;
  height: number | null;
  placeholder: string | null;
  color: string | null;
  /** Where the photo sits in the frame, 0..1 from the top-left (CSS object-position). */
  focal_x: number;
  focal_y: number;
};

/** For the owner: whether visitors see their cover yet. */
export type CoverPhotoStatus = "ready" | "held" | "removed" | "processing";

export type Highlight = {
  id: number;
  title: string;
  count: number;
  /** src is null when the cover is a members-only photo: only its blur shows. */
  cover: { src: string | null; placeholder: string | null; color: string | null } | null;
};

export type ViewerPhoto = {
  kind?: "image" | "video";
  video_url?: string | null;
  duration_ms?: number | null;
  id: number;
  width: number;
  height: number;
  /** null for a locked members-only post. */
  src: string | null;
  srcset: string | null;
  placeholder: string | null;
  color: string | null;
  alt: string;
  focal_x: number;
  focal_y: number;
};

/** One post, for the viewer. */
export type FullPost = {
  code: string;
  caption: string | null;
  tags: string[];
  aspect: PostAspect;
  pinned: boolean;
  published_at: string | null;
  url: string;
  short_url: string | null;
  photos: ViewerPhoto[];
  /** Phase 3: members-only, and whether this visitor can open it. */
  members_only?: boolean;
  locked?: boolean;
  join?: import("./memberships").JoinOffer | null;
  public_preview?: string | null;
  viewer_membership_id?: number | null;
  support: { ask: boolean; supporters_count: number | null };
  author: {
    handle: string;
    display_name: string;
    avatar_url: string | null;
    verified: boolean;
    official_organization?: string | null;
    /** Phase 6, asked for away from their page (a #tag's): what supporting
     * them takes, or null when they aren't taking support. */
    support?: import("./support").SupportCardInfo | null;
  };
  newer_code: string | null;
  older_code: string | null;
  /** Phase 4. */
  likes_count: number;
  reaction_counts?: import("./social").ReactionCounts | null;
  comments_count: number;
  comments: { mode: import("./social").CommentsMode; rule: import("./social").CommentRule | null };
  /** What this visitor has done; null when signed out. */
  viewer: import("./social").ViewerState | null;
};

/** A photo as the composer knows it (MediaAsset#api_json). */
export type MediaPhoto = {
  kind?: "image" | "video";
  duration_ms?: number | null;
  id: number;
  status: "uploading" | "uploaded" | "processing" | "ready" | "held" | "failed";
  visibility: string;
  width: number | null;
  height: number | null;
  dominant_color: string | null;
  placeholder: string | null;
  alt_text: string | null;
  focal_x: number;
  focal_y: number;
  error: string | null;
  urls: Record<string, string>;
  srcset: string | null;
};

export type PostStats = {
  video_plays?: number;
  video_completions?: number;
  views: number;
  unique_viewers: number;
  clicks: number;
  supporters: number;
  revenue_cents: number;
  /** Phase 4. */
  likes: number;
  comments: number;
  saves: number;
};

/** A post as its creator sees it. */
export type StudioPost = {
  public_preview?: string | null;
  id: number;
  code: string | null;
  status: PostStatus;
  caption: string | null;
  aspect: PostAspect;
  audience: "public" | "members";
  min_tier_id: number | null;
  pinned: boolean;
  ask_for_support: boolean;
  show_support_count: boolean;
  comments_mode: import("./social").CommentsMode;
  published_at: string | null;
  scheduled_at: string | null;
  /** A draft that goes out at this time once its photos are ready (set by an AI agent's create_post). */
  schedule_when_ready_at?: string | null;
  updated_at: string;
  url: string | null;
  short_url: string | null;
  photos: MediaPhoto[];
  collection_ids: number[];
  stats: PostStats;
};

/** One post on the creator's calendar (Phase 6): app/services/post_presenter.rb#calendar. */
export type CalendarPost = {
  video_duration_ms?: number | null;
  id: number;
  code: string | null;
  status: "published" | "scheduled" | "archived";
  /** When it went out (published, archived) or goes out (scheduled). */
  at: string;
  caption: string | null;
  photos_count: number;
  members_only: boolean;
  pinned: boolean;
  url: string | null;
  cover: { src: string | null; placeholder: string | null; color: string | null; alt: string } | null;
  stats: PostStats;
};

export type CalendarRange = {
  posts: CalendarPost[];
  /** More posts than one answer holds (a very busy month). */
  more: boolean;
  counts: Record<PostStatus, number>;
  page_url: string;
  currency: string;
};

export type StudioList = {
  posts: StudioPost[];
  status: PostStatus;
  counts: Record<PostStatus, number>;
  next_page: number | null;
  page_url: string;
  currency: string;
};

export type StudioCollection = {
  id: number;
  title: string;
  position: number;
  post_ids: number[];
  cover_photo_id: number | null;
  cover: { src: string; placeholder: string | null; color: string | null } | null;
};

export type ComposeRequest = Partial<{
  caption: string;
  public_preview: string | null;
  photo_ids: number[];
  alt_texts: Record<string, string>;
  aspect: PostAspect;
  ask_for_support: boolean;
  show_support_count: boolean;
  comments_mode: import("./social").CommentsMode;
  status: PostStatus;
  scheduled_at: string;
  pinned: boolean;
  audience: "public" | "members";
  min_tier_id: number | null;
}>;
