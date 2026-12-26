import { Btn } from "@/components/copilot/ui";
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from "@headlessui/react";
import { Check, ChevronLeft, ChevronRight, Download, MoveHorizontal, ScanSearch, Share2, Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { recommended } from "./photoLooks";
import { download } from "../storyImage";
import { mixPreview, suggestions } from "./enhance";

type Props = {
  url: string;
  subject?: string;
  avatar?: boolean;
  disabled?: boolean;
  onChoose: (file?: File) => void;
};

function Preview({ photo, base = photo, strength = 100, className, label }: {
  photo: HTMLCanvasElement; base?: HTMLCanvasElement; strength?: number; className: string; label?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (ref.current) mixPreview(ref.current, base, photo, strength);
  }, [base, photo, strength]);
  return <canvas ref={ref} aria-hidden={!label} role={label ? "img" : undefined} aria-label={label} className={className} />;
}

export default function PhotoChoices({ url, subject = "other", avatar = false, disabled, onChoose }: Props) {
  const [result, setResult] = useState<Awaited<ReturnType<typeof suggestions>>>();
  const [lockedPick, setLockedPick] = useState<string>();
  const [selected, select] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [compare, setCompare] = useState(false);
  const [split, setSplit] = useState(50);
  const [strength, setStrength] = useState(100);
  const active = useRef(false);
  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    suggestions(url, avatar, signal).then(results => {
      if (!signal.aborted) {
        setResult(results);
        setError("");
      }
    }).catch(() => {
      if (!signal.aborted) setError("This photo can't be enhanced here.");
    });
    return () => controller.abort();
  }, [url, avatar]);

  // Subject hints can arrive late. Reorder the cached previews only while
  // Original is selected, never under the creator's finger mid-edit.
  const pick = lockedPick ?? (result && !avatar ? recommended(result.info, subject) : undefined);
  const choices = result?.choices.slice() ?? [];
  const first = choices.findIndex(item => item.name === pick);
  if (first > 1) choices.splice(1, 0, ...choices.splice(first, 1));
  function choose(index: number) {
    setLockedPick(index ? pick : undefined);
    select(index);
  }
  function step(direction: number) {
    const count = choices.length - 1;
    choose(1 + (selected - 1 + direction + count) % count);
    setSplit(50);
  }

  const choice = choices[selected];
  const original = choices[0]?.preview;
  async function applyChoice(action: "use" | "download" | "compare" | "share") {
    if (selected === 0) return onChoose();
    setBusy(true);
    setError("");
    try {
      const file = action === "compare" || action === "share"
        ? await choice.makeComparison(strength)
        : await choice.makeFile(strength);
      if (!active.current) return;
      if (action === "use") return onChoose(file);
      if (action === "share" && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] });
      } else {
        download(file, file.name);
      }
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
      setError("Couldn't prepare the photo. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const intensity = (
    <label className="flex min-h-11 items-center gap-3 text-xs font-medium">
      Strength
      <input type="range" min="1" max="100" value={strength} disabled={busy} aria-label="Strength"
        className="h-9 min-w-0 flex-1 cursor-pointer accent-violet-600" onChange={e => setStrength(e.target.valueAsNumber)} />
      <span className="w-10 text-right tabular-nums">{strength}%</span>
    </label>
  );
  const share = typeof navigator.share === "function" && typeof navigator.canShare === "function";
  const status = error && <p role="status" className="mt-2 text-sm">{error}</p>;
  return (
    <div>
      {avatar && choice && (
        <Preview label="Profile preview" photo={choice.preview} className="mx-auto mb-4 size-40 rounded-full object-cover" />
      )}
      {!choices.length && !error && <p role="status" className="py-2 text-sm">Finding the best light...</p>}
      <div className="grid grid-cols-3 gap-x-2 gap-y-3" role="group" aria-label="Photo looks">
        {choices.map(({ name, preview }, i) => (
          <button type="button" key={name} onClick={() => choose(i)} title={i === 1 && !avatar ? "Recommended for this photo" : undefined} aria-pressed={selected === i} disabled={busy}
            className="relative min-w-0 rounded-md text-xs font-medium leading-4">
            <Preview photo={preview} base={original} strength={i && selected && !compare ? strength : 100}
              className={`mb-1.5 aspect-[4/5] w-full rounded-md bg-zinc-100 object-contain dark:bg-zinc-800 ${selected === i ? "ring-2 ring-violet-600 ring-offset-1" : ""}`} />
            {selected === i && <Check size={20} strokeWidth={3} className="absolute right-1 top-1 rounded-full bg-violet-600 p-1 text-white" />}
            {!avatar && i === 1 && <Sparkles aria-hidden="true" size={13} className="mr-1 inline text-violetBrand dark:text-violet-300" />}
            <span className="break-words">{name}</span>
          </button>
        ))}
      </div>
      {status}
      {!avatar && !!selected && <div className="mt-2">{intensity}</div>}
      {(avatar || selected !== 0) && (
        <div className="mt-1 flex flex-wrap items-center justify-end gap-2">
          {!avatar && <button type="button" disabled={busy} className="mr-auto flex min-h-10 items-center gap-1 text-xs font-medium"
            onClick={() => { setSplit(50); setCompare(true); }}><ScanSearch size={16} /> Compare</button>}
          {!!selected && <button type="button" disabled={busy} className="grid size-10 place-items-center rounded-full hover:bg-black/5"
            title="Download photo" aria-label="Download photo" onClick={() => void applyChoice("download")}><Download size={18} /></button>}
          <Btn size="sm" loading={busy} disabled={disabled} onClick={() => void applyChoice("use")}>
            {avatar ? selected ? "Use as profile photo" : "Use original" : "Use this photo"}
          </Btn>
        </div>
      )}
      {compare && <Dialog open className="relative z-[145]" onClose={() => setCompare(false)}>
        <DialogBackdrop className="fixed inset-0 bg-black/65" />
        <div className="fixed inset-0 flex items-center justify-center p-3">
          <DialogPanel className="tly-ui max-h-full w-full max-w-2xl overflow-y-auto rounded-xl bg-white p-4 text-ink shadow-xl dark:bg-zinc-900 dark:text-white">
            <header className="mb-2 flex items-center justify-between gap-2">
              <DialogTitle className="font-display text-lg font-bold">Compare looks</DialogTitle>
              <Btn size="sm" onClick={() => setCompare(false)}>Done</Btn>
            </header>
            <div className="relative isolate overflow-hidden rounded-md bg-zinc-950 focus-within:ring-2 focus-within:ring-violet-600">
              <Preview label="Original photo" photo={original} className="h-[min(56dvh,580px)] w-full object-contain" />
              <div className="absolute inset-0 bg-zinc-950" style={{ clipPath: `inset(0 0 0 ${split}%)` }}>
                <Preview label={choice.name + " preview"} base={original} photo={choice.preview} strength={strength} className="size-full object-contain" />
              </div>
              <div style={{ left: split + "%" }} className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-white shadow">
                <MoveHorizontal size={36} className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white p-2 text-zinc-950 shadow" />
              </div>
              <input type="range" aria-label="Before and after" min="0" max="100" value={split} aria-valuetext={split + "% original"}
                className="absolute inset-0 size-full cursor-ew-resize opacity-0" onChange={e => setSplit(e.target.valueAsNumber)} />
            </div>
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-xs font-semibold">
              <button type="button" className="min-h-10 text-left aria-pressed:text-violet-600" aria-pressed={split === 100} onClick={() => setSplit(100)}>Original</button>
              <div className="flex items-center font-normal tabular-nums">
                <button type="button" aria-label="Previous look" title="Previous look" disabled={busy}
                  className="grid size-10 place-items-center" onClick={() => step(-1)}><ChevronLeft size={18} /></button>
                <span>{selected} / {choices.length - 1}</span>
                <button type="button" aria-label="Next look" title="Next look" disabled={busy}
                  className="grid size-10 place-items-center" onClick={() => step(1)}><ChevronRight size={18} /></button>
              </div>
              <button type="button" className="min-h-10 text-right aria-pressed:text-violet-600" aria-live="polite" aria-pressed={split === 0} onClick={() => setSplit(0)}>{choice.name}</button>
            </div>
            {intensity}
            {status}
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button type="button" disabled={busy} className="flex min-h-10 items-center gap-2 text-sm font-medium"
                onClick={() => void applyChoice("compare")}>
                <Download size={16} /> Save before &amp; after
              </button>
              {share && <button type="button" disabled={busy} className="grid size-10 place-items-center rounded-full hover:bg-black/5"
                title="Share before & after" aria-label="Share before & after" onClick={() => void applyChoice("share")}>
                <Share2 size={18} />
              </button>}
            </div>
          </DialogPanel>
        </div>
      </Dialog>}
    </div>
  );
}
