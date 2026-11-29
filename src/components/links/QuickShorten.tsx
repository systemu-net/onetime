// Shorten a link the way short links always worked: paste, press Enter, and
// the short link is already on the clipboard. Nothing opens, nothing navigates;
// the box clears and waits for the next one. Used on Home and on the Links page.

import { SHORT_URL } from "@/apis/config";
import { shortenApi } from "@/apis/shorten";
import { CopyButton } from "@/components/copilot/ui";
import { LINKS_ROUTE } from "@/routes";
import { readDaily, writeDaily } from "@/utils/dailyMemory";
import { NOT_A_WEB_ADDRESS, normalizeWebAddress } from "@/utils/webAddress";
import { Check, ExternalLink, Link2 } from "lucide-react";
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

export interface MadeLink {
  code: string;
  shortUrl: string;
  destination: string;
}

const MADE_KEY = "thinly:home:made-today";

export function QuickShorten({
  token,
  onCreated,
  showMadeToday = true,
  onOpenSettings,
  aside,
  inputRef,
  footer,
}: {
  token: string;
  onCreated?: (made: MadeLink) => void;
  /** Home keeps today's links under the box; the Links page lists them itself. */
  showMadeToday?: boolean;
  /** Open the new link's settings in place; without it, "QR code & settings" goes to Links. */
  onOpenSettings?: (code: string) => void;
  /** Extra controls on the title line, e.g. "More options". */
  aside?: ReactNode;
  /** Lets the page focus the box (a keyboard shortcut, an empty state). */
  inputRef?: React.RefObject<HTMLInputElement>;
  /** A line at the bottom of the box (the own-domain nudge). */
  footer?: ReactNode;
}) {
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<(MadeLink & { copied: boolean }) | null>(null);
  const [made, setMade] = useState<MadeLink[]>(() => (showMadeToday ? readDaily<MadeLink[]>(MADE_KEY, []) : []));
  const ownRef = useRef<HTMLInputElement>(null);
  const input = inputRef ?? ownRef;

  // On a computer the cursor is already in the box: paste, Enter, done.
  useEffect(() => {
    if (window.matchMedia?.("(min-width: 1024px)").matches) input.current?.focus({ preventScroll: true });
  }, [input]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const destination = normalizeWebAddress(url);
    if (!destination) {
      setError(NOT_A_WEB_ADDRESS);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const [response, failure] = await shortenApi(token, { link: { original_url: destination } });
      if (failure || typeof response === "string" || !response.ok) {
        setError((typeof failure === "string" && failure) || "Couldn't shorten that link. Try again.");
        return;
      }
      const data = await response.json();
      const code: string | undefined = data?.link?.lookup_code ?? data?.lookup_code;
      if (!code) {
        setError("The link was made, but its address didn't come back. Find it in Links.");
        return;
      }
      // On the customer's own domain when they have one live (go.yourbrand.com/abc).
      const item = { code, shortUrl: (data?.link?.short_url as string | undefined) || `${SHORT_URL}/${code}`, destination };
      let copied = false;
      try {
        await navigator.clipboard.writeText(item.shortUrl);
        copied = true;
      } catch {
        /* the Copy button is right there */
      }
      setResult({ ...item, copied });
      if (showMadeToday) {
        const next = [item, ...made.filter((m) => m.code !== code)].slice(0, 6);
        setMade(next);
        writeDaily(MADE_KEY, next);
      }
      setUrl("");
      input.current?.focus();
      onCreated?.(item);
    } finally {
      setBusy(false);
    }
  };

  const earlier = made.filter((m) => m.code !== result?.code).slice(0, 5);
  const settingsClass =
    "inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-[12.5px] font-medium text-white hover:bg-white/20";

  return (
    <section aria-labelledby="shorten-heading" className="rounded-bento bg-ink p-5 text-canvas-2 shadow-bento-sm dark:bg-zinc-900 sm:p-6">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
        <Link2 className="size-5 text-lilac" aria-hidden="true" />
        <h2 id="shorten-heading" className="font-display text-[18px] font-bold tracking-[-0.01em]">
          Shorten a link
        </h2>
        <span className="basis-full text-[12.5px] text-canvas-2/60 sm:basis-auto">
          Paste, press Enter — it's copied the moment it's ready
        </span>
        {aside && <span className="ml-auto">{aside}</span>}
      </div>

      <form onSubmit={submit} className="mt-3 flex flex-col gap-2 sm:flex-row">
        <label htmlFor="quick-url" className="sr-only">
          Long link to shorten
        </label>
        <input
          ref={input}
          id="quick-url"
          type="text"
          inputMode="url"
          autoComplete="off"
          spellCheck={false}
          value={url}
          onChange={(event) => {
            setUrl(event.target.value);
            if (error) setError(null);
          }}
          placeholder="Paste a long link here"
          className="min-w-0 flex-1 rounded-full border border-white/15 bg-white/[0.08] px-5 py-3 font-mono text-[14px] text-white outline-none transition placeholder:text-white/45 focus:border-lilac focus:bg-white/[0.12]"
        />
        <button
          type="submit"
          disabled={busy}
          className="inline-flex items-center justify-center gap-1.5 rounded-full bg-gradient-to-br from-violetBrand to-violetBrand-2 px-6 py-3 text-[14.5px] font-semibold text-white transition hover:shadow-[0_8px_24px_rgba(124,58,237,0.45)] disabled:opacity-60"
        >
          {busy ? "Shortening…" : "Shorten"}
        </button>
      </form>

      {error && (
        <p role="alert" className="mt-2.5 text-[13.5px] text-coral-2">
          {error}
        </p>
      )}

      {result && (
        <div role="status" className="mt-4 rounded-2xl bg-white/[0.07] p-4">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <a
              href={result.shortUrl}
              target="_blank"
              rel="noreferrer"
              className="break-all font-mono text-[17px] font-semibold text-white underline-offset-4 hover:underline"
            >
              {result.shortUrl.replace(/^https?:\/\//, "")}
            </a>
            {result.copied && (
              <span className="inline-flex items-center gap-1 rounded-full bg-mint/20 px-2.5 py-0.5 text-[12px] font-medium text-mint">
                <Check className="size-3.5" aria-hidden="true" /> Copied
              </span>
            )}
          </div>
          <div className="mt-1 truncate text-[12.5px] text-white/55">→ {result.destination}</div>
          <div className="mt-3 flex flex-wrap gap-2">
            <CopyButton text={result.shortUrl} label="Copy" variant="onDark" />
            <a href={result.shortUrl} target="_blank" rel="noreferrer" className={settingsClass}>
              <ExternalLink className="size-3.5" aria-hidden="true" /> Open
            </a>
            {onOpenSettings ? (
              <button type="button" onClick={() => onOpenSettings(result.code)} className={settingsClass}>
                QR code & settings
              </button>
            ) : (
              <Link to={`${LINKS_ROUTE}?lookup=${encodeURIComponent(result.code)}`} className={settingsClass}>
                QR code & settings
              </Link>
            )}
          </div>
        </div>
      )}

      {showMadeToday && earlier.length > 0 && (
        <div className="mt-4">
          <div className="text-[12px] font-medium uppercase tracking-[0.08em] text-white/45">Made today</div>
          <ul className="mt-1.5 divide-y divide-white/10">
            {earlier.map((item) => (
              <li key={item.code} className="flex items-center gap-3 py-2">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-mono text-[13.5px] text-white">{item.shortUrl.replace(/^https?:\/\//, "")}</span>
                  <span className="block truncate text-[12px] text-white/45">{item.destination}</span>
                </span>
                <CopyButton text={item.shortUrl} label="Copy" variant="onDark" iconOnly />
              </li>
            ))}
          </ul>
        </div>
      )}

      {footer}
    </section>
  );
}
