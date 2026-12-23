// The homepage's "claim your page" box: thin.ly/@ and the name you'd like,
// checked as you type, and a button that takes the name to sign-up. The
// register page reads it from ?handle= and sends it with the new account;
// if it has gone by then, the account gets the usual address instead.

import { checkHandleAvailability } from "@/apis/profile";
import { buttonClass, cx } from "@/components/copilot/classes";
import { brandClaimsPath, REGISTER_ROUTE } from "@/routes";
import { HANDLE_MAX, claimSearch, cleanHandleInput, handleProblem, typedUnusable } from "@/utils/handles";
import { ArrowRight, Check, Loader2 } from "lucide-react";
import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

const REASONS: Record<string, string> = {
  too_short: "Use at least 2 characters.",
  too_long: "Use 30 characters at most.",
  invalid: "Use letters a–z, numbers, dots, dashes and underscores.",
  reserved: "That name is reserved. Try another.",
  taken: "Someone already has that name. Try another.",
};

type Status =
  | { state: "idle" }
  | { state: "checking" }
  | { state: "available" }
  | { state: "protected"; handle: string; name?: string | null }
  | { state: "unavailable"; reason: string }
  // Couldn't ask (too many checks, or offline). Claiming still works: sign-up checks again.
  | { state: "unknown" };

/** Wait this long after the last key before asking. */
const PAUSE_MS = 350;

export default function ClaimHandleBox() {
  const navigate = useNavigate();
  const inputId = useId();
  const statusId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [handle, setHandle] = useState("");
  const [status, setStatus] = useState<Status>({ state: "idle" });
  const [nudge, setNudge] = useState(false);
  // The last thing typed can't be in an address. Says which characters can, until something goes in.
  const [refused, setRefused] = useState(false);

  useEffect(() => {
    setNudge(false);
    if (!handle) {
      setStatus({ state: "idle" });
      return;
    }
    const problem = handleProblem(handle);
    // A first letter shouldn't flash "too short": problems show after the pause too.
    setStatus(problem ? { state: "idle" } : { state: "checking" });
    let current = true;
    const timer = window.setTimeout(() => {
      if (problem) {
        setStatus({ state: "unavailable", reason: problem });
        return;
      }
      checkHandleAvailability(handle)
        .then((result) => {
          if (!current) return;
          if (result.reason === "protected") {
            setStatus({ state: "protected", handle: result.brand_handle ?? handle, name: result.brand_name });
            return;
          }
          setStatus(result.available ? { state: "available" } : { state: "unavailable", reason: result.reason ?? "invalid" });
        })
        .catch(() => current && setStatus({ state: "unknown" }));
    }, PAUSE_MS);
    return () => {
      current = false;
      window.clearTimeout(timer);
    };
  }, [handle]);

  const claim = (event: FormEvent) => {
    event.preventDefault();
    setRefused(false);
    if (status.state === "protected") {
      navigate(brandClaimsPath(status.handle));
      return;
    }
    const problem = handle ? handleProblem(handle) : null;
    if (!handle || problem || status.state === "unavailable") {
      if (!handle) setNudge(true);
      if (problem) setStatus({ state: "unavailable", reason: problem });
      inputRef.current?.focus();
      return;
    }
    // focusEmail: the register page starts at the top, ready for the email (as Boost does).
    navigate(`${REGISTER_ROUTE}${claimSearch(handle)}`, { state: { focusEmail: true } });
  };

  const unavailable = status.state === "unavailable" || status.state === "protected";

  return (
    <form onSubmit={claim} noValidate className="mx-auto mt-8 w-full max-w-xl lg:mx-0">
      <div
        className={cx(
          "flex flex-col gap-2 rounded-[26px] border bg-canvas-2 p-2 shadow-bento-sm transition sm:flex-row sm:items-center sm:rounded-full dark:bg-zinc-900",
          unavailable
            ? "border-coral focus-within:border-coral-d focus-within:shadow-[0_0_0_4px_rgba(181,74,49,0.14)] dark:border-coral-d"
            : "border-dashline focus-within:border-violetBrand focus-within:shadow-[0_0_0_4px_rgba(124,58,237,0.14)] dark:border-zinc-700 dark:focus-within:border-violetBrand-2",
        )}
      >
        <div className="flex min-w-0 flex-1 items-center">
          <label htmlFor={inputId} className="shrink-0 cursor-text pl-4 font-mono text-[15px] text-ink-3 dark:text-zinc-400">
            <span className="sr-only">Your page address: </span>thin.ly/@
          </label>
          <input
            ref={inputRef}
            id={inputId}
            name="handle"
            value={handle}
            onChange={(event) => {
              setRefused(typedUnusable(event.target.value, handle));
              setHandle(cleanHandleInput(event.target.value));
            }}
            placeholder="yourname"
            maxLength={HANDLE_MAX}
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="go"
            aria-invalid={unavailable}
            aria-describedby={statusId}
            className="min-w-0 flex-1 bg-transparent py-3 pl-0.5 pr-3 font-mono text-[15px] text-ink outline-none placeholder:text-ink-4 dark:text-zinc-100 dark:placeholder:text-zinc-500"
          />
        </div>
        <button type="submit" className={buttonClass("brand", "lg", "w-full sm:w-auto")}>
          {status.state === "protected" ? "Start a brand claim" : "Claim my page"} <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <p
        id={statusId}
        role="status"
        className={cx(
          "mt-2.5 flex min-h-[20px] items-center justify-center gap-1.5 text-[13px] lg:justify-start",
          unavailable ? "text-coral-d dark:text-coral" : "text-ink-3 dark:text-zinc-400",
        )}
      >
        {refused ? REASONS.invalid : <StatusLine handle={handle} status={status} nudge={nudge} />}
      </p>
    </form>
  );
}

function StatusLine({ handle, status, nudge }: { handle: string; status: Status; nudge: boolean }) {
  switch (status.state) {
    case "checking":
      // The same words on every key, so a screen reader isn't read each letter.
      return (
        <>
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          Checking…
        </>
      );
    case "available":
      return (
        <>
          <Check className="h-3.5 w-3.5 text-mint-d dark:text-mint" aria-hidden="true" />
          <span>
            <span className="font-semibold text-ink dark:text-zinc-100">thin.ly/@{handle}</span> is available.
          </span>
        </>
      );
    case "protected":
      return (
        <span className="break-words">
          @{status.handle} is protected{status.name && ` for ${status.name}`}. Only authorized representatives can claim it.
        </span>
      );
    case "unavailable":
      return <>{REASONS[status.reason] ?? "That name can't be used. Try another."}</>;
    case "unknown":
      return <>Couldn&apos;t check that name just now. You can still claim it.</>;
    default:
      return <>{nudge ? "Type the name you'd like for your page first." : "Pick your page's name. You can change it later."}</>;
  }
}
