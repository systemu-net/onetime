import type { Clip, StudioConfig } from "./timeline";

export type Insight = { light: number; contrast: number; color: number; focusX: number; focusY: number; detail: number };
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));

// Work on a small sample. Weight detail near the center more heavily than
// edges, so a border or a timestamp doesn't usually pull a crop to the side.
export function inspect(pixels: Uint8ClampedArray, w: number, h: number): Insight {
  const gray = new Float32Array(w * h);
  let sum = 0, squares = 0, color = 0, weight = 0, sx = 0, sy = 0;
  for (let i = 0; i < gray.length; i++) {
    const at = 4 * i;
    const r = pixels[at], g = pixels[at + 1], b = pixels[at + 2];
    const light = gray[i] = r * 0.2126 + g * 0.7152 + b * 0.0722;
    sum += light;
    squares += light * light;
    color += Math.max(r, g, b) - Math.min(r, g, b);
    if (i < w || i % w === 0) continue;
    const x = (i % w + 0.5) / w, y = (Math.floor(i / w) + 0.5) / h;
    const edge = Math.abs(light - gray[i - 1]) + Math.abs(light - gray[i - w]);
    const score = edge * (1 - (x - 0.5) ** 2 - (y - 0.5) ** 2);
    sx += score * x;
    sy += score * y;
    weight += score;
  }
  const light = sum / gray.length;
  return {
    light, contrast: Math.sqrt(Math.max(0, squares / gray.length - light ** 2)),
    color: color / gray.length, detail: weight / gray.length,
    focusX: weight ? clamp(sx / weight, 0.2, 0.8) : 0.5,
    focusY: weight ? clamp(sy / weight, 0.2, 0.8) : 0.5,
  };
}

export function looks(info: Insight, subject: string, avatar: boolean) {
  const portrait = avatar || subject === "portrait";
  const preserve = ["gameplay", "artwork"].includes(subject) && !avatar;
  const lift = clamp((126 - info.light) * 0.4, -20, 25);
  const contrast = clamp((58 - info.contrast) / 160, -0.05, 0.18);
  const vibrance = info.color < 70 ? 0.12 : 0.03;
  return [
    { name: lift > 10 ? "Brighten" : lift < -10 ? "Soft light" : "Balanced", lift, contrast, saturation: 1 + vibrance / 2, crop: 0 },
    {
      name: portrait ? "Professional" : preserve ? "Vivid" : subject === "food" ? "Food close-up" : subject === "product" ? "Showcase" : "Spotlight",
      lift: lift + (portrait ? 7 : 0), contrast: contrast + (portrait ? 0.06 : 0.14),
      saturation: portrait ? 0.94 : 1 + vibrance + 0.1, crop: avatar ? 1 : preserve ? 0 : 4 / 5,
    },
  ];
}
export type Look = ReturnType<typeof looks>[number];

export function framing(w: number, h: number, focus: Insight, ratio: number) {
  if (!ratio) return { x: 0, y: 0, width: w, height: h };
  const width = Math.min(w, h * ratio);
  const height = Math.min(h, w / ratio);
  return {
    x: clamp(w * focus.focusX - width / 2, 0, w - width),
    y: clamp(h * focus.focusY - height / 2, 0, h - height), width, height,
  };
}

// Prefer a clear, well-exposed opening frame, without reordering later scenes.
export function scoreFrame(info: Insight) {
  return Math.min(40, info.detail) + Math.min(55, info.contrast) - Math.abs(info.light - 125) * 0.32;
}

const themes: Record<string, string> = {
  gameplay: "In the game", portrait: "Meet the creator", product: "A closer look", artwork: "From the studio",
  event: "Highlights", food: "At the table", landscape: "Out exploring",
};

export function sceneLength(limit: number, video: boolean, solo: boolean) {
  return Math.min(limit, video ? solo ? 100 : 45 : solo ? 45 : 28);
}

export function assemble(clips: Clip[], config: StudioConfig, subjects: string[], bestStarts: number[]) {
  const automatic = config.automatic;
  const theme = Object.prototype.hasOwnProperty.call(themes, subjects[0]) ? themes[subjects[0]] : "Highlights";
  const title = automatic?.title || config.templates[0].destination;
  const scenes = clips.map((clip, i) => {
    const ticks = sceneLength(clip.limit, clip.kind === "video", clips.length === 1);
    const start = clamp(bestStarts[i] || 0, 0, clip.limit - ticks);
    return {
      ...clip, automatic: true, start, end: start + ticks,
      text: i === 0 ? title : i === 1 ? theme : "",
    };
  });
  return { clips: scenes, closing: automatic?.closing ?? "Follow for more", outro: automatic?.outro ?? false };
}
