export const VIDEO_ACCEPT = "video/mp4";
export const MAX_VIDEO_BYTES = 100 * 1024 * 1024;
export const MAX_VIDEO_SECONDS = 90;

export function videoSelectionError(files: File[], enabled: boolean, existing: number, hasVideo: boolean) {
  const video = files.find((file) => file.type === VIDEO_ACCEPT);
  if (video && !enabled) return "Video uploads are unavailable.";
  if (hasVideo || (video && (files.length !== 1 || existing))) return "Choose one video or up to ten photos.";
  if (video && video.size > MAX_VIDEO_BYTES) return "Videos can be up to 100 MB.";
  return null;
}

// The review dialog checks one preview across all attempts to watch it.
export function watchedThrough({ played, duration }: Pick<HTMLVideoElement, "played" | "duration">, fraction = 0.95) {
  let viewed = 0;
  for (let i = 0; i < played.length; i++) viewed += played.end(i) - played.start(i);
  return Number.isFinite(duration) && duration > 0 && viewed >= duration * fraction;
}

// HTMLMediaElement.played spans the lifetime of the source. Analytics needs
// just the continuous stretches watched under a single playback ID.
export function playbackCoverage(start: number) {
  const ranges = [{ start, end: start }];
  return {
    seek(position: number) {
      ranges.push({ start: position, end: position });
    },
    progress(position: number) {
      const current = ranges[ranges.length - 1];
      current.end = Math.max(current.end, position);
    },
    complete(duration: number) {
      if (!Number.isFinite(duration) || duration <= 0) return false;
      let covered = 0;
      let until = 0;
      for (const range of ranges.slice().sort((a, b) => a.start - b.start)) {
        covered += Math.max(0, range.end - Math.max(until, range.start));
        until = Math.max(until, range.end);
      }
      return covered >= duration * 0.95;
    },
  };
}

export function videoDurationLabel(seconds: number) {
  if (!Number.isFinite(seconds) || seconds <= 0) return null;
  const total = Math.ceil(seconds);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

export function videoLengthError(seconds: number) {
  return Number.isFinite(seconds) && seconds > MAX_VIDEO_SECONDS
    ? `Trim this video to ${MAX_VIDEO_SECONDS} seconds or less, then choose it again.`
    : null;
}

// Metadata is a fast local check. Leave unsupported codecs and unknown
// durations to the server, which always validates the original file.
export function checkVideoLength(url: string, signal: AbortSignal): Promise<string | null> {
  return new Promise((resolve) => {
    const probe = document.createElement("video");
    const done = () => {
      window.clearTimeout(timer);
      signal.removeEventListener("abort", done);
      probe.onloadedmetadata = probe.onerror = null;
      const seconds = probe.duration;
      probe.removeAttribute("src");
      probe.load();
      resolve(videoLengthError(seconds));
    };
    const timer = window.setTimeout(done, 3000);
    signal.addEventListener("abort", done, { once: true });
    probe.preload = "metadata";
    probe.onloadedmetadata = probe.onerror = done;
    probe.src = url;
  });
}

export function videoRetryStep(status: number, transferred: boolean) {
  if (status === 0 || status === 408 || status === 429 || status >= 500) {
    return transferred ? "confirm" : "transfer";
  }
}
