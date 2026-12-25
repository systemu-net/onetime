import { Pause, Play, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { drawFrame, HEIGHT, loadArtwork, WIDTH } from "./frame";
import { clock, type Scene, type Template } from "./timeline";

type Props = {
  scene: Scene;
  template: Template;
  index: number;
  tick: number;
  duration: number;
  playing: boolean;
  play: (playing: boolean) => void;
  seek: (tick: number) => void;
};

export default function Preview({ scene, template, index, tick, duration, playing, play, seek }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const photo = useRef<HTMLImageElement>(null);
  const [failed, setFailed] = useState(false);
  const position = useRef(tick);
  position.current = tick;
  const { clip, ticks, offset } = scene;
  const start = clip?.start ?? 0;
  const src = clip?.url;
  const isVideo = clip?.kind === "video";
  const muted = clip?.muted ?? true;
  const scrub = playing ? null : tick;

  useEffect(() => {
    const player = video.current!;
    const image = photo.current!;
    const context = canvas.current!.getContext("2d")!;
    let stopped = false;
    let request = 0;
    const time = (scrub ?? position.current) - offset;
    const draw = (t: number) => {
      if (stopped) return;
      drawFrame(context, template, scene, index, t, isVideo ? player : src && image.naturalWidth ? image : undefined);
    };
    setFailed(false);
    const fail = () => {
      if (stopped) return;
      play(false);
      setFailed(true);
    };
    const run = async () => {
      if (isVideo) {
        player.muted = muted;
        player.currentTime = (start + time) / 10;
        player.onseeked = () => draw(time);
        player.onloadeddata = () => draw(time);
        player.onerror = fail;
        if (playing) await player.play();
      } else if (src) {
        await image.decode();
      }
      await loadArtwork();
      if (stopped) return;
      draw(time);
      if (!playing) return;
      const began = performance.now();
      const advance = () => {
        const elapsed = isVideo ? (player.ended ? ticks : Math.max(time, player.currentTime * 10 - start))
          : time + (performance.now() - began) / 100;
        draw(elapsed);
        const next = offset + Math.min(ticks, Math.floor(elapsed));
        if (next !== position.current) seek(next);
        if (next >= duration) play(false);
        else if (elapsed < ticks) request = requestAnimationFrame(advance);
      };
      request = requestAnimationFrame(advance);
    };
    void run().catch(fail);
    return () => {
      stopped = true;
      cancelAnimationFrame(request);
      player.onseeked = player.onloadeddata = player.onerror = null;
      player.pause();
    };
  }, [scene, template, index, isVideo, muted, src, start, offset, ticks, duration, playing, play, seek, scrub]);

  return (
    <div className="studio-preview">
      <div className="studio-screen">
        <canvas width={WIDTH} height={HEIGHT} ref={canvas} aria-label="Vertical video preview" />
        <video ref={video} src={isVideo ? src : undefined} playsInline preload="auto" hidden />
        <img ref={photo} src={!isVideo && src ? src : undefined} hidden alt="" />
        {failed && <span role="alert">Preview unavailable. Check the clip or try again.</span>}
      </div>
      <div className="studio-transport">
        <button type="button" disabled={!duration} aria-label={playing ? "Pause" : "Play preview"} onClick={() => {
          if (tick >= duration) seek(0);
          play(!playing);
        }}>
          {playing ? <Pause /> : duration && tick >= duration ? <RotateCcw /> : <Play fill="currentColor" />}
        </button>
        <span>{clock(tick)}</span>
        <input aria-label="Timeline position" type="range" min={0} max={duration} value={tick} disabled={!duration}
          onChange={e => { play(false); seek(e.target.valueAsNumber); }} />
        <span>{clock(duration)}</span>
      </div>
    </div>
  );
}
