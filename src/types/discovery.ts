// Search and #tag pages (CREATOR_PAGES.md, Phase 6). Shapes match
// thin.ly's DiscoveryController.
import type { PostTile } from "./posts";

export type SearchPerson = {
  handle: string;
  display_name: string;
  avatar_url: string | null;
  verified: boolean;
  official_organization?: string | null;
  bio: string | null;
  /** null when the page hides how many follow it. */
  followers_count: number | null;
};

export type SearchTag = { name: string; posts_count: number };

export type SearchResult = {
  people: SearchPerson[];
  tags: SearchTag[];
  /** Only for an empty search: the tags used most lately. */
  popular_tags?: SearchTag[];
};

/** A post on a tag's page, with whose it is. */
export type TaggedPost = {
  handle: string;
  display_name: string;
  avatar_url: string | null;
  tile: PostTile;
};

export type TagPage = {
  tag: SearchTag;
  posts: TaggedPost[];
  next_cursor: string | null;
};
