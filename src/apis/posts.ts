// Creator-page posts (CREATOR_PAGES.md, phase 2): the public grid and viewer,
// the composer, the posts manager and highlights, and photo uploads.
import type {
  CalendarRange,
  ComposeRequest,
  CoverPhotoStatus,
  FullPost,
  GridPage,
  MediaPhoto,
  PageCoverPhoto,
  PostStatus,
  PostTile,
  StudioCollection,
  StudioList,
  StudioPost,
} from "@/types/posts";
import { API_URL } from "./config";
import { MAX_VIDEO_BYTES, VIDEO_ACCEPT } from "@/components/posts/video";

export class PostApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly upgrade = false,
  ) {
    super(message);
  }
}

// Shared with apis/social.ts (phase 4), which talks to the same endpoints.
export async function call<T>(path: string, init: RequestInit & { token?: string } = {}): Promise<T> {
  const { token, headers, ...rest } = init;
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...rest,
      headers: {
        Accept: "application/json",
        ...(rest.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
        ...(token ? { Authorization: token } : {}),
        ...headers,
      },
    });
  } catch {
    throw new PostApiError("We couldn't reach thin.ly. Check your connection and try again.", 0);
  }
  const data = response.status === 204 ? ({} as T) : await response.json().catch(() => ({}) as T);
  if (!response.ok) {
    const body = data as { error?: string; errors?: string[]; upgrade?: boolean };
    throw new PostApiError(body.error || body.errors?.join(" ") || "Something went wrong. Try again.", response.status, Boolean(body.upgrade));
  }
  return data;
}

const json = (body: unknown) => JSON.stringify(body);
const profilePath = (handle: string) => `/api/v1/profiles/${encodeURIComponent(handle)}`;

// ── What visitors see ───────────────────────────────────────────────────────
// The visitor's token, when they're signed in, opens members-only posts they
// can see (phase 3); without it those come back locked.

export const fetchGridPage = (handle: string, cursor: string, token?: string, exclusives = false) =>
  call<GridPage>(`${profilePath(handle)}/posts?cursor=${encodeURIComponent(cursor)}${exclusives ? "&audience=members" : ""}`, { token });

/** `withSupport`: the creator's Support too, for a post opened away from their page. */
export const fetchPost = (handle: string, code: string, token?: string, { withSupport = false } = {}) =>
  call<{ post: FullPost }>(`${profilePath(handle)}/posts/${encodeURIComponent(code)}${withSupport ? "?with=support" : ""}`, {
    token,
  }).then((r) => r.post);

export const fetchHighlight = (handle: string, id: number, token?: string) =>
  call<{ highlight: { id: number; title: string; posts: PostTile[] } }>(`${profilePath(handle)}/highlights/${id}`, { token }).then(
    (r) => r.highlight,
  );

export const postQrUrl = (handle: string, code: string) => `${API_URL}${profilePath(handle)}/posts/${encodeURIComponent(code)}/qr`;

/** Best effort: playback should never depend on analytics. */
export function recordPlayback(handle: string, code: string, mediaId: number, playbackId: string, event: "play" | "complete", token?: string) {
  void call(`${profilePath(handle)}/posts/${encodeURIComponent(code)}/playback`, {
    token, method: "POST", keepalive: true, body: json({ media_id: mediaId, playback_id: playbackId, event }),
  }).catch(() => {});
}

export function recordView(handle: string, code: string, token?: string) {
  fetch(`${API_URL}${profilePath(handle)}/posts/${encodeURIComponent(code)}/view`, {
    method: "POST",
    keepalive: true,
    headers: token ? { Authorization: token } : undefined,
  }).catch(() => {});
}

// ── The creator's own posts ─────────────────────────────────────────────────

export const listPosts = (token: string, status: PostStatus, page = 1) =>
  call<StudioList>(`/api/v1/posts?status=${status}&page=${page}`, { token });

/** The creator's own posts by code (their page's tiles carry no ids or numbers). */
export const lookupPosts = (token: string, codes: string[]) =>
  call<{ posts: StudioPost[]; counts: Record<PostStatus, number>; currency: string }>(
    `/api/v1/posts/lookup?codes=${encodeURIComponent(codes.join(","))}`,
    { token },
  );

export const getPost = (token: string, id: number) => call<{ post: StudioPost }>(`/api/v1/posts/${id}`, { token }).then((r) => r.post);

/** The calendar (Phase 6): what went out, and what's waiting, from `from` up to `to`. */
export const fetchCalendar = (token: string, from: Date, to: Date, { signal }: { signal?: AbortSignal } = {}) =>
  call<CalendarRange>(
    `/api/v1/posts/calendar?from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}`,
    { token, signal },
  );

export const createPost = (token: string, body: ComposeRequest) =>
  call<{ post: StudioPost }>("/api/v1/posts", { token, method: "POST", body: json(body) }).then((r) => r.post);

export const updatePost = (token: string, id: number, body: ComposeRequest) =>
  call<{ post: StudioPost }>(`/api/v1/posts/${id}`, { token, method: "PATCH", body: json(body) }).then((r) => r.post);

export const deletePost = (token: string, id: number) => call<void>(`/api/v1/posts/${id}`, { token, method: "DELETE" });

export const describePhotos = (token: string, photoIds: number[]) =>
  call<{ alt_texts: Record<string, string>; subjects?: Record<string, string>; available: boolean }>("/api/v1/posts/describe", {
    token,
    method: "POST",
    body: json({ photo_ids: photoIds }),
  });

export const suggestCaption = (token: string, photoIds: number[], notes: string, signal?: AbortSignal) =>
  call<{ caption: string; tags: string[]; ai: { remaining: number; limit: number } }>("/api/v1/posts/caption", {
    token, signal,
    method: "POST",
    body: json({ photo_ids: photoIds, notes }),
  });

// ── Highlights ──────────────────────────────────────────────────────────────

export const listCollections = (token: string) =>
  call<{ collections: StudioCollection[] }>("/api/v1/collections", { token }).then((r) => r.collections);

export const saveCollection = (
  token: string,
  id: number | null,
  body: Partial<{ title: string; post_ids: number[]; cover_photo_id: number | null }>,
) =>
  call<{ collection: StudioCollection }>(id ? `/api/v1/collections/${id}` : "/api/v1/collections", {
    token,
    method: id ? "PATCH" : "POST",
    body: json(body),
  }).then((r) => r.collection);

export const deleteCollection = (token: string, id: number) => call<void>(`/api/v1/collections/${id}`, { token, method: "DELETE" });

// ── Photos ──────────────────────────────────────────────────────────────────

type UploadTarget = { url: string; method: string; headers: Record<string, string> };

const ACCEPTED = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/heic", "image/heif"];
export const PHOTO_ACCEPT = ACCEPTED.join(",");
export const MAX_PHOTO_BYTES = 25 * 1024 * 1024;

export function mediaUrl(url: string) {
  return url.startsWith("/media-dev/") ? API_URL + url : url;
}

// Idempotent. If the confirmation response is lost we can retry just this
// step without transferring the file again.
export async function completeUpload(token: string, id: number, signal?: AbortSignal) {
  return (await call<{ media: MediaPhoto }>(`/api/v1/media/${id}/complete`, { token, method: "POST", signal })).media;
}

/**
 * Uploads one photo and waits until its sizes are made: ask for a place, put
 * the file there (straight to S3 in production), say it arrived, then poll.
 * `onProgress` gets 0..1 while uploading; `onStart` the new photo's id.
 */
export async function uploadPhoto(
  token: string,
  file: File,
  { onProgress, onStart, onTransferred, allowVideo, signal }: {
    onProgress?: (fraction: number) => void;
    onStart?: (photo: MediaPhoto) => void;
    onTransferred?: () => void;
    allowVideo?: boolean;
    signal?: AbortSignal;
  } = {},
): Promise<MediaPhoto> {
  const type = (file.type || "").toLowerCase();
  const video = allowVideo && type === VIDEO_ACCEPT;
  if (!video && !ACCEPTED.includes(type)) throw new PostApiError(allowVideo ? "Choose an MP4 or a photo." : "Photos can be JPEG, PNG, WebP, GIF or HEIC.", 422);
  if (video && file.size > MAX_VIDEO_BYTES) throw new PostApiError("Videos can be up to 100 MB.", 413);
  if (!video && file.size > MAX_PHOTO_BYTES) throw new PostApiError("Photos can be up to 25 MB.", 413);

  const started = await call<{ media: MediaPhoto; upload: UploadTarget }>("/api/v1/media", {
    token,
    method: "POST",
    signal,
    body: json({ content_type: type, byte_size: file.size }),
  });
  onStart?.(started.media);
  const target = started.upload.url.startsWith("/") ? `${API_URL}${started.upload.url}` : started.upload.url;
  await putFile(target, started.upload.method, started.upload.headers, file, onProgress, signal);
  onTransferred?.();
  let media = await completeUpload(token, started.media.id, signal);
  // The composer follows video processing and review across draft saves.
  if (video) return media;
  for (let attempt = 0; attempt < 90 && (media.status === "uploaded" || media.status === "processing"); attempt += 1) {
    await new Promise((resolve) => window.setTimeout(resolve, attempt < 10 ? 700 : 1500));
    media = (await call<{ media: MediaPhoto }>(`/api/v1/media/${started.media.id}`, { token, signal })).media;
  }
  return media;
}

function putFile(
  url: string,
  method: string,
  headers: Record<string, string>,
  file: File,
  onProgress?: (fraction: number) => void,
  signal?: AbortSignal,
): Promise<void> {
  return new Promise((resolve, reject) => {
    signal?.throwIfAborted();
    const request = new XMLHttpRequest();
    request.open(method || "PUT", url);
    Object.entries(headers || {}).forEach(([name, value]) => request.setRequestHeader(name, value));
    const abort = () => request.abort();
    signal?.addEventListener("abort", abort, { once: true });
    request.onabort = () => reject(new PostApiError("Upload interrupted. Try again.", 0));
    // Allow slow connections, but recover if the transfer stops making progress.
    let idle: number;
    const resetIdle = () => {
      if (file.type !== VIDEO_ACCEPT) return;
      window.clearTimeout(idle);
      idle = window.setTimeout(abort, 60_000);
    };
    request.onloadend = () => {
      window.clearTimeout(idle);
      signal?.removeEventListener("abort", abort);
    };
    resetIdle();
    request.upload.onprogress = (event) => {
      resetIdle();
      if (event.lengthComputable) onProgress?.(event.loaded / event.total);
    };
    request.onload = () =>
      request.status >= 200 && request.status < 300
        ? resolve()
        : reject(new PostApiError("The file didn't upload. Try again.", request.status));
    request.onerror = () => reject(new PostApiError("The file didn't upload. Check your connection.", 0));
    request.send(file);
  });
}

// ── Staff: photos the moderation check held back ────────────────────────────

export type HeldPhoto = {
  kind?: "image" | "video";
  id: number;
  status: string;
  manual_review: boolean;
  flagged: boolean;
  review_token?: string;
  preview: string | null;
  labels: { name: string; parent?: string; confidence: number }[];
  creator: { handle: string; href: string } | null;
  in_post: boolean;
  held_at: string | null;
};

export const fetchHeldPhotos = (token: string) =>
  call<{ photos: HeldPhoto[]; held: number }>("/api/v1/admin/held_photos", { token });

export const previewHeldPhoto = (token: string, id: number) =>
  call<{ photo: HeldPhoto }>(`/api/v1/admin/held_photos/${id}`, { token, cache: "no-store" }).then((r) => r.photo);

export type PhotoDecision = "allow" | "remove" | "escalate";
export const decideHeldPhoto = (token: string, id: number, decision: PhotoDecision, reviewToken?: string) =>
  call<{ photo: HeldPhoto }>(`/api/v1/admin/held_photos/${id}`, {
    token, method: "PATCH", body: json({ decision, review_token: reviewToken }),
  });

export const getPhoto = (token: string, id: number) => call<{ media: MediaPhoto }>(`/api/v1/media/${id}`, { token }).then((r) => r.media);

export const updatePhoto = (token: string, id: number, body: Partial<{ focal_x: number; focal_y: number; alt_text: string }>) =>
  call<{ media: MediaPhoto }>(`/api/v1/media/${id}`, { token, method: "PATCH", body: json(body) }).then((r) => r.media);

export const deletePhoto = (token: string, id: number) => call<void>(`/api/v1/media/${id}`, { token, method: "DELETE" });

// ── The page's cover photo ──────────────────────────────────────────────────
// Uploaded like a post's photo (uploadPhoto), then put across the top of the
// page. Moving it within the frame is updatePhoto's focal point.

export type CoverPhotoState = {
  cover_photo: PageCoverPhoto | null;
  cover_media_id: number | null;
  cover_photo_status: CoverPhotoStatus | null;
};

export const setCoverPhoto = (token: string, mediaId: number) =>
  call<CoverPhotoState>("/api/v1/profile/cover", { token, method: "PUT", body: json({ media_id: mediaId }) });

export const removeCoverPhoto = (token: string) => call<CoverPhotoState>("/api/v1/profile/cover", { token, method: "DELETE" });
