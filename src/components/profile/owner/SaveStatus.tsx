// "Saving…", "Saved", or what went wrong with a way to try again, in the
// owner bar. Edits save as you go, so this is the only confirmation needed.
import { Check, Loader2, RotateCcw, TriangleAlert, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useOwnerPage } from "./ownerContext";

export default function SaveStatus({ compact = false }: { compact?: boolean }) {
  const { status, dismissError } = useOwnerPage();
  // "Saved" shows for a moment after each save, then gets out of the way.
  const [recent, setRecent] = useState(false);
  useEffect(() => {
    if (!status.savedAt) return;
    setRecent(true);
    const timer = window.setTimeout(() => setRecent(false), 2400);
    return () => window.clearTimeout(timer);
  }, [status.savedAt]);

  if (status.error) {
    return (
      <span role="alert" className="inline-flex max-w-[360px] items-center gap-1.5 rounded-full bg-coral-2 py-1 pl-2.5 pr-1 text-[12.5px] font-medium text-coral-d">
        <TriangleAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span className={compact ? "sr-only" : "truncate"}>{status.error.message}</span>
        {status.error.retry && (
          <button
            type="button"
            onClick={status.error.retry}
            className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 hover:bg-white/60"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" /> Try again
          </button>
        )}
        <button type="button" onClick={dismissError} aria-label="Dismiss" className="rounded-full p-1 hover:bg-white/60">
          <X className="h-3 w-3" aria-hidden="true" />
        </button>
      </span>
    );
  }

  return (
    <span role="status" className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-ink-3" aria-live="polite">
      {status.pending > 0 ? (
        <>
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          <span className={compact ? "sr-only" : undefined}>Saving…</span>
        </>
      ) : recent ? (
        <>
          <Check className="h-3.5 w-3.5 text-mint-d" aria-hidden="true" />
          <span className={compact ? "sr-only" : undefined}>Saved</span>
        </>
      ) : null}
    </span>
  );
}
