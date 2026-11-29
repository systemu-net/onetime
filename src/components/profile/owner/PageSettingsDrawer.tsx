// The page's settings that aren't on the page itself: its address, whether
// visitors can see it, and the way to money and plans. Everything you see on
// the page is edited where it is.
import { checkHandle, updateProfile } from "@/apis/profile";
import { cx, inputClass } from "@/components/copilot/classes";
import { Btn, Drawer } from "@/components/copilot/ui";
import { BILLING_ROUTE, EARNINGS_ROUTE, MEMBERS_ROUTE } from "@/routes";
import { getCachedUser, setCachedUser } from "@/utils/userCache";
import { ArrowUpRight, Check, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import HiddenWordsSettings from "@/components/social/HiddenWordsSettings";
import { useOwnerPage } from "./ownerContext";

const HANDLE_REASONS: Record<string, string> = {
  too_short: "Use at least 2 characters.",
  too_long: "Use 30 characters at most.",
  invalid: "Use letters, numbers, dots, dashes and underscores.",
  reserved: "That address is reserved.",
  taken: "Someone already has that address.",
};

type Check = { state: "idle" | "checking" | "ok" | "bad"; message?: string };

export default function PageSettingsDrawer({
  open,
  onClose,
  onReviewHeld,
}: {
  open: boolean;
  onClose: () => void;
  /** Phase 4: what the hidden words held, waiting for review. */
  onReviewHeld: () => void;
}) {
  const { token, payload, save, patchPayload } = useOwnerPage();
  const navigate = useNavigate();
  const [handle, setHandle] = useState(payload.handle);
  const [check, setCheck] = useState<Check>({ state: "idle" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const changed = handle !== payload.handle.toLowerCase() && handle !== payload.handle;

  useEffect(() => {
    if (!open) return;
    setHandle(payload.handle);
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
      onClose();
      navigate(`/@${updated.handle}`, { replace: true });
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : "That address didn't save. Try again.");
    } finally {
      setSaving(false);
    }
  };

  const isPublic = payload.is_public !== false;
  const setPublic = async (on: boolean) => {
    patchPayload((page) => ({ ...page, is_public: on }));
    try {
      await save("page's visibility", () => updateProfile(token, { privacy: { is_public: on } }), () => setPublic(on));
    } catch {
      patchPayload((page) => ({ ...page, is_public: !on }));
    }
  };

  // Phase 4: whether visitors see how many people follow the page.
  const showFollowers = payload.show_followers !== false;
  const setShowFollowers = async (on: boolean) => {
    patchPayload((page) => ({ ...page, show_followers: on }));
    try {
      await save("followers setting", () => updateProfile(token, { privacy: { show_followers: on } }), () => setShowFollowers(on));
    } catch {
      patchPayload((page) => ({ ...page, show_followers: !on }));
    }
  };

  return (
    <Drawer open={open} onClose={onClose} title="Page settings" subtitle="Everything else is edited right on your page." width="max-w-md">
      <section aria-labelledby="settings-address">
        <h3 id="settings-address" className="text-[13.5px] font-semibold">
          Page address
        </h3>
        <div className="mt-2 flex items-center rounded-xl border border-dashline bg-canvas-2 pl-3.5 focus-within:border-ink dark:border-zinc-700 dark:bg-zinc-900">
          <span className="font-mono text-[13px] text-ink-3">thin.ly/@</span>
          <label className="sr-only" htmlFor="settings-handle">
            Page address
          </label>
          <input
            id="settings-handle"
            value={handle}
            onChange={(event) => setHandle(event.target.value.toLowerCase().replace(/[^a-z0-9_.-]/g, ""))}
            className={cx(inputClass, "border-0 bg-transparent pl-0.5 font-mono shadow-none focus:shadow-none dark:bg-transparent")}
            autoCapitalize="off"
            spellCheck={false}
            aria-describedby="settings-handle-note"
          />
        </div>
        <p id="settings-handle-note" className={cx("mt-1.5 flex items-center gap-1.5 text-[12.5px]", check.state === "bad" ? "text-coral-d" : "text-ink-3")}>
          {check.state === "checking" && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
          {check.state === "ok" && <Check className="h-3.5 w-3.5 text-mint-d" aria-hidden="true" />}
          {check.state === "idle"
            ? "Changing it changes your page's link: links you've already shared to the old address stop working."
            : check.state === "checking"
              ? "Checking…"
              : check.message}
        </p>
        {changed && (
          <div className="mt-3 flex items-center gap-2">
            <Btn variant="primary" size="sm" disabled={check.state !== "ok"} loading={saving} onClick={saveHandle}>
              Save address
            </Btn>
            <Btn variant="ghost" size="sm" onClick={() => setHandle(payload.handle)}>
              Keep thin.ly/@{payload.handle}
            </Btn>
          </div>
        )}
        {error && (
          <p role="alert" className="mt-2 text-[12.5px] text-coral-d">
            {error}
          </p>
        )}
      </section>

      <section aria-labelledby="settings-visibility" className="mt-7">
        <h3 id="settings-visibility" className="text-[13.5px] font-semibold">
          Who can see it
        </h3>
        <label className="mt-2 flex cursor-pointer items-start gap-3 rounded-xl border border-dashline bg-canvas-2 p-3.5 dark:border-zinc-700 dark:bg-zinc-900">
          <input type="checkbox" className="peer sr-only" checked={isPublic} onChange={(event) => setPublic(event.target.checked)} />
          <span
            aria-hidden="true"
            className="mt-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full bg-black/15 p-0.5 transition peer-checked:bg-ink peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-violetBrand dark:bg-white/15 dark:peer-checked:bg-zinc-100"
          >
            <span className={cx("h-4 w-4 rounded-full bg-white shadow transition dark:bg-zinc-900", isPublic && "translate-x-4")} />
          </span>
          <span>
            <span className="block text-[13.5px] font-medium">{isPublic ? "Anyone with the link" : "Only you"}</span>
            <span className="block text-[12.5px] text-ink-3 dark:text-zinc-400">
              {isPublic
                ? "Your page, posts and Support card are open to everyone."
                : "Visitors see a \"this page is private\" note. You still see and edit everything."}
            </span>
          </span>
        </label>
        <label className="mt-2 flex cursor-pointer items-start gap-3 rounded-xl border border-dashline bg-canvas-2 p-3.5 dark:border-zinc-700 dark:bg-zinc-900">
          <input type="checkbox" className="peer sr-only" checked={showFollowers} onChange={(event) => void setShowFollowers(event.target.checked)} />
          <span
            aria-hidden="true"
            className="mt-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full bg-black/15 p-0.5 transition peer-checked:bg-ink peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-violetBrand dark:bg-white/15 dark:peer-checked:bg-zinc-100"
          >
            <span className={cx("h-4 w-4 rounded-full bg-white shadow transition dark:bg-zinc-900", showFollowers && "translate-x-4")} />
          </span>
          <span>
            <span className="block text-[13.5px] font-medium">Show how many people follow you</span>
            <span className="block text-[12.5px] text-ink-3 dark:text-zinc-400">
              {showFollowers
                ? "Visitors see your follower count. Only you see who they are."
                : "Only you see the count, and who follows you."}
            </span>
          </span>
        </label>
      </section>

      <HiddenWordsSettings onReview={onReviewHeld} />

      <section aria-labelledby="settings-more" className="mt-7">
        <h3 id="settings-more" className="text-[13.5px] font-semibold">
          Money and plan
        </h3>
        <ul className="mt-2 divide-y divide-dashline rounded-xl border border-dashline bg-canvas-2 dark:divide-zinc-800 dark:border-zinc-700 dark:bg-zinc-900">
          <SettingsLink to={EARNINGS_ROUTE} title="Earnings" hint="Payouts through Stripe, what you've earned, and your supporters." />
          {payload.members_enabled && <SettingsLink to={MEMBERS_ROUTE} title="Members" hint="Who pays you every month or year, and since when." />}
          <SettingsLink to={BILLING_ROUTE} title="Plan & billing" hint="Your thin.ly plan, which sets your fee and how many tiers you can offer." />
        </ul>
      </section>
    </Drawer>
  );
}

function SettingsLink({ to, title, hint }: { to: string; title: string; hint: string }) {
  return (
    <li>
      <Link to={to} className="flex items-center justify-between gap-3 px-3.5 py-3 transition hover:bg-black/[0.03]">
        <span>
          <span className="block text-[13.5px] font-medium">{title}</span>
          <span className="block text-[12.5px] text-ink-3 dark:text-zinc-400">{hint}</span>
        </span>
        <ArrowUpRight className="h-4 w-4 shrink-0 text-ink-3" aria-hidden="true" />
      </Link>
    </li>
  );
}
