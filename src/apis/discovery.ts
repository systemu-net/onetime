// Search and #tag pages (CREATOR_PAGES.md, Phase 6). No account
// needed; the visitor's token, when they have one, opens members-only tiles
// they can see and keeps blocked pages out.
import type { SearchResult, TagPage } from "@/types/discovery";
import { call } from "./posts";

export const searchAll = (query: string, token?: string, init: { signal?: AbortSignal } = {}) =>
  call<SearchResult>(`/api/v1/search?q=${encodeURIComponent(query)}`, { token, signal: init.signal });

export const fetchTagPage = (name: string, cursor?: string | null, token?: string) =>
  call<TagPage>(`/api/v1/tags/${encodeURIComponent(name)}${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""}`, { token });
