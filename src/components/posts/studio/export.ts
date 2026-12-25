import {
  AudioBufferSink, AudioBufferSource, BlobSource, BufferTarget, CanvasSink, CanvasSource,
  Input, MP4, Mp4OutputFormat, Output, Quality, canEncodeAudio, canEncodeVideo,
} from "mediabunny";
import { MAX_VIDEO_BYTES, MAX_VIDEO_SECONDS } from "../video";
import { drawFrame, HEIGHT, loadArtwork, WIDTH } from "./frame";
import { loadImage } from "./media";
import { FPS, lengthOf, limitTicks, type Scene, type Template } from "./timeline";

const RATE = 48000;
const AUDIO = { quality: new Quality({ bitrate: 128000 }) };
const VIDEO = { quality: new Quality({ bitrate: 3600000 }) };
const inputFor = (file: File) => new Input({ formats: [MP4], source: new BlobSource(file) });

// Resample only the selected interval. Keep silence for stills, gaps and muted
// clips so that the next clip's sound always starts at its video boundary.
async function sound(input: Input | null, scene: Scene, signal: AbortSignal) {
  const context = new OfflineAudioContext(2, scene.ticks * RATE / 10, RATE);
  const track = !scene.clip?.muted && await input?.getPrimaryAudioTrack();
  if (track && scene.clip) {
    if (!(await track.canDecode())) throw new Error("Can't decode this soundtrack. Mute this clip to continue.");
    const from = scene.clip.start / 10;
    for await (const part of new AudioBufferSink(track).buffers(from, from + scene.ticks / 10)) {
      signal.throwIfAborted();
      const node = context.createBufferSource();
      node.buffer = part.buffer;
      node.connect(context.destination);
      const time = part.timestamp - from;
      if (time + part.duration > 0) node.start(Math.max(0, time), Math.max(0, -time));
    }
  }
  return context.startRendering();
}

async function hasSound(scenes: Scene[]) {
  for (const { clip } of scenes) {
    if (clip?.kind !== "video" || !clip.file || clip.muted) continue;
    const input = inputFor(clip.file);
    try {
      if (await input.getPrimaryAudioTrack()) return true;
    } finally {
      input.dispose();
    }
  }
  return false;
}

export async function renderMovie(scenes: Scene[], template: Template, signal: AbortSignal, progress: (value: number) => void) {
  const ticks = lengthOf(scenes);
  const clips = scenes.flatMap(scene => scene.clip ?? []);
  if (!ticks || ticks > limitTicks(MAX_VIDEO_SECONDS, clips)) throw new Error("Check your video duration.");
  const dimensions = { width: WIDTH, height: HEIGHT };
  if (!(await canEncodeVideo("avc", { ...VIDEO, ...dimensions, frameRate: FPS }))) {
    throw new Error("H.264 export isn't available here. Open Studio in a browser with H.264 encoding.");
  }
  const withAudio = await hasSound(scenes);
  if (withAudio && !(await canEncodeAudio("aac", { ...AUDIO, sampleRate: RATE, numberOfChannels: 2 }))) {
    throw new Error("AAC export isn't available in this browser. Mute the clips or use a browser with AAC encoding.");
  }
  await loadArtwork();
  signal.throwIfAborted();
  const canvas = Object.assign(document.createElement("canvas"), dimensions);
  const ctx = canvas.getContext("2d", { alpha: false })!;
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target: new BufferTarget() });
  const video = new CanvasSource(canvas, { codec: "avc", ...VIDEO });
  const audio = withAudio ? new AudioBufferSource({ codec: "aac", ...AUDIO }) : null;
  output.addVideoTrack(video, { frameRate: FPS });
  if (audio) output.addAudioTrack(audio);
  try {
    await output.start();
    for (const [index, scene] of scenes.entries()) {
      signal.throwIfAborted();
      const { clip, offset } = scene;
      const input = clip?.kind === "video" && clip.file ? inputFor(clip.file) : null;
      try {
        if (audio) await audio.add(await sound(input, scene, signal));
        const count = scene.ticks * FPS / 10;
        const draw = async (i: number, image?: HTMLImageElement | HTMLCanvasElement | OffscreenCanvas) => {
          signal.throwIfAborted();
          drawFrame(ctx, template, scene, index, i * 10 / FPS, image);
          await video.add((offset * FPS / 10 + i) / FPS, 1 / FPS);
          if (i % 5 === 0) progress((offset + i * 10 / FPS) / ticks);
        };
        if (input && clip) {
          const track = await input.getPrimaryVideoTrack();
          if (!track || !(await track.canDecode())) throw new Error("Can't decode this MP4. Try an H.264 clip.");
          const sink = new CanvasSink(track, { poolSize: 2 });
          const start = await track.getFirstTimestamp();
          const times = Array.from({ length: count }, (_, i) => Math.max(start, clip.start / 10 + i / FPS));
          let i = 0;
          for await (const frame of sink.canvasesAtTimestamps(times)) {
            if (!frame) throw new Error("Missing video frame. Try a different trim.");
            await draw(i++, frame.canvas);
          }
          if (i !== count) throw new Error("This clip ended early. Shorten it and retry.");
        } else {
          const image = clip?.kind === "image" ? await loadImage(clip.url) : undefined;
          for (let i = 0; i < count; i++) await draw(i, image);
        }
      } finally {
        input?.dispose();
      }
    }
    signal.throwIfAborted();
    await output.finalize();
    const bytes = output.target.buffer;
    if (!bytes || bytes.byteLength > MAX_VIDEO_BYTES) throw new Error("Shorten the timeline to export under 100 MB.");
    return new File([bytes], template.id === "build" ? "build-in-public.mp4" : "thinly-promo.mp4", { type: "video/mp4" });
  } finally {
    if (output.state === "started") await output.cancel();
  }
}
