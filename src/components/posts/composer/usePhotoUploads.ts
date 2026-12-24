// The composer's photos: each one starts uploading the moment it's added, is
// shown at once from the file itself, and swaps to the server's upright,
// location-free version when that's ready (CREATOR_PAGES.md §2 and §9).
import { deletePhoto, getPhoto, PostApiError, updatePhoto, uploadPhoto } from "@/apis/posts";
import type { MediaPhoto } from "@/types/posts";
import { useCallback, useEffect, useRef, useState } from "react";
import { VIDEO_ACCEPT, videoSelectionError } from "../video";

export const MAX_PHOTOS = 10;

export type ComposerPhoto = {
  video?: boolean;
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

export function photoState(photo: ComposerPhoto): "uploading" | "preparing" | "ready" | "held" | "failed" {
  if (photo.error || photo.media?.status === "failed") return "failed";
  if (!photo.media || photo.media.status === "uploading") return "uploading";
  if (photo.media.status === "held") return "held";
  return photo.media.status === "ready" ? "ready" : "preparing";
}

export function photoSrc(photo: ComposerPhoto, size: "w320" | "w640" | "w1080" | "grid" = "w640"): string | null {
  const urls = photo.media?.urls ?? {};
  return urls[size] || urls.w640 || urls.w1080 || urls.w320 || photo.previewUrl;
}

export function usePhotoUploads(token: string, allowVideo = false) {
  const [photos, setPhotos] = useState<ComposerPhoto[]>([]);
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
    let timer: number;
    const refresh = async () => {
      try {
        const media = await getPhoto(token, id);
        if (!stopped && media.status !== status) {
          patch(key, { media });
          return;
        }
      } catch (err) {
        if (err instanceof PostApiError && [401, 403, 404].includes(err.status)) {
          if (!stopped) patch(key, { error: err.message });
          return;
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

  const add = useCallback(
    (files: FileList | File[]) => {
      const error = videoSelectionError(Array.from(files), allowVideo, live.current.length, live.current.some((p) => p.video));
      if (error) return error;
      const room = MAX_PHOTOS - live.current.length;
      const picked = Array.from(files).slice(0, Math.max(0, room));
      const items = picked.map<ComposerPhoto>((file) => ({
        video: file.type === VIDEO_ACCEPT,
        key: nextKey(),
        previewUrl: /image\/(jpeg|png|webp|gif)/.test(file.type) ? URL.createObjectURL(file) : null,
        media: null,
        progress: 0,
        error: null,
        altText: "",
        altSuggested: false,
        attached: false,
      }));
      setPhotos((list) => [...list, ...items]);
      items.forEach((item, index) => {
        uploadPhoto(token, picked[index], {
          allowVideo,
          onStart: (media) => patch(item.key, { media }),
          onProgress: (fraction) => patch(item.key, { progress: fraction }),
        })
          .then((media) =>
            patch(item.key, (p) => ({
              media,
              progress: 1,
              error: media.status === "failed" ? media.error || "This photo couldn't be used." : null,
              // Keep anything typed while it was uploading.
              altText: p.altText,
            })),
          )
          .catch((err: unknown) => patch(item.key, { error: err instanceof PostApiError ? err.message : "The photo didn't upload." }));
      });
      return picked.length < files.length ? `A post can have up to ${MAX_PHOTOS} photos.` : null;
    },
    [token, patch, allowVideo],
  );

  const remove = useCallback(
    (key: string) => {
      const photo = live.current.find((p) => p.key === key);
      if (photo?.previewUrl) URL.revokeObjectURL(photo.previewUrl);
      if (photo?.media && !photo.attached) deletePhoto(token, photo.media.id).catch(() => {});
      setPhotos((list) => list.filter((p) => p.key !== key));
    },
    [token],
  );

  const move = useCallback((from: number, to: number) => {
    setPhotos((list) => {
      if (to < 0 || to >= list.length || from === to) return list;
      const next = [...list];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
  }, []);

  const setAlt = useCallback((key: string, altText: string, suggested = false) => patch(key, { altText, altSuggested: suggested }), [patch]);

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
    live.current.forEach((p) => {
      if (p.media && !p.attached) deletePhoto(token, p.media.id).catch(() => {});
    });
  }, [token]);

  useEffect(
    () => () => {
      live.current.forEach((p) => p.previewUrl && URL.revokeObjectURL(p.previewUrl));
      focalTimers.current.forEach((timer) => window.clearTimeout(timer));
    },
    [],
  );

  return { photos, add, remove, move, setAlt, setFocal, load, discardUnposted };
}
