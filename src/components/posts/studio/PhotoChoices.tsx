import { Btn, Modal } from "@/components/copilot/ui";
import { Check, Download, ScanSearch } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { suggestions } from "./enhance";

type Props = {
  url: string;
  subject?: string;
  avatar?: boolean;
  onChoose: (file?: File) => void;
};

export default function PhotoChoices({ url, subject = "other", avatar = false, onChoose }: Props) {
  const [choices, setChoices] = useState<Awaited<ReturnType<typeof suggestions>>>([]);
  const [selected, select] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [compare, setCompare] = useState(false);
  const [before, setBefore] = useState(false);
  const active = useRef(false);
  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);
  // Lock the displayed looks while one is selected. Returning to Original
  // lets the latest subject hint take effect.
  useEffect(() => {
    if (selected !== 0) return;
    const controller = new AbortController();
    const { signal } = controller;
    suggestions(url, subject, avatar, signal).then(results => {
      if (!signal.aborted) {
        setChoices(results);
        setError("");
      }
    }).catch(() => {
      if (!signal.aborted) setError("This photo can't be enhanced here.");
    });
    return () => controller.abort();
  }, [url, subject, avatar, selected]);

  async function applyChoice(download: boolean) {
    if (selected === 0) return onChoose();
    setBusy(true);
    setError("");
    try {
      const file = await choices[selected].makeFile();
      if (!active.current) return;
      if (!download) return onChoose(file);
      const anchor = document.createElement("a");
      anchor.download = file.name;
      anchor.href = URL.createObjectURL(file);
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(anchor.href), 30000);
    } catch {
      setError("Couldn't prepare the photo. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      {avatar && choices[selected] && (
        <img alt="Profile preview" src={choices[selected].preview} className="mx-auto mb-4 aspect-square w-40 rounded-full object-cover" />
      )}
      {!choices.length && !error && <p role="status" className="py-2 text-sm">Finding the best light...</p>}
      <div className="grid grid-cols-3 gap-2" role="group" aria-label="Photo looks">
        {choices.map(({ name, preview }, i) => (
          <button type="button" key={i} onClick={() => select(i)} aria-pressed={selected === i} disabled={busy}
            className="relative min-w-0 rounded-md text-xs font-medium leading-4">
            <img src={preview} alt="" className={`mb-2 aspect-[4/5] w-full rounded-md bg-zinc-100 object-contain dark:bg-zinc-800 ${selected === i ? "ring-2 ring-violet-600 ring-offset-1" : ""}`} />
            {selected === i && <Check size={20} strokeWidth={3} className="absolute right-1 top-1 rounded-full bg-violet-600 p-1 text-white" />}
            <span className="break-words">{name}</span>
          </button>
        ))}
      </div>
      {error && <p role="status" className="mt-2 text-sm">{error}</p>}
      {(avatar || selected !== 0) && (
        <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
          {!avatar && <button type="button" className="mr-auto flex min-h-10 items-center gap-1 text-xs font-medium"
            onClick={() => { setBefore(false); setCompare(true); }}><ScanSearch size={16} /> Compare</button>}
          {!!selected && <button type="button" disabled={busy} className="grid size-10 place-items-center rounded-full hover:bg-black/5"
            title="Download photo" aria-label="Download photo" onClick={() => void applyChoice(true)}><Download size={18} /></button>}
          <Btn size="sm" loading={busy} onClick={() => void applyChoice(false)}>
            {avatar ? selected ? "Use as profile photo" : "Use original" : "Use this photo"}
          </Btn>
        </div>
      )}
      {compare && <Modal open title="Compare looks" layer="z-[145]" onClose={() => setCompare(false)}
        footer={<Btn size="sm" onClick={() => setCompare(false)}>Done</Btn>}>
        <img alt="Photo comparison" src={choices[before ? 0 : selected].preview}
          className="h-[min(48dvh,480px)] w-full rounded-md bg-black object-contain" />
        <div className="mt-3 flex rounded-lg bg-black/5 p-1 dark:bg-white/10">
          {[0, selected].map(i => <button key={i} type="button" aria-pressed={before === (i === 0)}
            className="min-h-10 flex-1 rounded-md text-sm font-medium aria-pressed:bg-white aria-pressed:shadow-sm dark:aria-pressed:bg-zinc-700"
            onClick={() => setBefore(i === 0)}>{choices[i].name}</button>)}
        </div>
      </Modal>}
    </div>
  );
}
