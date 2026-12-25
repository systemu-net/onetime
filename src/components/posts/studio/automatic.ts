import { call } from "@/apis/posts";
import { sample } from "./enhance";
import { importClip } from "./media";
import { assemble, sceneLength, scoreFrame } from "./insight";
import { selectionError, type Clip, type StudioConfig } from "./timeline";
import type { StudioDraft } from "./VideoStudio";

function seek(player: HTMLVideoElement, tick: number, signal: AbortSignal) {
  signal.throwIfAborted();
  return new Promise<void>((resolve, reject) => {
    const finish = () => {
      window.clearTimeout(timer);
      player.onseeked = player.onerror = null;
      signal.removeEventListener("abort", fail);
    };
    const fail = () => { finish(); reject(new Error("Could not read this frame.")); };
    const timer = window.setTimeout(fail, 4000);
    player.onseeked = () => { finish(); resolve(); };
    player.onerror = fail;
    signal.addEventListener("abort", fail, { once: true });
    player.currentTime = tick / 10;
  });
}

export async function prepareDraft(token: string, files: File[], urls: string[], subjects: string[], signal: AbortSignal): Promise<StudioDraft> {
  const issue = selectionError([], files);
  if (issue) throw new Error(issue);
  const config = await call<StudioConfig>("/api/v1/posts/studio", { token, signal, cache: "no-store" });
  if (!config.templates?.length) throw new Error("Studio is unavailable.");
  const clips: Clip[] = [];
  const starts: number[] = [];
  for (const [i, file] of files.entries()) {
    signal.throwIfAborted();
    let top = false, fit = false, start = 0;
    const clip = await importClip(file, urls[i], i, async (source, limit) => {
      signal.throwIfAborted();
      const isVideo = source instanceof HTMLVideoElement;
      const ratio = isVideo ? source.videoWidth / source.videoHeight : source.naturalWidth / source.naturalHeight;
      fit = ratio > 0.8 || ratio < 0.45;
      let best = sample(source);
      if (isVideo) {
        const room = limit - sceneLength(limit, true, files.length === 1);
        // Keep the beginning unless a later shot is materially clearer.
        if (room > 10) {
          for (const fraction of [0.2, 0.55, 0.9]) {
            const tick = Math.round(room * fraction);
            await seek(source, tick, signal);
            const info = sample(source);
            if (scoreFrame(info) > scoreFrame(best) + 6) {
              best = info;
              start = tick;
            }
          }
          await seek(source, start, signal);
        }
      }
      top = best.focusY > 0.54;
    });
    clips.push({ ...clip, top, fit });
    starts.push(start);
  }
  return { config, ...assemble(clips, config, subjects, starts) };
}
