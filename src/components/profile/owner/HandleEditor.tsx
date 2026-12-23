// The page's address, thin.ly/@handle: typed, checked once typing pauses, and
// saved with a button, because links already shared to the old address stop
// working. In Page settings, and behind the pencil on the address under the
// name (HandleEdit, 2026-12-21: it was the one thing in the hero without one).
import { checkHandle, updateProfile } from "@/apis/profile";
import { cx, inputClass } from "@/components/copilot/classes";
import { Btn } from "@/components/copilot/ui";
import { BRAND_CLAIMS_ROUTE, brandClaimsPath } from "@/routes";
import { handleCharacters, typedUnusable } from "@/utils/handles";
import { getCachedUser, setCachedUser } from "@/utils/userCache";
import { Check, Loader2 } from "lucide-react";
import { type ReactNode, useEffect, useId, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useOwnerPage } from "./ownerContext";

const HANDLE_REASONS: Record<string, string> = {
  too_short: "Use at least 2 characters.",
  too_long: "Use 30 characters at most.",
  invalid: "Use letters a–z, numbers, dots, dashes and underscores.",
  reserved: "That address is reserved.",
  locked: "Your handle is locked while your organization is verified.",
  taken: "Someone already has that address.",
};

type CheckState = { state: "idle" | "checking" | "ok" | "bad"; message?: ReactNode };

export default function HandleEditor({
  open = true,
  onSaved,
}: {
  /** Starts again from the saved address each time this turns true. */
  open?: boolean;
  /** Called once the new address is saved, before the page moves to it. */
  onSaved?: () => void;
}) {
  const { token, payload, save } = useOwnerPage();
  const navigate = useNavigate();
  const id = useId();
  const [handle, setHandle] = useState(payload.handle);
  const [check, setCheck] = useState<CheckState>({ state: "idle" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // The last thing typed can't be in an address. Says which characters can, until something goes in.
  const [refused, setRefused] = useState(false);
  const changed = handle !== payload.handle.toLowerCase() && handle !== payload.handle;

  const type = (typed: string) => {
    setRefused(typedUnusable(typed, handle));
    setHandle(handleCharacters(typed));
  };

  useEffect(() => {
    if (!open) return;
    setHandle(payload.handle);
    setRefused(false);
    setCheck({ state: "idle" });
    setError(null);
  }, [open, payload.handle]);

  // Is the new address free? Asked once typing pauses.
  useEffect(() => {
    if (!changed) {
      setCheck({ state: "idle" });
      return;
    }
    setCheck({ state: "checking" });
    let current = true;
    const timer = window.setTimeout(() => {
      checkHandle(token, handle)
        .then((result) => {
          if (!current) return;
          if (result.reason === "protected") {
            const brand = result.brand_handle ?? handle;
            setCheck({
              state: "bad",
              message: (
                <span className="break-words">
                  @{brand} is protected{result.brand_name && ` for ${result.brand_name}`}.{" "}
                  <Link className="font-semibold underline" to={brandClaimsPath(brand)}>Claim this brand handle</Link>
                </span>
              ),
            });
            return;
          }
          setCheck(
            result.available
              ? { state: "ok", message: "It's free." }
              : { state: "bad", message: HANDLE_REASONS[result.reason ?? ""] ?? "That address can't be used." },
          );
        })
        .catch(() => current && setCheck({ state: "bad", message: "Couldn't check that address. Try again." }));
    }, 400);
    return () => {
      current = false;
      window.clearTimeout(timer);
    };
  }, [handle, changed, token]);

  const saveHandle = async () => {
    if (check.state !== "ok") return;
    setSaving(true);
    setError(null);
    try {
      const updated = await save("page address", () => updateProfile(token, { handle }));
      const cached = getCachedUser();
      if (cached) setCachedUser({ ...cached, handle: updated.handle });
      onSaved?.();
      navigate(`/@${updated.handle}`, { replace: true });
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : "That address didn't save. Try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="flex items-center rounded-xl border border-dashline bg-canvas-2 pl-3.5 focus-within:border-ink dark:border-zinc-700 dark:bg-zinc-900">
        <span className="font-mono text-[13px] text-ink-3">thin.ly/@</span>
        <label className="sr-only" htmlFor={`${id}-handle`}>
          Page address
        </label>
        <input
          id={`${id}-handle`}
          value={handle}
          onChange={(event) => type(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              saveHandle();
            }
          }}
          className={cx(inputClass, "border-0 bg-transparent pl-0.5 font-mono shadow-none focus:shadow-none dark:bg-transparent")}
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          aria-invalid={check.state === "bad"}
          aria-describedby={`${id}-note`}
        />
      </div>
      <p id={`${id}-note`} role="status" className={cx("mt-1.5 flex items-center gap-1.5 text-[12.5px]", check.state === "bad" ? "text-coral-d dark:text-coral" : "text-ink-3")}>
        {!refused && check.state === "checking" && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
        {!refused && check.state === "ok" && <Check className="h-3.5 w-3.5 text-mint-d" aria-hidden="true" />}
        {refused
          ? HANDLE_REASONS.invalid
          : check.state === "idle"
            ? "Changing it changes your page's link: links you've already shared to the old address stop working."
            : check.state === "checking"
              ? "Checking…"
              : check.message}
      </p>
      {!changed && <Link to={BRAND_CLAIMS_ROUTE} className="text-[13px] font-medium underline">Manage brand claims</Link>}
      {changed && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Btn variant="primary" size="sm" disabled={check.state !== "ok"} loading={saving} onClick={saveHandle}>
            Save address
          </Btn>
          <Btn variant="ghost" size="sm" onClick={() => type(payload.handle)}>
            Keep thin.ly/@{payload.handle}
          </Btn>
        </div>
      )}
      {error && (
        <p role="alert" className="mt-2 text-[12.5px] text-coral-d">
          {error}
        </p>
      )}
    </div>
  );
}
