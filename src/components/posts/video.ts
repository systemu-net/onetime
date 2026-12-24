export const VIDEO_ACCEPT = "video/mp4";
export const MAX_VIDEO_BYTES = 100 * 1024 * 1024;

export function videoSelectionError(files: File[], enabled: boolean, existing: number, hasVideo: boolean) {
  const video = files.find((file) => file.type === VIDEO_ACCEPT);
  if (video && !enabled) return "Video uploads are unavailable.";
  if (hasVideo || (video && (files.length !== 1 || existing))) return "Choose one video or up to ten photos.";
  if (video && video.size > MAX_VIDEO_BYTES) return "Videos can be up to 100 MB.";
  return null;
}

// TimeRanges excludes skipped intervals and counts replayed portions only once.
export function watchedThrough({ played, duration }: Pick<HTMLVideoElement, "played" | "duration">, fraction = 0.95) {
  let viewed = 0;
  for (let i = 0; i < played.length; i++) viewed += played.end(i) - played.start(i);
  return Number.isFinite(duration) && duration > 0 && viewed >= duration * fraction;
}
