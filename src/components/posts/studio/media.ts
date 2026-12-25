import { MIN_TICKS, STILL_LIMIT, type Clip } from "./timeline";

export async function loadImage(url: string) {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

export async function importClip(file: File, url: string, titleIndex: number,
  analyze?: (source: HTMLVideoElement | HTMLImageElement, limit: number) => Promise<void>): Promise<Clip> {
  const video = file.type === "video/mp4";
  const still = document.createElement("canvas");
  const context = still.getContext("2d")!;
  let limit = STILL_LIMIT;
  if (video) {
    const el = document.createElement("video");
    el.muted = true;
    el.playsInline = true;
    el.preload = "auto";
    try {
      await new Promise<void>((resolve, reject) => {
        const timeout = window.setTimeout(reject, 15000);
        el.onloadeddata = () => { clearTimeout(timeout); resolve(); };
        el.onerror = () => { clearTimeout(timeout); reject(); };
        el.src = url;
      });
      limit = Math.floor(el.duration * 10);
      if (!el.videoWidth || !el.videoHeight || !Number.isFinite(limit) || limit < MIN_TICKS || limit > 6000 || el.videoWidth * el.videoHeight > 4096 * 2160) {
        throw new Error("Choose a video between 0.5 seconds and 10 minutes, up to 4K.");
      }
      await analyze?.(el, limit);
      still.width = 144;
      still.height = Math.min(320, Math.round(144 * el.videoHeight / el.videoWidth));
      context.drawImage(el, 0, 0, still.width, still.height);
    } finally {
      el.removeAttribute("src");
      el.load();
    }
  } else {
    const image = await loadImage(url);
    if (image.width * image.height > 40000000) throw new Error("Use a photo under 40 megapixels.");
    await analyze?.(image, limit);
    still.width = 144;
    still.height = Math.min(320, Math.round(144 * image.height / image.width));
    context.drawImage(image, 0, 0, still.width, still.height);
  }
  return {
    kind: video ? "video" : "image", titleIndex, id: url, file, url, thumbnail: still.toDataURL("image/jpeg", 0.75),
    limit, start: 0, end: video ? Math.min(60, limit) : 30,
    muted: !video, fit: still.width > still.height, top: false,
  };
}
