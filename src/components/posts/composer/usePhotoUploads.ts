// The composer's photos: each one starts uploading the moment it's added, is
// shown at once from the file itself, and swaps to the server's upright,
// location-free version when that's ready (CREATOR_PAGES.md §2 and §9).
import { completeUpload, deletePhoto, getPhoto, PostApiError, updatePhoto, uploadPhoto } from "@/apis/posts";
import type { MediaPhoto } from "@/types/posts";
import { useCallback, useEffect, useRef, useState } from "react";
import { checkVideoLength, VIDEO_ACCEPT, videoRetryStep, videoSelectionError } from "../video";

export const MAX_PHOTOS = 10;

export type ComposerPhoto = {
  video?: boolean;
  file?: File;
  subject?: string;
  studioExport?: boolean;
  /** Local undo for Studio replacements. Never included in a post payload. */
  originals?: ComposerPhoto[];
  retry?: "transfer" | "confirm";
  checkingLength?: boolean;
  reconnecting?: boolean;
  key: string;
  previewUrl: string | null;
  media: MediaPhoto | null;
  progress: number;
  error: string | null;
  altText: string;
  /** The alt text is still the suggestion, untouched by the creator. */
  altSuggested: boolean;
  /** Already part of the saved post (editing), so it isn't deleted on cancel. */
  attached: boolean;
};

let counter = 0;
const nextKey = () => `p${Date.now().toString(36)}${(counter += 1)}`;

function localPhoto(file: File): ComposerPhoto {
  const video = file.type === VIDEO_ACCEPT;
  return {
    video, file, checkingLength: video, key: nextKey(),
    previewUrl: video || /image\/(jpeg|png|webp|gif)/.test(file.type) ? URL.createObjectURL(file) : null,
    media: null, progress: 0, error: null, altText: "", altSuggested: false, attached: false,
  };
}

function withOriginals(list: ComposerPhoto[]): ComposerPhoto[] {
  return list.flatMap(photo => photo.originals ? [photo, ...withOriginals(photo.originals)] : [photo]);
}

export function photoState(photo: ComposerPhoto): "uploading" | "preparing" | "ready" | "held" | "failed" {
  if (photo.error || photo.media?.status === "failed") return "failed";
  if (!photo.media || photo.media.status === "uploading") return "uploading";
  if (photo.media.status === "held") return "held";
  return photo.media.status === "ready" ? "ready" : "preparing";
}

export function photoSrc(photo: ComposerPhoto, size: "w320" | "w640" | "w1080" | "grid" = "w640"): string | null {
  const urls = photo.media?.urls ?? {};
  return urls[size] || urls.w640 || urls.w1080 || urls.w320 || (photo.video ? null : photo.previewUrl);
}

export function usePhotoUploads(token: string, allowVideo = false) {
  const [photos, setPhotos] = useState<ComposerPhoto[]>([]);
  const uploads = useRef(new Map<string, AbortController>());
  const focalTimers = useRef(new Map<string, number>());
  const live = useRef(photos);
  live.current = photos;

  const patch = useCallback((key: string, change: Partial<ComposerPhoto> | ((p: ComposerPhoto) => Partial<ComposerPhoto>)) => {
    setPhotos((list) => list.map((p) => (p.key === key ? { ...p, ...(typeof change === "function" ? change(p) : change) } : p)));
  }, []);

  const clip = photos[0]?.video ? photos[0] : null;
  const key = clip?.key;
  const id = clip?.media?.id;
  const status = clip?.media?.status;
  useEffect(() => {
    if (!key || !id || !status || !["uploaded", "processing", "held"].includes(status)) return;
    let stopped = false;
    let reconnecting = false;
    let timer: number;
    const refresh = async () => {
      try {
        const media = await getPhoto(token, id);
        if (!stopped && (media.status !== status || reconnecting)) {
          patch(key, { media, reconnecting: false });
          reconnecting = false;
          if (media.status !== status) return;
        }
      } catch (err) {
        if (err instanceof PostApiError && [401, 403, 404].includes(err.status)) {
          if (!stopped) patch(key, { error: err.message, reconnecting: false });
          return;
        }
        if (!stopped && !reconnecting) {
          reconnecting = true;
          patch(key, { reconnecting });
        }
      }
      if (!stopped) timer = window.setTimeout(refresh, status === "held" ? 30000 : 3000);
    };
    timer = window.setTimeout(refresh, status === "held" ? 30000 : 1500);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
  }, [id, key, status, token, patch]);

  const start = useCallback(async (item: ComposerPhoto, file: File) => {
    const { key } = item;
    if (uploads.current.has(key)) return;
    const controller = new AbortController();
    const { signal } = controller;
    uploads.current.set(key, controller);
    let transferred = item.retry === "confirm";
    try {
      if (item.retry) {
        patch(key, { retry: undefined, error: null, ...(!transferred && { media: null, progress: 0 }) });
        if (!transferred && item.media && !item.attached) deletePhoto(token, item.media.id).catch(() => {});
      } else if (item.video && item.previewUrl) {
        const error = await checkVideoLength(item.previewUrl, signal);
        if (signal.aborted) return;
        patch(key, { checkingLength: false, error });
        if (error) return;
      }
      const media = transferred && item.media
        ? await completeUpload(token, item.media.id, signal)
        : await uploadPhoto(token, file, {
            allowVideo, signal,
            onStart: (media) => patch(key, { media }),
            onProgress: (progress) => patch(key, { progress }),
            onTransferred: () => {
              transferred = true;
              patch(key, { progress: 1 });
            },
          });
      if (!signal.aborted) patch(key, {
        media, progress: 1,
        error: media.status === "failed" ? media.error || (item.video ? "This video couldn't be used." : "This photo couldn't be used.") : null,
      });
    } catch (err) {
      if (signal.aborted) return;
      patch(key, {
        error: err instanceof PostApiError ? err.message : (item.video ? "The video didn't upload." : "The photo didn't upload."),
        retry: item.video && err instanceof PostApiError ? videoRetryStep(err.status, transferred) : undefined,
      });
    } finally {
      uploads.current.delete(key);
    }
  }, [allowVideo, patch, token]);

  const retry = useCallback((item: ComposerPhoto) => {
    if (item.retry && item.file) void start(item, item.file);
  }, [start]);

  const add = useCallback(
    (files: FileList | File[], studioExport = false) => {
      const error = videoSelectionError(Array.from(files), allowVideo, live.current.length, live.current.some((p) => p.video));
      if (error) return error;
      const room = MAX_PHOTOS - live.current.length;
      const picked = Array.from(files).slice(0, Math.max(0, room));
      const items = picked.map(file => ({ ...localPhoto(file), studioExport }));
      setPhotos((list) => [...list, ...items]);
      items.forEach((item, index) => void start(item, picked[index]));
      return picked.length < files.length ? `A post can have up to ${MAX_PHOTOS} photos.` : null;
    },
    [start, allowVideo],
  );

  const release = useCallback((photo: ComposerPhoto) => {
    uploads.current.get(photo.key)?.abort();
    window.clearTimeout(focalTimers.current.get(photo.key));
    if (photo.previewUrl) URL.revokeObjectURL(photo.previewUrl);
    if (photo.media && !photo.attached) deletePhoto(token, photo.media.id).catch(() => {});
  }, [token]);

  const remove = useCallback((key: string, restore = false) => {
    const item = live.current.find(p => p.key === key);
    if (!item) return;
    (restore ? [item] : withOriginals([item])).forEach(release);
    setPhotos(list => list.flatMap(p => p.key !== key ? [p] : restore ? p.originals ?? [] : []));
  }, [release]);

  const replaceMedia = (file: File, sourceKeys: string[]) => {
    const originals = live.current.filter(p => sourceKeys.includes(p.key));
    const item = localPhoto(file);
    if (originals.length !== sourceKeys.length || originals.some(p => photoState(p) !== "ready" || p.attached) ||
        (item.video ? !allowVideo || originals.length !== live.current.length : originals.length !== 1)) {
      if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
      return "Selection changed. Try again.";
    }
    item.originals = originals;
    if (!item.video && !originals[0].altSuggested) item.altText = originals[0].altText;
    setPhotos(list => item.video ? [item] : list.map(p => p.key === sourceKeys[0] ? item : p));
    void start(item, file);
  };

  const setSubject = useCallback((key: string, subject: string) => patch(key, { subject }), [patch]);

  const move = useCallback((from: number, to: number) => {
    setPhotos((list) => {
      if (to < 0 || to >= list.length || from === to) return list;
      const next = [...list];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
  }, []);

  const setAlt = useCallback((key: string, altText: string, suggested = false) =>
    patch(key, p => suggested && p.altText && !p.altSuggested ? {} : { altText, altSuggested: suggested }), [patch]);

  // Moving the focal point re-cuts the grid tile on the server; wait for the
  // creator to stop clicking first.
  const setFocal = useCallback(
    (key: string, focalX: number, focalY: number) => {
      patch(key, (p) => (p.media ? { media: { ...p.media, focal_x: focalX, focal_y: focalY } } : {}));
      const photo = live.current.find((p) => p.key === key);
      if (!photo?.media) return;
      const id = photo.media.id;
      window.clearTimeout(focalTimers.current.get(key));
      focalTimers.current.set(
        key,
        window.setTimeout(() => {
          updatePhoto(token, id, { focal_x: focalX, focal_y: focalY })
            .then((media) => patch(key, (p) => ({ media: { ...media, focal_x: p.media?.focal_x ?? media.focal_x, focal_y: p.media?.focal_y ?? media.focal_y } })))
            .catch(() => {});
        }, 500),
      );
    },
    [token, patch],
  );

  const load = useCallback((media: MediaPhoto[]) => {
    setPhotos(
      media.map((m) => ({
        video: m.kind === "video",
        key: nextKey(),
        previewUrl: null,
        media: m,
        progress: 1,
        error: null,
        altText: m.alt_text ?? "",
        altSuggested: false,
        attached: true,
      })),
    );
  }, []);

  /** Photos uploaded here but never posted: delete them on the way out. */
  const discardUnposted = useCallback(() => {
    withOriginals(live.current).forEach(release);
  }, [release]);

  const discardReplaced = () => live.current.forEach(p => withOriginals(p.originals ?? []).forEach(release));

  useEffect(
    () => () => {
      uploads.current.forEach((controller) => controller.abort());
      withOriginals(live.current).forEach((p) => p.previewUrl && URL.revokeObjectURL(p.previewUrl));
      focalTimers.current.forEach((timer) => window.clearTimeout(timer));
    },
    [],
  );

  return { photos, add, retry, remove, move, setAlt, setSubject, setFocal, load, discardUnposted, replaceMedia, discardReplaced };
}
