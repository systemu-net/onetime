import { mediaUrl, recordPlayback } from "@/apis/posts";
import type { ViewerPhoto } from "@/types/posts";
import { useEffect, useRef, useState } from "react";
import { playbackCoverage } from "./video";

type Props = { video: ViewerPhoto; handle: string; code: string; token?: string };

export default function InlineVideo({ video, handle, code, token }: Props) {
  const player = useRef<HTMLVideoElement>(null);
  const playback = useRef<{ id: string; coverage: ReturnType<typeof playbackCoverage> } | null>(null);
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
        onPlaying={({ currentTarget: el }) => {
          if (playback.current) return;
          const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
          playback.current = { id, coverage: playbackCoverage(el.currentTime) };
          recordPlayback(handle, code, video.id, id, "play", token);
        }}
        onSeeking={({ currentTarget: el }) => playback.current?.coverage.seek(el.currentTime)}
        onTimeUpdate={({ currentTarget: el }) => {
          if (!el.seeking) playback.current?.coverage.progress(el.currentTime);
        }}
        onEnded={({ currentTarget: el }) => {
          const session = playback.current;
          if (!session) return;
          session.coverage.progress(el.currentTime);
          if (session.coverage.complete(el.duration)) {
            recordPlayback(handle, code, video.id, session.id, "complete", token);
          }
          playback.current = null;
        }}
        onEmptied={() => { playback.current = null; }}
        onError={() => setFailed(true)}
        onLoadedData={() => setFailed(false)}
      />
      {failed && <span className="absolute rounded bg-black px-3 py-2 text-sm text-white" role="alert">Video unavailable. Reload to retry.</span>}
    </>
  );
}
