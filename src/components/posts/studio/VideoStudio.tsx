import { call } from "@/apis/posts";
import { Btn, Modal } from "@/components/copilot/ui";
import ThinlyLogo from "@/components/brand/ThinlyLogo";
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from "@headlessui/react";
import {
  AlignEndVertical, AlignStartVertical, ArrowLeft, ArrowRight, Download, Film, Plus, QrCode, RotateCcw, Scissors,
  Send, Trash2, Volume2, VolumeX, X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { MAX_VIDEO_SECONDS } from "../video";
import Preview from "./Preview";
import { importClip } from "./media";
import {
  ACCEPT, clock, graphics, lengthOf, limitTicks, MAX_CLIPS, MIN_TICKS, moveClip, sceneIndex, scenesFor, selectionError, splitAt,
  type Clip, type StudioConfig, type Template,
} from "./timeline";
import "./studio.css";

export type StudioDraft = { config: StudioConfig; clips: Clip[]; closing: string; outro: boolean };
type Props = { token: string; onClose: () => void; onAttach?: (movie: File) => string | void; draft?: StudioDraft };

export default function VideoStudio(props: Props) {
  const [config, setConfig] = useState<StudioConfig | undefined>(props.draft?.config);
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  const [confirm, setConfirm] = useState(false);
  const dirty = useRef(false);

  useEffect(() => {
    if (props.draft) return;
    const controller = new AbortController();
    const { signal } = controller;
    setFailed(false);
    call<StudioConfig>("/api/v1/posts/studio", { token: props.token, signal, cache: "no-store" })
      .then(data => {
        if (!data.templates?.length) throw new Error();
        if (!signal.aborted) setConfig(data);
      })
      .catch(() => { if (!signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [props.token, attempt, props.draft]);

  const close = () => dirty.current ? setConfirm(true) : props.onClose();
  return (
    <Dialog open onClose={close} className="relative z-[130]">
      <DialogBackdrop className="fixed inset-0 bg-black/60" />
      <div className="studio-frame">
        <DialogPanel className="studio">
          <header className="studio-header">
            <ThinlyLogo height={27} />
            <DialogTitle><span className="sr-only">thin.ly </span>Studio</DialogTitle>
            <small>9:16 · 720p</small>
            <button type="button" title="Close Studio" aria-label="Close Studio" onClick={close}><X /></button>
          </header>
          {config ? (
            <Editor config={config} draft={props.draft} dirty={dirty} onAttach={config.can_post ? props.onAttach : undefined} />
          ) : (
            <div className="studio-load" role="status">
              {failed ? <>Couldn't load Studio. <Btn onClick={() => retry(n => n + 1)}>Retry</Btn></> : "Loading Studio..."}
            </div>
          )}
          <Modal open={confirm} onClose={() => setConfirm(false)} title="Leave Studio?" layer="z-[140]"
            footer={<><Btn variant="ghost" onClick={() => setConfirm(false)}>Keep editing</Btn>
              <Btn variant="danger" onClick={props.onClose}>Discard edits</Btn></>}>
            Leaving discards the timeline and any export you haven't downloaded.
          </Modal>
        </DialogPanel>
      </div>
    </Dialog>
  );
}

function Editor({ config, dirty, onAttach, draft }: {
  config: StudioConfig;
  draft?: StudioDraft;
  dirty: { current: boolean };
  onAttach: Props["onAttach"];
}) {
  const [template, setTemplate] = useState(config.templates[0]);
  const [clips, setClips] = useState(() => draft?.clips ?? graphics(template));
  const [closing, setClosing] = useState(draft?.closing ?? template.closing);
  const [outro, setOutro] = useState(draft?.outro ?? true);
  const [tick, seek] = useState(0);
  const [playing, play] = useState(false);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [result, setResult] = useState<{ file: File; url: string }>();
  const [error, setError] = useState("");
  const picker = useRef<HTMLInputElement>(null);
  const job = useRef<AbortController>();
  const urls = useRef(new Set<string>());
  const active = useRef<HTMLButtonElement>(null);
  const scenes = useMemo(() => scenesFor(clips, template, closing, outro), [clips, template, closing, outro]);
  const duration = lengthOf(scenes);
  const maxTicks = limitTicks(Math.min(config.max_seconds, MAX_VIDEO_SECONDS), clips);
  const index = sceneIndex(scenes, tick);
  const scene = scenes[index];
  const clip = scene?.clip;
  const busy = loading || progress !== null;
  const graphicsOnly = clips.every(item => item.kind === "graphic");

  useEffect(() => {
    const owned = urls.current;
    const warn = (event: BeforeUnloadEvent) => {
      if (!dirty.current) return;
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("beforeunload", warn);
      job.current?.abort();
      owned.forEach(url => URL.revokeObjectURL(url));
    };
  }, [dirty]);

  useEffect(() => {
    if (result) return () => URL.revokeObjectURL(result.url);
  }, [result]);

  useEffect(() => {
    active.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [index]);

  function edit() {
    play(false);
    dirty.current = true;
    setResult(undefined);
    setError("");
  }

  function replace(next: Clip[], select: number) {
    edit();
    for (const url of urls.current) {
      if (!next.some(c => c.url === url)) {
        URL.revokeObjectURL(url);
        urls.current.delete(url);
      }
    }
    setClips(next);
    seek(next.slice(0, Math.max(0, Math.min(select, next.length - 1))).reduce((n, c) => n + c.end - c.start, 0));
  }

  function update(change: Partial<Clip>) {
    edit();
    setClips(clips.map((c, i) => i === index ? { ...c, ...change } : c));
    if (clip && change.end !== undefined) seek(scene.offset + change.end - clip.start - 1);
    else if ("start" in change) seek(scene.offset);
  }

  function choose(next: Template) {
    if (template === next) return;
    edit();
    setTemplate(next);
    if (!clips.length) setClips(graphics(next));
    setClosing(next.closing);
    seek(0);
  }

  async function add(files: File[]) {
    if (!files.length || busy) return;
    const previous = graphicsOnly ? [] : clips;
    const issue = selectionError(previous, files);
    if (issue) return setError(issue);
    play(false);
    setLoading(true);
    const controller = new AbortController();
    job.current = controller;
    const batch: Clip[] = [];
    const pending: string[] = [];
    try {
      for (const file of files) {
        const url = URL.createObjectURL(file);
        urls.current.add(url);
        pending.push(url);
        const slot = previous.length + batch.length;
        const original = graphicsOnly ? clips[slot] : undefined;
        const item = await importClip(file, url, original?.titleIndex ?? slot);
        batch.push({ ...item, text: original?.text });
        controller.signal.throwIfAborted();
      }
      replace([...previous, ...batch], previous.length);
    } catch (e) {
      pending.forEach(url => { URL.revokeObjectURL(url); urls.current.delete(url); });
      if (!controller.signal.aborted) setError(e instanceof Error && !(e instanceof DOMException) ? e.message : "Can't open this file. Try a JPEG, PNG, WebP or H.264 MP4.");
    } finally {
      setLoading(false);
    }
  }

  async function render() {
    if (busy || !duration || duration > maxTicks) return;
    const wasDirty = dirty.current;
    dirty.current = true;
    play(false);
    setError("");
    setProgress(0);
    const controller = new AbortController();
    job.current = controller;
    try {
      const { renderMovie } = await import("./export");
      const file = await renderMovie(scenes, template, controller.signal, setProgress);
      controller.signal.throwIfAborted();
      setResult({ file, url: URL.createObjectURL(file) });
    } catch (e) {
      dirty.current = wasDirty;
      if (!controller.signal.aborted) setError(e instanceof Error ? e.message : "Export failed. Try a shorter video.");
    } finally {
      setProgress(null);
    }
  }

  const move = (by: number) => replace(moveClip(clips, index, index + by), index + by);
  const cut = scene ? tick - scene.offset : 0;
  const canSplit = clip?.kind === "video" && clips.length < MAX_CLIPS && cut >= MIN_TICKS && scene.ticks - cut >= MIN_TICKS;
  const split = () => {
    if (!clip || !canSplit) return;
    const parts = splitAt(clip, cut, crypto.randomUUID(), scene.title);
    if (parts) replace([...clips.slice(0, index), ...parts, ...clips.slice(index + 1)], index + 1);
  };

  return (
    <>
      <div className="studio-workspace" onDragOver={e => e.preventDefault()}
        onDrop={e => { e.preventDefault(); e.stopPropagation(); void add(Array.from(e.dataTransfer.files)); }}>
        {scene ? (
          <Preview scene={scene} template={template} index={index} tick={tick} duration={duration} playing={playing} play={play} seek={seek} />
        ) : (
          <div className="studio-load">
            <Btn disabled={busy} onClick={() => replace(graphics(template), 0)}><RotateCcw /> Restore scenes</Btn>
          </div>
        )}
        <fieldset className="studio-tools" disabled={busy}>
          <div className="studio-tabs" role="group" aria-label="Template">
            {config.templates.map(item => (
              <button key={item.id} type="button" aria-pressed={template === item} onClick={() => choose(item)}>
                {item.name}
              </button>
            ))}
          </div>
          <div className="studio-row">
            <b>Timeline</b>
            <button type="button" className="studio-add" onClick={() => picker.current?.click()} disabled={clips.length >= MAX_CLIPS}>
              <Plus /> {loading ? "Opening..." : graphicsOnly ? "Add photos or videos" : "Add media"}
            </button>
            <input type="file" ref={picker} hidden multiple accept={ACCEPT} aria-label="Studio media"
              onChange={e => { void add(Array.from(e.target.files ?? [])); e.target.value = ""; }} />
          </div>
          <div className="studio-strip" role="group" aria-label="Scenes">
            {scenes.map((item, i) => (
              <button key={item.clip?.id ?? "closing"} type="button" aria-pressed={i === index}
                aria-label={item.clip ? "Scene " + (i + 1) : "Closing card"} title={item.title}
                ref={i === index ? active : undefined} onClick={() => { play(false); seek(item.offset); }}>
                {item.clip?.thumbnail ? <img alt="" src={item.clip.thumbnail} /> :
                  item.clip ? <strong>{String(i + 1).padStart(2, "0")}</strong> : <QrCode />}
                <span>{item.clip?.kind === "video" && <Film size={12} />}{item.ticks / 10}s</span>
              </button>
            ))}
          </div>
          {scene && (
            <>
              <div className="studio-row">
                <b>{clip ? "Scene " + (index + 1) : "Closing card"}</b>
                {clip && <div className="studio-buttons">
                  <button type="button" aria-label="Move earlier" title="Move earlier" disabled={!index} onClick={() => move(-1)}><ArrowLeft /></button>
                  <button type="button" aria-label="Move later" title="Move later" disabled={index + 1 === clips.length} onClick={() => move(1)}><ArrowRight /></button>
                  {clip.kind === "video" && <>
                    <button type="button" aria-label="Split at playhead" title="Split at playhead" disabled={!canSplit} onClick={split}><Scissors /></button>
                    <button type="button" aria-label="Mute clip" title={clip.muted ? "Unmute clip" : "Mute clip"} aria-pressed={clip.muted}
                      onClick={() => update({ muted: !clip.muted })}>{clip.muted ? <VolumeX /> : <Volume2 />}</button>
                  </>}
                  <button type="button" aria-label="Remove scene" title="Remove scene"
                    onClick={() => replace(clips.filter(c => c !== clip), index)}><Trash2 /></button>
                </div>}
              </div>
              <label className="studio-caption">
                {clip ? "On-screen text" : "Call to action"}
                <input type="text" maxLength={60} value={scene.title} placeholder="No title"
                  onChange={e => {
                    if (clip) update({ text: e.target.value });
                    else { edit(); setClosing(e.target.value); }
                  }} />
              </label>
              {clip && clip.kind !== "graphic" && (
                <div className="studio-row">
                  <div className="studio-tabs" role="group" aria-label="Framing">
                    <button type="button" aria-pressed={!clip.fit} onClick={() => update({ fit: false })}>Fill</button>
                    <button type="button" aria-pressed={clip.fit} onClick={() => update({ fit: true })}>Fit</button>
                  </div>
                  <div className="studio-buttons">
                    <button type="button" aria-label="Text at top" title="Text at top" aria-pressed={clip.top} onClick={() => update({ top: true })}><AlignStartVertical /></button>
                    <button type="button" aria-label="Text at bottom" title="Text at bottom" aria-pressed={!clip.top} onClick={() => update({ top: false })}><AlignEndVertical /></button>
                  </div>
                </div>
              )}
              {clip && (
                <div className="studio-trims">
                  {clip.kind === "video" && (
                    <label>Start<input type="range" min={0} max={clip.end - MIN_TICKS} value={clip.start}
                      onChange={e => update({ start: e.target.valueAsNumber })} /><output>{clock(clip.start)}</output></label>
                  )}
                  <label>{clip.kind === "video" ? "End" : "Duration"}
                    <input type="range" min={clip.start + MIN_TICKS} max={clip.limit} value={clip.end}
                      onChange={e => update({ end: e.target.valueAsNumber })} /><output>{clock(clip.end)}</output>
                  </label>
                </div>
              )}
            </>
          )}
          <label className="studio-qr">
            <input type="checkbox" checked={outro} onChange={e => { edit(); setOutro(e.target.checked); seek(0); }} />
            <span>QR closing card<small>{template.destination}</small></span>
          </label>
        </fieldset>
      </div>
      <footer className="studio-footer">
        {error && <span role="alert">{error}</span>}
        {duration > maxTicks && <span role="alert">Trim the full timeline to {maxTicks / 10} seconds or less.</span>}
        {progress !== null ? (
          <>
            <progress value={progress} max={1} aria-label="Export progress" />
            <span role="status">Exporting {Math.floor(progress * 100)}%</span>
            <button type="button" onClick={() => job.current?.abort()} aria-label="Cancel export" title="Cancel export"><X /></button>
          </>
        ) : result ? (
          <>
            <a href={result.url} download={result.file.name}><Download /> Download MP4</a>
            {onAttach && <button type="button" className="studio-primary" disabled={loading}
              onClick={() => { const issue = onAttach(result.file); if (issue) setError(issue); }}><Send /> Use in post</button>}
          </>
        ) : (
          <>
            <small>{onAttach ? "MP4 · 30 fps" : "Download only"}</small>
            <button type="button" className="studio-primary" disabled={!duration || duration > maxTicks || busy} onClick={render}>
              <Download /> Export MP4
            </button>
          </>
        )}
      </footer>
    </>
  );
}
