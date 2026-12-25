export type Template = {
  id: "build" | "promo";
  name: string;
  titles: string[];
  closing: string;
  tagline?: string;
  destination: string;
  example?: string;
  qr: string[];
};
export type StudioConfig = {
  can_post: boolean; max_seconds: number; templates: Template[];
  automatic?: { title: string; closing: string; outro: boolean };
};

// Integer tenths keep the trim sliders, clock and 30 fps frame boundaries aligned.
export const FPS = 30;
export const MAX_CLIPS = 10;
export const END_TICKS = 30;
export const MIN_TICKS = 5;
export const STILL_LIMIT = 150;
export type Clip = {
  id: string;
  kind: "image" | "video" | "graphic";
  titleIndex: number;
  file?: File;
  url: string;
  thumbnail: string;
  limit: number;
  start: number;
  end: number;
  text?: string;
  muted: boolean;
  fit: boolean;
  top: boolean;
  automatic?: boolean;
};

export function graphics(template: Template): Clip[] {
  return template.titles.map((_, i) => ({
    id: "graphic-" + i, kind: "graphic", titleIndex: i, start: 0, end: 30, limit: STILL_LIMIT,
    url: "", thumbnail: "", muted: true, fit: false, top: false,
  }));
}

export type Scene = { clip: Clip | null; title: string; offset: number; ticks: number; tagline?: string };
export function scenesFor(clips: Clip[], template: Template, closing: string, outro: boolean): Scene[] {
  let offset = 0;
  const scenes: Scene[] = clips.map(clip => {
    const ticks = clip.end - clip.start;
    const title = clip.text ?? template.titles[clip.titleIndex] ?? "";
    const scene = { clip, ticks, offset, title };
    offset += ticks;
    return scene;
  });
  if (outro && clips.length) {
    const tagline = template.id === "promo" ? template.tagline : undefined;
    scenes.push({ clip: null, ticks: tagline ? 50 : END_TICKS, offset, title: closing, tagline });
  }
  return scenes;
}

export const lengthOf = (scenes: Scene[]) => scenes.reduce((total, scene) => total + scene.ticks, 0);
// AAC encoders can pad the last packet beyond the server's strict container limit.
export const limitTicks = (seconds: number, clips: Clip[]) =>
  seconds * 10 - (clips.some(c => c.kind === "video" && !c.muted) ? 1 : 0);

export function sceneIndex(scenes: Scene[], tick: number) {
  const index = scenes.findIndex(scene => tick < scene.offset + scene.ticks);
  return index < 0 ? scenes.length - 1 : index;
}
export const clock = (ticks: number) => Math.floor(ticks / 600) + ":" + ((ticks % 600) / 10).toFixed(1).padStart(4, "0");

export function splitAt(clip: Clip, tick: number, id: string, title: string): Clip[] | null {
  const cut = clip.start + tick;
  if (clip.kind !== "video" || cut < clip.start + MIN_TICKS || cut > clip.end - MIN_TICKS) return null;
  return [{ ...clip, end: cut, text: title }, { ...clip, start: cut, id, text: title }];
}

export function moveClip(clips: Clip[], from: number, to: number): Clip[] {
  if (!clips[from] || !clips[to] || from === to) return clips;
  const next = clips.slice();
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

export const ACCEPT = "video/mp4,image/jpeg,image/png,image/webp";
export function selectionError(clips: Clip[], files: File[]) {
  if (files.length + clips.length > MAX_CLIPS) return "Use up to 10 clips.";
  const sources = new Set([...clips.map(c => c.file), ...files]);
  let total = 0;
  for (const file of sources) {
    if (!file) continue;
    if (!ACCEPT.split(",").includes(file.type) || !file.size) return "Choose an MP4, JPEG, PNG or WebP file.";
    if (file.size > (file.type === "video/mp4" ? 100 : 25) * 1024 * 1024) return "Use videos up to 100 MB and photos up to 25 MB.";
    total += file.size;
  }
  if (total > 250 * 1024 * 1024) return "Use up to 250 MB of source files.";
  return null;
}
