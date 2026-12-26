import { framing, inspect, type Insight } from "./insight";
import { applyLook, looks, type Look } from "./photoLooks";
import { loadImage } from "./media";

export function sample(source: HTMLImageElement | HTMLVideoElement) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 80;
  const context = canvas.getContext("2d")!;
  context.drawImage(source, 0, 0, 80, 80);
  return inspect(context.getImageData(0, 0, 80, 80).data, 80, 80);
}

function paint(image: HTMLImageElement, info: Insight, look: Look | null, size: number, strength = 100) {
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
    applyLook(frame.data, look, strength);
    ctx.putImageData(frame, 0, 0);
  }
  return canvas;
}

export async function suggestions(url: string, avatar: boolean, signal: AbortSignal) {
  const image = await loadImage(url);
  signal.throwIfAborted();
  if (!image.naturalWidth || image.naturalWidth * image.naturalHeight > 40000000) throw new Error("Photo too large");
  const info = sample(image);
  const original = paint(image, info, null, avatar ? 480 : 720);
  const samplePixels = original.getContext("2d")!.getImageData(0, 0, original.width, original.height);
  const variants = [null, ...looks(info, avatar)];
  const choices = variants.map(look => ({
    name: look?.name ?? "Original",
    preview: !look ? original : look.crop ? paint(image, info, look, 480) : gradePreview(samplePixels, look),
    async makeComparison(strength: number) {
      if (!look) throw new Error("Select a look");
      const source = paint(await loadImage(url), info, null, 1350);
      return comparisonFile(source, look, strength);
    },
    async makeFile(strength = 100) {
      const full = await loadImage(url);
      const canvas = paint(full, info, look, avatar ? 1024 : 2048, strength);
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/webp", 0.94));
      if (!blob) throw new Error("Couldn't prepare this photo.");
      return new File([blob], blob.type === "image/webp" ? "studio.webp" : "studio.png", { type: blob.type });
    },
  }));
  return { info, choices };
}

// Downsample a large source just once per photo, then grade copies of the
// original thumbnail so every post preview starts with identical framing.
function gradePreview(original: ImageData, look: Look) {
  const canvas = document.createElement("canvas");
  canvas.width = original.width;
  canvas.height = original.height;
  const pixels = new ImageData(original.data.slice(), original.width, original.height);
  applyLook(pixels.data, look, 100);
  canvas.getContext("2d")!.putImageData(pixels, 0, 0);
  return canvas;
}

// Blend the two cached previews without doubling the opacity of transparent
// PNGs. No full-size encode or pixel pass while the creator drags the slider.
export function mixPreview(canvas: HTMLCanvasElement, original: HTMLCanvasElement, edited: HTMLCanvasElement, strength: number) {
  if (canvas.width !== edited.width) canvas.width = edited.width;
  if (canvas.height !== edited.height) canvas.height = edited.height;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.globalCompositeOperation = "source-over";
  if (strength < 100) {
    ctx.globalAlpha = 1 - strength / 100;
    ctx.drawImage(original, 0, 0);
    ctx.globalCompositeOperation = "lighter";
  }
  ctx.globalAlpha = strength / 100;
  ctx.drawImage(edited, 0, 0);
}

// A separate keepsake for sharing. Never add the divider or branding to a post.
async function comparisonFile(original: HTMLCanvasElement, look: Look, strength: number) {
  const { name } = look;
  const canvas = document.createElement("canvas");
  const width = canvas.width = 1080;
  const scale = Math.min(width / original.width, 1350 / original.height);
  const w = Math.round(original.width * scale), h = Math.round(original.height * scale);
  const x = (width - w) / 2;
  canvas.height = h + 120;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#15151b";
  ctx.fillRect(0, 0, width, canvas.height);
  const half = Math.floor(original.width / 2);
  const source = original.getContext("2d")!;
  const pixels = source.getImageData(half, 0, original.width - half, original.height);
  applyLook(pixels.data, look, strength);
  source.putImageData(pixels, half, 0);
  ctx.drawImage(original, x, 0, w, h);
  ctx.fillStyle = "white";
  ctx.fillRect(width / 2 - 2, 0, 4, h);
  ctx.font = "600 36px sans-serif";
  ctx.fillText("Original", 40, h + 74);
  ctx.textAlign = "right";
  ctx.fillText(name + " / " + strength + "%", width - 40, h + 74);
  ctx.textAlign = "center";
  ctx.font = "bold 50px sans-serif";
  ctx.fillStyle = "#c9afff";
  ctx.fillText("thin.ly", width / 2, h + 76);
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/jpeg", 0.95));
  if (!blob) throw new Error("Couldn't make comparison");
  return new File([blob], "thinly-" + name.toLowerCase() + ".jpg", { type: blob.type });
}
