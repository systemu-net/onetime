import { mediaUrl, recordPlayback } from "@/apis/posts";
import type { ViewerPhoto } from "@/types/posts";
import { useEffect, useRef, useState } from "react";
import { watchedThrough } from "./video";

type Props = { video: ViewerPhoto; handle: string; code: string; token?: string };

export default function InlineVideo({ video, handle, code, token }: Props) {
  const player = useRef<HTMLVideoElement>(null);
  const playback = useRef<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const el = player.current;
    if (!el || !window.IntersectionObserver) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    let visible = false;
    let manualPause = false;
    let autoPaused = false;
    const sync = () => {
      if (!visible || document.hidden) {
        if (!el.paused) {
          autoPaused = true;
          el.pause();
        }
      } else if (el.paused && !el.ended && !manualPause && !motion.matches && !connection?.saveData) {
        el.muted = true;
        void el.play().catch(() => {}); // Browser policy can require a tap.
      }
    };
    const onPause = () => {
      if (!autoPaused && !el.ended) manualPause = true;
      autoPaused = false;
    };
    const onPlay = () => { manualPause = false; };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.intersectionRatio >= 0.6;
      sync();
    }, { threshold: [0, 0.6] });
    observer.observe(el);
    document.addEventListener("visibilitychange", sync);
    el.addEventListener("pause", onPause);
    el.addEventListener("play", onPlay);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
      el.removeEventListener("pause", onPause);
      el.removeEventListener("play", onPlay);
      el.pause();
    };
  }, [video.video_url]);

  return (
    <>
      <video
        ref={player}
        className="tlp-video"
        aria-label={video.alt}
        width={video.width}
        height={video.height}
        style={{ aspectRatio: video.width + "/" + video.height, height: "auto" }}
        src={video.video_url ? mediaUrl(video.video_url) : undefined}
        poster={video.src ? mediaUrl(video.src) : undefined}
        controls muted playsInline preload="none"
        onPlaying={() => {
          if (playback.current) return;
          playback.current = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
          recordPlayback(handle, code, video.id, playback.current, "play", token);
        }}
        onEnded={({ currentTarget: el }) => {
          if (playback.current && watchedThrough(el)) {
            recordPlayback(handle, code, video.id, playback.current, "complete", token);
          }
          playback.current = null;
        }}
        onError={() => setFailed(true)}
        onLoadedData={() => setFailed(false)}
      />
      {failed && <span className="absolute rounded bg-black px-3 py-2 text-sm text-white" role="alert">Video unavailable. Reload to retry.</span>}
    </>
  );
}
