// Hidden words, in the owner's Page settings (CREATOR_PAGES.md §11, phase 4):
// the words and phrases that hold a comment for their review, and the way to
// what's waiting. Each change saves at once, like everything on the page.
import { updateProfile } from "@/apis/profile";
import { cx, inputClass } from "@/components/copilot/classes";
import { Btn } from "@/components/copilot/ui";
import { useOwnerPage } from "@/components/profile/owner/ownerContext";
import { ChevronRight, X } from "lucide-react";
import { type FormEvent, useState } from "react";
import { addWords, LIMIT, removeWord } from "./hiddenWordsInput";

export default function HiddenWordsSettings({ onReview }: { onReview: () => void }) {
  const { token, payload, save, patchPayload } = useOwnerPage();
  const words = payload.hidden_words ?? [];
  const held = payload.held_comments_count ?? 0;
  // On unless the owner switches it off.
  const offensive = payload.hide_offensive_comments !== false;
  const [draft, setDraft] = useState("");
  const [note, setNote] = useState<string | null>(null);

  const setOffensive = async (on: boolean) => {
    patchPayload((page) => ({ ...page, hide_offensive_comments: on }));
    try {
      await save("offensive words setting", () => updateProfile(token, { hide_offensive_comments: on }), () => void setOffensive(on));
    } catch {
      patchPayload((page) => ({ ...page, hide_offensive_comments: !on }));
    }
  };

  const store = async (next: string[], before: string[]) => {
    patchPayload((page) => ({ ...page, hidden_words: next }));
    try {
      const saved = await save("hidden words", () => updateProfile(token, { hidden_words: next }), () => void store(next, before));
      patchPayload((page) => ({ ...page, hidden_words: saved.hidden_words ?? next }));
    } catch {
      patchPayload((page) => ({ ...page, hidden_words: before }));
    }
  };

  const add = (event: FormEvent) => {
    event.preventDefault();
    const result = addWords(words, draft);
    setNote(result.problem);
    if (!result.problem) setDraft("");
    if (result.added > 0) void store(result.list, words);
  };

  return (
    <section aria-labelledby="settings-comments" className="mt-7">
      <h3 id="settings-comments" className="text-[13.5px] font-semibold">
        Comments
      </h3>
      <label className="mt-2 flex cursor-pointer items-start gap-3 rounded-xl border border-dashline bg-canvas-2 p-3.5 dark:border-zinc-700 dark:bg-zinc-900">
        <input type="checkbox" className="peer sr-only" checked={offensive} onChange={(event) => void setOffensive(event.target.checked)} />
        <span
          aria-hidden="true"
          className="mt-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full bg-black/15 p-0.5 transition peer-checked:bg-ink peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-violetBrand dark:bg-white/15 dark:peer-checked:bg-zinc-100"
        >
          <span className={cx("h-4 w-4 rounded-full bg-white shadow transition dark:bg-zinc-900", offensive && "translate-x-4")} />
        </span>
        <span>
          <span className="block text-[13.5px] font-medium">Hold common offensive words</span>
          <span className="block text-[12.5px] text-ink-3 dark:text-zinc-400">
            {offensive
              ? "Comments with slurs, threats, sexual harassment or urging self-harm wait for you to review. Everyday swearing still shows."
              : "Off: only your own hidden words below hold a comment."}
          </span>
        </span>
      </label>
      <div className="mt-2 rounded-xl border border-dashline bg-canvas-2 p-3.5 dark:border-zinc-700 dark:bg-zinc-900">
        <p className="text-[13.5px] font-medium">Hidden words</p>
        <p className="mt-0.5 text-[12.5px] text-ink-3 dark:text-zinc-400">
          New comments with any of these wait for you to review. Whoever wrote one still sees it, so they aren't tipped off.
          Capitals, accents and tricks like b4d or b.a.d don't get past it.
        </p>
        {words.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Your hidden words">
            {words.map((word) => (
              <li
                key={word}
                className="inline-flex max-w-full items-center gap-1 rounded-full bg-black/[0.05] py-1 pl-2.5 pr-1 text-[12.5px] dark:bg-white/10"
              >
                <span className="truncate">{word}</span>
                <button
                  type="button"
                  onClick={() => void store(removeWord(words, word), words)}
                  aria-label={`Stop hiding “${word}”`}
                  className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-ink-3 hover:bg-black/10 hover:text-ink dark:hover:bg-white/15 dark:hover:text-white"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <form onSubmit={add} className="mt-3 flex gap-2">
          <label className="sr-only" htmlFor="hidden-word">
            Add a word or phrase
          </label>
          <input
            id="hidden-word"
            value={draft}
            onChange={(event) => {
              setDraft(event.target.value);
              setNote(null);
            }}
            placeholder="Add a word or phrase"
            autoComplete="off"
            className={cx(inputClass, "min-w-0 flex-1")}
          />
          <Btn type="submit" variant="soft" size="sm" disabled={!draft.trim() || words.length >= LIMIT}>
            Add
          </Btn>
        </form>
        <p className={cx("mt-1.5 text-[12px]", note ? "text-coral-d" : "text-ink-3 dark:text-zinc-400")} role={note ? "alert" : undefined}>
          {note ?? `Paste several at once with commas between them. ${words.length} of ${LIMIT}.`}
        </p>
      </div>
      <button
        type="button"
        onClick={onReview}
        className="mt-2 flex w-full items-center gap-3 rounded-xl border border-dashline bg-canvas-2 p-3.5 text-left transition hover:border-ink-3 dark:border-zinc-700 dark:bg-zinc-900"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-[13.5px] font-medium">Waiting for your review</span>
          <span className="block text-[12.5px] text-ink-3 dark:text-zinc-400">
            {held === 0 ? "Nothing right now." : `${held} ${held === 1 ? "comment is" : "comments are"} waiting.`}
          </span>
        </span>
        {held > 0 && <span className="rounded-full bg-violetBrand px-2 py-0.5 text-[12px] font-bold text-white">{held}</span>}
        <ChevronRight className="h-4 w-4 shrink-0 text-ink-3" aria-hidden="true" />
      </button>
    </section>
  );
}
