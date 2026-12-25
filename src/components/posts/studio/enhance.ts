import { framing, inspect, looks, type Insight, type Look } from "./insight";
import { loadImage } from "./media";

export function sample(source: HTMLImageElement | HTMLVideoElement) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 80;
  const context = canvas.getContext("2d")!;
  context.drawImage(source, 0, 0, 80, 80);
  return inspect(context.getImageData(0, 0, 80, 80).data, 80, 80);
}

function paint(image: HTMLImageElement, info: Insight, look: Look | null, size: number) {
  const box = framing(image.naturalWidth, image.naturalHeight, info, look?.crop ?? 0);
  const scale = Math.min(1, size / Math.max(box.width, box.height));
  const canvas = document.createElement("canvas");
  const w = canvas.width = Math.max(1, Math.round(box.width * scale));
  const h = canvas.height = Math.max(1, Math.round(box.height * scale));
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, box.x, box.y, box.width, box.height, 0, 0, w, h);
  if (look) {
    // Pixel math works even on devices without CanvasRenderingContext2D.filter.
    const frame = ctx.getImageData(0, 0, w, h);
    const p = frame.data;
    for (let i = 0; i < p.length; i += 4) {
      const luma = p[i] * 0.2126 + p[i + 1] * 0.7152 + p[i + 2] * 0.0722;
      const midtones = 1 - ((luma - 128) / 128) ** 2;
      const level = luma + (look.lift + (luma - 128) * look.contrast) * midtones;
      for (let j = i; j < i + 3; j++) p[j] = level + (p[j] - luma) * look.saturation;
    }
    ctx.putImageData(frame, 0, 0);
  }
  return canvas;
}

export async function suggestions(url: string, subject: string, avatar: boolean, signal: AbortSignal) {
  const image = await loadImage(url);
  signal.throwIfAborted();
  if (!image.naturalWidth || image.naturalWidth * image.naturalHeight > 40000000) throw new Error("Photo too large");
  const info = sample(image);
  const variants = [null, ...looks(info, subject, avatar)];
  return variants.map(look => ({
    name: look?.name ?? "Original",
    preview: paint(image, info, look, 480).toDataURL("image/webp", 0.9),
    async makeFile() {
      const full = await loadImage(url);
      const canvas = paint(full, info, look, avatar ? 1024 : 2048);
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/webp", 0.94));
      if (!blob) throw new Error("Couldn't prepare this photo.");
      return new File([blob], blob.type === "image/webp" ? "studio.webp" : "studio.png", { type: blob.type });
    },
  }));
}
