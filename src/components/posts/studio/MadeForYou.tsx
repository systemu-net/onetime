import { Btn } from "@/components/copilot/ui";
import { ChevronDown, Download, Film, RotateCcw, SlidersHorizontal, Sparkles, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { prepareDraft } from "./automatic";
import { scenesFor, lengthOf } from "./timeline";
import VideoStudio, { type StudioDraft } from "./VideoStudio";
import PhotoChoices from "./PhotoChoices";
import type { ComposerPhoto } from "../composer/usePhotoUploads";

type Props = {
  token: string;
  photos: ComposerPhoto[];
  selected: number;
  mixed?: File[];
  canPost: boolean;
  disabled: boolean;
  onUse: (file: File) => string | void;
  onDismiss: () => void;
};

export default function MadeForYou({ token, photos, selected, mixed, canPost, disabled, onUse, onDismiss }: Props) {
  const photo = photos[selected];
  // Mounted per ordered selection, so caption, focal point and alt text changes
  // never restart an encoder or replace a timeline already being edited.
  const [files] = useState(() => mixed ?? photos.map(p => p.file!));
  const subject = useRef("");
  subject.current = photos[0]?.subject ?? "";
  const [draft, setDraft] = useState<StudioDraft>();
  const [movie, setMovie] = useState<{ file: File; url: string }>();
  const player = useRef<HTMLVideoElement>(null);
  const [progress, setProgress] = useState(0);
  const [editing, setEditing] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const panelId = useId();
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const delay = mixed || photos[0]?.video ? 350 : 1300;

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const urls = files.map(file => URL.createObjectURL(file));
    let result: string | undefined;
    const run = async () => {
      const next = await prepareDraft(token, files, urls, [subject.current], signal);
      signal.throwIfAborted();
      setDraft(next);
      const template = next.config.templates[0];
      const scenes = scenesFor(next.clips, template, next.closing, next.outro);
      const { renderMovie } = await import("./export");
      signal.throwIfAborted();
      const file = await renderMovie(scenes, template, signal, setProgress);
      signal.throwIfAborted();
      result = URL.createObjectURL(file);
      setMovie({ file, url: result });
    };
    // Avoid decoding twice during rapid changes and React's development mount check.
    const timer = window.setTimeout(() => void run().catch(e => {
      if (!signal.aborted) setError(e instanceof Error && !(e instanceof DOMException) ? e.message : "Couldn't prepare this video.");
    }), delay);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
      urls.forEach(url => URL.revokeObjectURL(url));
      if (result) URL.revokeObjectURL(result);
    };
  }, [token, files, retry, delay]);

  const showPhoto = photo && !photo.video && !photo.originals && photo.previewUrl;
  const postable = canPost && draft?.config.can_post;
  const seconds = draft && lengthOf(scenesFor(draft.clips, draft.config.templates[0], draft.closing, draft.outro)) / 10;
  const use = (file: File) => {
    const issue = onUse(file);
    if (issue) setError(issue);
    return issue;
  };
  return (
    <section className="border-t border-zinc-200 dark:border-zinc-700" aria-label="Made for you">
      {!mixed && <div className="flex items-center">
        <button type="button" aria-expanded={expanded} aria-controls={panelId} onClick={() => {
          if (expanded) player.current?.pause();
          setExpanded(!expanded);
        }} className="flex min-h-12 min-w-0 flex-1 items-center gap-2 text-left text-[13px] font-medium">
          <Sparkles size={18} className="shrink-0 text-violetBrand dark:text-violet-300" aria-hidden="true" />
          <span>Made for you</span>
          <span className="ml-auto text-right text-xs font-normal text-ink-3 dark:text-zinc-400">
            {showPhoto ? (movie ? "5 looks & video" : "5 looks") : movie ? "Video ready" : error ? "Video unavailable" : "Creating video…"}
          </span>
          <ChevronDown size={16} className={`shrink-0 ${expanded ? "rotate-180" : ""}`} aria-hidden="true" />
        </button>
        <button type="button" title="Dismiss suggestions" aria-label="Dismiss suggestions" onClick={onDismiss}
          className="-mr-2 ml-1 grid size-10 shrink-0 place-items-center rounded-full text-ink-3 hover:bg-black/5 dark:text-zinc-400"><X size={16} /></button>
      </div>}
      <div id={panelId} hidden={!mixed && !expanded} className="py-3">
        {showPhoto && <PhotoChoices key={photo.key} url={showPhoto} subject={photo.subject} disabled={disabled}
          onChoose={file => { if (file) use(file); }} />}
        <div className={`flex items-center gap-3 ${showPhoto ? "mt-4 border-t border-zinc-200 pt-3 dark:border-zinc-700" : ""}`}>
          {movie ? (
            <video ref={player} aria-label="Suggested video" src={movie.url + "#t=0.25"} controls playsInline preload="metadata"
              className="aspect-[9/16] w-[36%] max-w-[138px] shrink-0 rounded-md bg-black" />
          ) : (
            <div className="grid size-12 shrink-0 place-items-center rounded-md bg-violet-50 text-violet-700">
              <Film size={22} />
            </div>
          )}
          <div className="min-w-0 flex-1 text-sm">
            <p className="font-semibold" role="status">{movie ? "Your highlight video" : error ? "Video unavailable" : "Creating highlights..."}</p>
            {draft && <p className="text-xs text-ink-3 dark:text-zinc-400">{seconds}s · 9:16 · 720p</p>}
            {!movie && !error && <progress className="w-full accent-violet-600" aria-label="Creating video" max={1} value={progress} />}
            {error && <p role="alert" className="break-words text-xs">{error}</p>}
            <div className="mt-2 flex flex-wrap items-center gap-1">
              {movie && postable && <Btn size="sm" disabled={disabled} onClick={() => use(movie.file)}>Use video</Btn>}
              {movie && <a href={movie.url} download="highlights.mp4" aria-label="Download highlights" title="Download highlights"
                className="grid size-10 place-items-center rounded-full hover:bg-black/5"><Download size={17} /></a>}
              {draft && (movie || error) && <button type="button" title="Edit in Studio" aria-label="Edit in Studio" disabled={disabled}
                className="flex min-h-10 items-center gap-1 px-1 text-xs font-medium" onClick={() => { player.current?.pause(); setEditing(true); }}>
                <SlidersHorizontal size={16} /> Edit
              </button>}
              {error && !movie && <button type="button" className="flex min-h-10 items-center gap-1 text-xs font-medium"
                onClick={() => { setError(""); setDraft(undefined); setProgress(0); setRetry(n => n + 1); }}>
                <RotateCcw size={15} /> Retry
              </button>}
            </div>
          </div>
        </div>
      </div>
      {editing && draft && <VideoStudio token={token} draft={draft} onClose={() => setEditing(false)}
        onAttach={postable ? use : undefined} />}
    </section>
  );
}
