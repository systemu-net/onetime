import { mediaUrl } from "@/apis/posts";
import { cx, inputClass } from "@/components/copilot/classes";
import { Captions, ChevronDown, CircleCheck, CloudUpload, Clock3, Film, Loader2, Play, RotateCw, Trash2, TriangleAlert } from "lucide-react";
import { useRef, useState } from "react";
import { videoDurationLabel } from "../video";
import { type ComposerPhoto, photoSrc, photoState } from "./usePhotoUploads";

function VideoPreview({ photo }: { photo: ComposerPhoto }) {
  const player = useRef<HTMLVideoElement>(null);
  const [duration, setDuration] = useState(0);
  const [started, setStarted] = useState(false);
  const [failed, setFailed] = useState<string[]>([]);
  const playback = photo.media?.status === "ready" && photo.media.urls.playback;
  // Keep the local player mounted across status changes so an in-progress
  // preview isn't cut off. Use the transcode for drafts or unsupported codecs.
  const local = photo.previewUrl;
  const source = local && !failed.includes(local) ? local : playback ? mediaUrl(playback) : null;
  const poster = photoSrc(photo, "w1080");
  const label = videoDurationLabel(duration || (photo.media?.duration_ms ?? 0) / 1000);
  const file = photo.videoFile;
  const size = file && (file.size < 1024 ** 2
    ? `${Math.ceil(file.size / 1024)} KB`
    : `${(file.size / 1024 ** 2).toFixed(1)} MB`);
  if (!source || failed.includes(source)) {
    return (
      <div className="flex items-center gap-2 rounded-xl bg-zinc-100 p-3 text-sm dark:bg-zinc-800">
        <Film size={18} aria-hidden="true" />
        {failed.length ? "Preview unavailable on this device" : "Video preview unavailable"}
      </div>
    );
  }
  return (
    <div className="relative aspect-video max-h-[32dvh] w-full sm:max-h-[clamp(10rem,calc(100dvh-39rem),21rem)] overflow-hidden rounded-xl bg-black text-white">
      <video
        ref={player}
        className="absolute inset-0 h-full w-full object-contain"
        controls={started}
        tabIndex={started ? 0 : -1}
        playsInline
        preload={local === source ? "auto" : "metadata"}
        src={local === source ? source + "#t=0.1" : source}
        poster={source !== local && poster ? mediaUrl(poster) : undefined}
        aria-label={photo.altText || "Video preview"}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onEnded={() => setStarted(false)}
        onError={() => setFailed((urls) => [...urls, source])}
      />
      {!started && (
        <>
          <button
            type="button"
            aria-label="Play video preview"
            className="group absolute inset-0 grid w-full place-items-center bg-gradient-to-t from-black/75 via-transparent to-transparent focus-visible:outline focus-visible:-outline-offset-4"
            onClick={() => {
              setStarted(true);
              player.current?.play().catch(() => setStarted(false));
              player.current?.focus();
            }}
          >
            <span className="grid size-12 place-items-center rounded-full bg-white/95 text-ink shadow-lg motion-safe:transition-transform motion-safe:group-hover:scale-105">
              <Play size={21} className="ml-0.5" fill="currentColor" aria-hidden="true" />
            </span>
          </button>
          <div className="pointer-events-none absolute inset-x-3 bottom-2.5 flex items-center gap-2 text-xs font-medium">
            {file && <>
              <Film size={15} className="shrink-0" aria-hidden="true" />
              <span className="truncate">{file.name}</span>
              <span className="shrink-0 text-white/85">{size}</span>
            </>}
            {label && <span className="ml-auto rounded bg-black/65 px-1.5 py-0.5 tabular-nums">{label}</span>}
          </div>
        </>
      )}
    </div>
  );
}

function statusDetails(photo: ComposerPhoto, draft: boolean) {
  const state = photoState(photo);
  if (photo.reconnecting) return { icon: Loader2, title: "Reconnecting…", hint: "Your video was uploaded. We’ll check its status again shortly." };
  switch (state) {
    case "uploading":
      if (photo.checkingLength) return { icon: Loader2, title: "Checking video length" };
      if (photo.progress >= 1) return { icon: Loader2, title: "Confirming upload", hint: "Keep this window open until your upload is confirmed." };
      return { icon: CloudUpload, title: "Uploading video", hint: "Keep this window open until the upload finishes." };
    case "preparing":
      return { icon: Loader2, title: "Preparing video", hint: draft ? "Upload complete. Save a draft while we check your video." : "You can save changes once processing and checks finish." };
    case "held":
      return { icon: Clock3, title: "Waiting for review", hint: draft ? "Save a draft and come back after approval to publish." : "You can update this post after approval." };
    case "ready":
      return { icon: CircleCheck, title: "Video ready" };
    case "failed":
      return {
        icon: TriangleAlert,
        title: photo.retry === "confirm" ? "Couldn’t confirm upload" : photo.retry ? "Upload interrupted" : "Video unavailable",
        hint: photo.error || photo.media?.error || "Remove this video and choose another MP4.",
      };
  }
}

export function VideoStage({ photo, draft, onRemove, onRetry, onDescribe }: {
  photo: ComposerPhoto;
  draft: boolean;
  onRemove: () => void;
  onRetry: () => void;
  onDescribe: (text: string) => void;
}) {
  const state = photoState(photo);
  const { icon: Icon, title, hint } = statusDetails(photo, draft);
  const uploading = state === "uploading" && !photo.checkingLength && photo.progress < 1;
  const percent = Math.min(99, Math.round(photo.progress * 100));
  return (
    <div>
      <VideoPreview photo={photo} />
      <div className="mt-2 flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <span role="status" className="flex items-center gap-2">
              <Icon size={18} aria-hidden="true" className={cx(
                "shrink-0",
                Icon === Loader2 && "motion-safe:animate-spin",
                state === "failed" ? "text-coral-d dark:text-coral" : state === "ready" ? "text-mint-d dark:text-mint" :
                  state === "held" ? "text-sun-d dark:text-sun" : "text-violetBrand dark:text-violet-300",
              )} />
              <span>{title}</span>
              {hint && <span className="sr-only">. {hint}</span>}
            </span>
            {uploading && <span aria-hidden="true" className="ml-auto text-[13px] tabular-nums text-violetBrand dark:text-violet-300">{percent}%</span>}
          </div>
          {uploading && (
            <div role="progressbar" aria-label="Video upload" aria-valuenow={percent}
              className="mt-2 h-1.5 overflow-hidden rounded-full bg-lilac-2 dark:bg-zinc-700">
              <div className="h-full rounded-full bg-gradient-to-r from-violetBrand to-violetBrand-2 motion-safe:transition-[width]" style={{ width: percent + "%" }} />
            </div>
          )}
        </div>
        {photo.retry && (
          <button className="flex min-h-11 items-center gap-1 text-sm font-semibold text-violetBrand hover:underline dark:text-violet-300"
            type="button" onClick={onRetry}>
            <RotateCw size={15} aria-hidden="true" /> Retry
          </button>
        )}
        <button type="button" className="-mr-2 grid size-11 shrink-0 place-items-center rounded-full text-ink-3 hover:bg-red-50 hover:text-coral-d dark:text-zinc-300 dark:hover:bg-white/10"
          aria-label="Remove video" title={uploading ? "Cancel upload and remove video" : "Remove video"} onClick={onRemove}>
          <Trash2 size={18} aria-hidden="true" />
        </button>
      </div>
      {hint && <p aria-hidden="true" className="mt-1 text-[13px] leading-[1.4] text-ink-3 dark:text-zinc-400">{hint}</p>}
      <details className="group mt-3 border-t border-dashline dark:border-zinc-700">
        <summary className="-mb-2 flex min-h-11 cursor-pointer list-none items-center gap-2 text-[13px] font-medium [&::-webkit-details-marker]:hidden">
          <Captions size={18} aria-hidden="true" />
          Video description
          <span className="ml-auto font-normal text-ink-3 dark:text-zinc-400">{photo.altText ? "Added" : "Optional"}</span>
          <ChevronDown size={16} aria-hidden="true" className="text-ink-3 group-open:rotate-180 dark:text-zinc-400" />
        </summary>
        <textarea
          aria-label="Video description"
          rows={2}
          maxLength={500}
          value={photo.altText}
          onChange={(e) => onDescribe(e.target.value)}
          placeholder="Describe the action and any important sounds"
          className={`${inputClass} mt-2 resize-y`}
        />
      </details>
    </div>
  );
}
