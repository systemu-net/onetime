import type { Scene, Template } from "./timeline";
import { blackHole } from "./blackHole";
import logoUrl from "@/assets/brand/thinly-logo.svg";

export const WIDTH = 720;
export const HEIGHT = 1280;
type Context = CanvasRenderingContext2D;
type Picture = HTMLVideoElement | HTMLImageElement | HTMLCanvasElement | OffscreenCanvas;
const logo = new Image();
logo.src = logoUrl;
export const loadArtwork = () => Promise.all([logo.decode(), document.fonts.load('700 56px "Rubik"')]);

// Keep the safe area clear of playback controls and short-form video side rails.
function lines(ctx: Context, title: string, center: boolean, y: number, size: number) {
  const words = title.trim().split(/\s+/);
  let rows: string[];
  do {
    ctx.font = '700 ' + size + 'px Rubik, sans-serif';
    rows = [""];
    for (const word of words) {
      const last = rows.length - 1;
      const next = (rows[last] + " " + word).trim();
      if (rows[last] && ctx.measureText(next).width > 584) rows.push(word);
      else rows[last] = next;
    }
    if (rows.length <= 3) break;
    size -= 4;
  } while (size >= 32);
  ctx.textAlign = center ? "center" : "left";
  ctx.textBaseline = "middle";
  rows.forEach((row, i) => ctx.fillText(row, center ? WIDTH / 2 : 56, y + (i - (rows.length - 1) / 2) * size * 1.09, 584));
}

function promoHeadline(ctx: Context, tagline: string, time: number) {
  const [lead, ...rest] = tagline.split(/(?<=\.)\s+/);
  const settle = (delay: number) => (1 - Math.max(0, Math.min(1, (time - delay) / 4))) ** 3;
  ctx.fillStyle = "#ffac79";
  lines(ctx, lead, true, 221 + 16 * settle(0), 86);
  ctx.fillStyle = "#ffffff";
  lines(ctx, rest.join(" "), true, 337 + 20 * settle(2), 64);
}

function drawQr(ctx: Context, rows: string[], promo: boolean) {
  const scale = Math.floor((promo ? 266 : 316) / (rows.length + 8));
  const side = (rows.length + 8) * scale;
  const x = Math.round((WIDTH - side) / 2);
  const y = promo ? Math.round(716 - side / 2) : 625;
  ctx.fillStyle = "#fff";
  ctx.fillRect(x, y, side, side);
  ctx.fillStyle = "#121216";
  rows.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) {
      if (row[c] === "1") ctx.fillRect(x + (4 + c) * scale, y + (r + 4) * scale, scale, scale);
    }
  });
}

// A low-resolution wash of the same shot behind fitted footage keeps the
// whole landscape frame visible without a full-size blur for every frame.
const backdrop = document.createElement("canvas");
backdrop.width = 12;
backdrop.height = 22;

function media(ctx: Context, image: Picture, scene: Scene, progress: number) {
  const w = image instanceof HTMLVideoElement ? image.videoWidth : image.width;
  const h = image instanceof HTMLVideoElement ? image.videoHeight : image.height;
  if (!w || !h) return;
  const fit = scene.clip?.fit;
  if (fit && scene.clip?.automatic) {
    const back = backdrop.getContext("2d")!;
    back.fillStyle = "#121219";
    back.fillRect(0, 0, backdrop.width, backdrop.height);
    back.drawImage(image, 0, 0, backdrop.width, backdrop.height);
    ctx.save();
    ctx.globalAlpha = 0.48;
    ctx.drawImage(backdrop, 0, 0, WIDTH, HEIGHT);
    ctx.restore();
  }
  const scale = fit ? Math.min(WIDTH / w, HEIGHT / h) :
    Math.max(WIDTH / w, HEIGHT / h) * (scene.clip?.kind === "image" ? 1 + progress * 0.07 : 1);
  ctx.drawImage(image, (WIDTH - scale * w) / 2, (HEIGHT - scale * h) / 2, w * scale, h * scale);
}

// An animated example profile, without fetching any personal media or statistics.
function promoPage(ctx: Context, example: string, focus: number, progress: number) {
  const pull = Math.max(0, (progress - 0.79) / 0.21) ** 2;
  const scale = 0.8 * (1 - pull);
  const enter = (1 - Math.min(1, progress * 5)) ** 2;
  ctx.save();
  ctx.translate(360, 1013 - 399 * pull + 32 * enter);
  ctx.rotate(-0.75 * pull);
  ctx.scale(scale, scale);
  ctx.translate(-270, -216);
  const box = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 18);
    ctx.fill();
  };
  box(10, 14, 540, 432, "#14141a");
  box(0, 0, 540, 432, "#fff");
  ctx.lineWidth = 5;
  ctx.strokeStyle = "#14141a";
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold 32px Rubik, sans-serif";
  ctx.fillStyle = "#17171d";
  ctx.fillText(example, 270, 61, 470);
  const labels = ["My links", "Watch my videos", "Join my membership"];
  labels.forEach((label, i) => {
    const selected = i === focus;
    const y = 115 + i * 100;
    const inset = selected ? -12 * Math.sin(progress * Math.PI) : 30;
    box(inset, y, 540 - inset * 2, 82, selected ? "#692eea" : "#f0ecfa");
    ctx.fillStyle = selected ? "white" : "#252431";
    ctx.fillText(label, 270, y + 41);
  });
  ctx.restore();
}

// Preview and export share a single 720 x 1280 drawing routine.
export function drawFrame(ctx: Context, template: Template, scene: Scene, index: number, time: number, image?: Picture) {
  const { clip, title, ticks } = scene;
  const progress = Math.min(1, time / ticks);
  const enter = (1 - Math.min(time / 3, 1)) ** 3;
  const promo = template.id === "promo";
  const graphic = !clip || clip.kind === "graphic";
  const ink = "#ffffff";
  const accent = promo ? "#ff794e" : "#c0ff71";
  ctx.save();
  ctx.fillStyle = promo && graphic ? "#05040b" : "#121219";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  if (graphic) {
    if (promo) {
      blackHole(ctx, (scene.offset + time) / 10, !clip);
      if (logo.naturalWidth) ctx.drawImage(logo, 230, 64 + 12 * enter, 260, 85);
    } else {
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = [accent, "#ffca52", "#f64b84", "#8957ff", "#34b2fb"][i];
        ctx.fillRect(0, 1120 + i * 30, WIDTH * (0.46 + progress * 0.52) + 45 * i, 32);
      }
      if (logo.naturalWidth) ctx.drawImage(logo, 190, 126 + 25 * enter, 340, 111);
    }
    ctx.fillStyle = ink;
    if (!clip) {
      if (scene.tagline) promoHeadline(ctx, scene.tagline, time);
      else lines(ctx, title, true, (promo ? 295 : 442) + 30 * enter, 69);
      drawQr(ctx, template.qr, promo);
      ctx.fillStyle = ink;
      if (scene.tagline) lines(ctx, title, true, 1028, 40);
      ctx.font = "700 37px Rubik, sans-serif";
      if (promo) ctx.fillStyle = "#ffac79";
      ctx.fillText(template.destination, 360, scene.tagline ? 1128 : 995, 610);
    } else if (promo && template.example) {
      lines(ctx, title, true, 284 + 16 * enter, 66);
      promoPage(ctx, template.example, clip.titleIndex, progress);
    } else {
      ctx.fillStyle = accent;
      ctx.font = "bold 46px monospace";
      ctx.textAlign = "center";
      ctx.fillText(String(index + 1).padStart(2, "0") + " / BUILD LOG", 360, 454);
      ctx.fillStyle = ink;
      lines(ctx, title, true, 682 + 65 * enter, 97);
    }
  } else {
    if (image) media(ctx, image, scene, progress);
    if (title.trim()) {
      const top = clip.top;
      const shadow = ctx.createLinearGradient(0, top ? 0 : HEIGHT, 0, top ? 600 : HEIGHT - 600);
      shadow.addColorStop(0, "#080811ed");
      shadow.addColorStop(0.5, "#080811b5");
      shadow.addColorStop(1, "#08081100");
      ctx.fillStyle = shadow;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      const y = top ? 293 : 960;
      ctx.fillStyle = accent;
      ctx.fillRect(56, y - 151, 78 + 62 * progress, 10);
      ctx.fillStyle = "white";
      lines(ctx, title, false, y + 24 * enter, 67);
    }
    if (promo && logo.naturalWidth) ctx.drawImage(logo, 54, clip.top ? 980 : 90, 202, 66);
    if (clip.automatic) {
      const fade = Math.min(index ? time : ticks, ticks - time);
      if (fade < 1.5) {
        ctx.globalAlpha = Math.max(0, 1 - fade / 1.5);
        ctx.fillStyle = "#121219";
        ctx.fillRect(0, 0, WIDTH, HEIGHT);
      }
    }
  }
  ctx.restore();
}
