// The supporter's side of thin.ly Support, shown on a creator's public page.
//
// No account, no sign-up: pick how many, optionally say something, pay on
// Stripe (card, Apple Pay, Google Pay) and come straight back. How the visitor
// arrived — which thin.ly link, which campaign — travels with the payment, so
// the creator learns where their support comes from.

import { ApiError } from "@/apis/copilot";
import { confirmSupport, startSupportCheckout } from "@/apis/support";
import { cx, inputClass } from "@/components/copilot/classes";
import { Btn, ErrorNote, Meter } from "@/components/copilot/ui";
import type { SupportCardInfo, SupportConfirmation } from "@/types/support";
import { readArrival } from "@/utils/attribution";
import { currencySymbol, money, parseMoney, percent } from "@/utils/money";
import { Heart, Lock, PartyPopper, Repeat } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";

function plural(unit: string, quantity: number): string {
  return quantity === 1 ? unit : `${unit}s`;
}

export default function SupportCard({
  handle,
  displayName,
  support,
  post,
  monthly,
  placement = "page",
  ownerView = false,
  headerAction,
}: {
  handle: string;
  displayName: string;
  /** The page's Support (its wall isn't needed here). */
  support: SupportCardInfo;
  /** "Support this post" (CREATOR_PAGES.md, phase 2): the support is credited to it. */
  post?: { code: string; label: string };
  /** Phase 3, "Make this monthly": starts a monthly membership at this amount
   * (the page handles signing in). Resolves true when the browser is on its
   * way to checkout; throws with a message to show. */
  monthly?: (amountCents: number) => Promise<boolean>;
  /** "column": in the page's support column or the phone sheet, full width. */
  placement?: "page" | "column";
  /** The creator looking at their own card: everything shows, nothing pays. */
  ownerView?: boolean;
  /** Beside the title (the owner's "Edit card"). */
  headerAction?: ReactNode;
}) {
  const [params, setParams] = useSearchParams();
  const returned = params.get("support");
  const sessionId = params.get("session_id");

  const firstPick = support.suggested_quantities[0] ?? 1;
  const [quantity, setQuantity] = useState<number | null>(firstPick);
  const [custom, setCustom] = useState("");
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [isPrivate, setIsPrivate] = useState(false);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<SupportConfirmation | null>(null);
  const [everyMonth, setEveryMonth] = useState(false);

  const currency = support.currency;
  const customCents = parseMoney(custom);
  const amountCents = quantity !== null ? quantity * support.unit_price_cents : customCents;
  const validAmount = amountCents >= support.min_amount_cents && amountCents <= support.max_amount_cents;

  // Back from Stripe: ask the server what actually happened. A payment can
  // take a moment to settle, so look a few times before saying "pending".
  useEffect(() => {
    if (returned !== "success" || !sessionId) return;
    let cancelled = false;
    let attempts = 0;

    const check = async () => {
      attempts += 1;
      try {
        const result = await confirmSupport(handle, sessionId);
        if (cancelled) return;
        setConfirmation(result);
        if (result.status === "pending" && attempts < 6) window.setTimeout(check, 1500);
      } catch {
        if (!cancelled && attempts < 3) window.setTimeout(check, 1500);
      }
    };
    check();
    return () => {
      cancelled = true;
    };
  }, [returned, sessionId, handle]);

  const dismissReturn = () => {
    const next = new URLSearchParams(params);
    next.delete("support");
    next.delete("session_id");
    setParams(next, { replace: true });
    setConfirmation(null);
  };

  const pay = async () => {
    if (ownerView) return;
    if (!validAmount) {
      setError(`Choose an amount between ${money(support.min_amount_cents, currency)} and ${money(support.max_amount_cents, currency)}.`);
      return;
    }
    setPaying(true);
    setError(null);
    if (everyMonth && monthly) {
      try {
        // On the way to checkout: keep saying so until the page changes.
        if (!(await monthly(amountCents))) setPaying(false);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Something went wrong. Nothing was charged.");
        setPaying(false);
      }
      return;
    }
    const arrival = readArrival();
    try {
      const { url } = await startSupportCheckout(handle, {
        ...(quantity !== null ? { quantity } : { amount_cents: customCents }),
        name: name.trim() || undefined,
        message: message.trim() || undefined,
        private: isPrivate,
        cid: arrival?.cid ?? null,
        utm: arrival?.utm,
        referrer: arrival?.referrer || undefined,
        post_code: post?.code,
      });
      window.location.assign(url);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Nothing was charged.");
      setPaying(false);
    }
  };

  return (
    <section
      id="support"
      className={cx(
        "tly-ui w-full font-sans text-ink",
        placement === "page" ? "mx-auto my-10 max-w-[640px] scroll-mt-6 px-4" : "scroll-mt-24",
      )}
    >
      <div className="overflow-hidden rounded-[22px] bg-white shadow-bento ring-1 ring-black/5">
        {returned === "success" ? (
          <Returned confirmation={confirmation} support={support} onDone={dismissReturn} />
        ) : (
          <div className="p-6 sm:p-7">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-[24px] font-bold leading-tight tracking-[-0.02em]">
                  {post ? `Support ${post.label}` : support.headline || `Support ${displayName}`}
                </h2>
                <p className="mt-1 text-[13.5px] text-ink-3">
                  {support.supporters_count > 0
                    ? `${support.supporters_count.toLocaleString()} ${support.supporters_count === 1 ? "person has" : "people have"} chipped in.`
                    : "Be the first to chip in."}
                </p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-2">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-coral-2 text-[22px]" aria-hidden="true">
                  {support.unit_emoji}
                </span>
                {headerAction}
              </div>
            </div>

            {support.goal && (
              <div className="mt-5 rounded-2xl bg-mint-3 p-4">
                <div className="flex items-baseline justify-between gap-3 text-[13.5px]">
                  <span className="font-semibold">{support.goal.title}</span>
                  <span className="font-mono text-[12px] text-ink-2">
                    {money(support.goal.raised_cents, currency)} of {money(support.goal.amount_cents, currency)}
                  </span>
                </div>
                <Meter className="mt-2" value={support.goal.pct} tone="mint" track="bg-white/70" label={`Goal: ${support.goal.title}`} />
                <div className="mt-1.5 font-mono text-[11px] text-ink-2/75">{percent(Math.min(support.goal.pct, 9.99))} funded</div>
              </div>
            )}

            {returned === "cancelled" && (
              <p className="mt-4 rounded-xl bg-sun-2 px-4 py-2.5 text-[13px] text-sun-d" role="status">
                Payment cancelled — nothing was charged.
              </p>
            )}

            {/* How many */}
            <fieldset className="mt-5">
              <legend className="mb-2 text-[13px] font-medium">
                How many {plural(support.unit_name, 2)}? <span className="text-ink-3">{money(support.unit_price_cents, currency)} each</span>
              </legend>
              <div className="flex flex-wrap items-center gap-2">
                {support.suggested_quantities.map((q) => (
                  <button
                    key={q}
                    type="button"
                    aria-pressed={quantity === q}
                    onClick={() => {
                      setQuantity(q);
                      setCustom("");
                    }}
                    className={cx(
                      "flex h-12 min-w-12 items-center justify-center gap-1 rounded-full border px-4 font-display text-[17px] font-bold transition",
                      "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violetBrand",
                      quantity === q ? "border-ink bg-ink text-white" : "border-dashline bg-canvas text-ink hover:border-ink/40",
                    )}
                  >
                    <span aria-hidden="true" className="text-[15px]">{support.unit_emoji}</span> {q}
                  </button>
                ))}
                {support.allow_custom_amount && (
                  <label
                    className={cx(
                      "flex h-12 items-center rounded-full border bg-canvas px-4 transition focus-within:border-ink",
                      quantity === null ? "border-ink" : "border-dashline",
                    )}
                  >
                    <span className="sr-only">Or choose your own amount</span>
                    <span className="font-display text-[16px] font-bold text-ink-3">{currencySymbol(currency)}</span>
                    <input
                      inputMode="decimal"
                      placeholder="Other"
                      className="w-20 bg-transparent px-1.5 font-display text-[17px] font-bold outline-none placeholder:font-sans placeholder:text-[14px] placeholder:font-normal placeholder:text-ink-4"
                      value={custom}
                      onFocus={() => setQuantity(null)}
                      onChange={(e) => {
                        setQuantity(null);
                        setCustom(e.target.value.replace(/[^\d.]/g, ""));
                      }}
                    />
                  </label>
                )}
              </div>
              {monthly && (
                <label className="mt-3 flex cursor-pointer items-center gap-2 text-[13px] text-ink-2">
                  <input type="checkbox" className="h-4 w-4 accent-violet-600" checked={everyMonth} onChange={(e) => setEveryMonth(e.target.checked)} />
                  <Repeat className="h-3.5 w-3.5" aria-hidden="true" /> Make this monthly
                </label>
              )}
            </fieldset>

            {/* Say something: one-off support only. A monthly supporter shows
                up in the creator's members list under their account's name. */}
            <div className={cx("mt-4 space-y-2.5", everyMonth && "hidden")}>
              <label className="block">
                <span className="sr-only">Your name or @handle (optional)</span>
                <input
                  className={cx(inputClass, "!bg-canvas dark:!bg-canvas dark:!text-ink")}
                  placeholder="Your name or @handle (optional)"
                  maxLength={60}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
              <label className="block">
                <span className="sr-only">Say something nice (optional)</span>
                <textarea
                  id="support-message"
                  rows={3}
                  className={cx(inputClass, "resize-none !bg-canvas dark:!bg-canvas dark:!text-ink")}
                  placeholder="Say something nice (optional)"
                  maxLength={500}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                />
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-[13px] text-ink-2">
                <input type="checkbox" className="h-4 w-4 accent-violet-600" checked={isPrivate} onChange={(e) => setIsPrivate(e.target.checked)} />
                <Lock className="h-3.5 w-3.5" aria-hidden="true" /> Keep my name and message private
              </label>
            </div>

            {error && (
              <div className="mt-4">
                <ErrorNote message={error} />
              </div>
            )}

            <Btn variant="brand" size="lg" className="mt-5 w-full" loading={paying} disabled={!validAmount || ownerView} onClick={pay}>
              <Heart className="h-4 w-4" aria-hidden="true" />
              {paying
                ? "Opening secure checkout…"
                : `Support ${validAmount ? money(amountCents, currency) : ""}${everyMonth && validAmount ? "/month" : ""}`}
            </Btn>
            <p className="mt-3 text-center text-[12px] leading-relaxed text-ink-3">
              {ownerView
                ? "This is your card: visitors pay here. You can't support your own page."
                : everyMonth
                  ? `Monthly support needs a free thin.ly account, so you can change or cancel it any time. Paid through Stripe, straight to ${displayName}.`
                  : `No account needed. Paid securely through Stripe by card, Apple Pay or Google Pay — straight to ${displayName}.`}
            </p>
          </div>
        )}

      </div>
    </section>
  );
}

function Returned({
  confirmation,
  support,
  onDone,
}: {
  confirmation: SupportConfirmation | null;
  support: SupportCardInfo;
  onDone: () => void;
}) {
  if (!confirmation || confirmation.status === "pending") {
    return (
      <div className="p-8 text-center" role="status">
        <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-[3px] border-dashline border-t-violetBrand" aria-hidden="true" />
        <h2 className="font-display text-[20px] font-bold tracking-[-0.02em]">Confirming your payment…</h2>
        <p className="mt-1.5 text-[13.5px] text-ink-3">
          {confirmation?.status === "pending"
            ? "Stripe is still finishing up. You can close this page — it will go through on its own."
            : "This takes a second or two."}
        </p>
      </div>
    );
  }

  if (confirmation.status === "failed") {
    return (
      <div className="p-8 text-center" role="alert">
        <h2 className="font-display text-[20px] font-bold tracking-[-0.02em]">That payment didn't go through</h2>
        <p className="mt-1.5 text-[13.5px] text-ink-3">Nothing was charged. You're welcome to try again.</p>
        <Btn className="mt-5" onClick={onDone}>
          Try again
        </Btn>
      </div>
    );
  }

  const { quantity, amount_cents, currency } = confirmation.support;
  return (
    <div className="bg-mint-3 p-8 text-center" role="status">
      <PartyPopper className="mx-auto mb-3 h-9 w-9 text-mint-d" aria-hidden="true" />
      <h2 className="font-display text-[24px] font-bold tracking-[-0.02em]">Thank you!</h2>
      <p className="mt-1 font-mono text-[12px] text-ink-2">
        {quantity} {plural(support.unit_name, quantity)} · {money(amount_cents, currency)}
      </p>
      <p className="mx-auto mt-4 max-w-md whitespace-pre-line text-[15px] leading-relaxed text-ink-2">
        {confirmation.thank_you_message}
      </p>
      <Btn variant="soft" className="mt-6" onClick={onDone}>
        Back to the page
      </Btn>
    </div>
  );
}
