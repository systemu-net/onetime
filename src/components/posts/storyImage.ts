// A story-sized (1080×1920) share image for a post (CREATOR_PAGES.md §2): the
// first photo at the post's focal point, the creator's name and handle, the
// start of the caption and the post's short address. Drawn in the browser.
//
// The photo has to be readable by the canvas: same-origin in development,
// and the media CDN must send CORS headers in production. If it can't be
// read, the image is made without it rather than failing.

type StoryInput = {
  photoUrl: string | null;
  focalX: number;
  focalY: number;
  color: string | null;
  name: string;
  handle: string;
  caption: string | null;
  shortUrl: string;
};

const W = 1080;
const H = 1920;

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      line = candidate;
      continue;
    }
    if (line) lines.push(line);
    line = word;
    if (lines.length === maxLines) break;
  }
  if (line && lines.length < maxLines) lines.push(line);
  if (lines.length === maxLines && words.join(" ").length > lines.join(" ").length) {
    let last = lines[maxLines - 1];
    while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) last = last.slice(0, -1);
    lines[maxLines - 1] = `${last.replace(/\s+\S*$/, "")}…`;
  }
  return lines;
}

/** => a PNG blob, and whether the photo made it in. */
export async function makeStoryImage(input: StoryInput): Promise<{ blob: Blob; withPhoto: boolean }> {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser can't make images.");

  await Promise.all([
    document.fonts?.load("800 64px 'Bricolage Grotesque'"),
    document.fonts?.load("500 40px Inter"),
  ]).catch(() => {});

  const base = input.color || "#2b2b36";
  const background = ctx.createLinearGradient(0, 0, 0, H);
  background.addColorStop(0, base);
  background.addColorStop(1, "#15151b");
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, W, H);

  // The photo, 4:5, cut around its focal point.
  const frame = { x: 90, y: 230, w: 900, h: 1125 };
  const img = input.photoUrl ? await loadImage(input.photoUrl) : null;
  let withPhoto = false;
  ctx.save();
  roundedRect(ctx, frame.x, frame.y, frame.w, frame.h, 44);
  ctx.clip();
  if (img) {
    const scale = Math.max(frame.w / img.naturalWidth, frame.h / img.naturalHeight);
    const sw = frame.w / scale;
    const sh = frame.h / scale;
    const sx = Math.min(Math.max(img.naturalWidth * input.focalX - sw / 2, 0), img.naturalWidth - sw);
    const sy = Math.min(Math.max(img.naturalHeight * input.focalY - sh / 2, 0), img.naturalHeight - sh);
    ctx.drawImage(img, sx, sy, sw, sh, frame.x, frame.y, frame.w, frame.h);
    withPhoto = true;
  } else {
    ctx.fillStyle = "rgba(255,255,255,0.08)";
    ctx.fillRect(frame.x, frame.y, frame.w, frame.h);
    if (input.caption) {
      ctx.fillStyle = "#ffffff";
      ctx.font = "800 64px 'Bricolage Grotesque', sans-serif";
      const lines = wrap(ctx, input.caption, frame.w - 120, 11);
      const start = frame.y + (frame.h - lines.length * 84) / 2 + 64;
      lines.forEach((line, i) => ctx.fillText(line, frame.x + 60, start + i * 84, frame.w - 120));
    }
  }
  ctx.restore();

  ctx.fillStyle = "#ffffff";
  ctx.textBaseline = "alphabetic";
  ctx.font = "800 64px 'Bricolage Grotesque', 'Inter', sans-serif";
  ctx.fillText(wrap(ctx, input.name, 900, 1)[0] ?? "", 90, 150);
  ctx.font = "500 36px Inter, system-ui, sans-serif";
  ctx.fillStyle = "rgba(255,255,255,0.72)";
  ctx.fillText(`@${input.handle}`, 92, 200);

  if (img && input.caption) {
    ctx.font = "500 40px Inter, system-ui, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    wrap(ctx, input.caption.replace(/\s+/g, " "), 900, 3).forEach((line, i) => ctx.fillText(line, 90, 1450 + i * 56));
  }

  // The address people type or tap.
  const pill = { x: 90, y: 1690, w: 900, h: 120 };
  ctx.fillStyle = "#ffffff";
  roundedRect(ctx, pill.x, pill.y, pill.w, pill.h, 60);
  ctx.fill();
  ctx.fillStyle = "#15151b";
  ctx.font = "700 44px Inter, system-ui, sans-serif";
  const address = input.shortUrl.replace(/^https?:\/\//, "");
  const width = ctx.measureText(address).width;
  ctx.fillText(address, pill.x + (pill.w - width) / 2, pill.y + 76);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("The image couldn't be made.");
  return { blob, withPhoto };
}

export function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}
