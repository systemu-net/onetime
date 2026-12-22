// The supporter's side of thin.ly Support, shown on a creator's public page.
//
// No account, no sign-up: pick how many, optionally say something, pay on
// Stripe (card, Apple Pay, Google Pay) and come straight back. How the visitor
// arrived — which thin.ly link, which campaign — travels with the payment, so
// the creator learns where their support comes from.

import { ApiError } from "@/apis/copilot";
import { confirmSupport, startSupportCheckout } from "@/apis/support";
import { cx, inputClass } from "@/components/copilot/classes";
import { useFanSession } from "@/components/fans/useFanSession";
import { onRevealSection } from "@/components/profile/layout";
import { availablePicks, customAmount } from "./amounts";
import FundingGoal from "./FundingGoal";
import { Btn, ErrorNote } from "@/components/copilot/ui";
import type { SupportCardInfo, SupportConfirmation } from "@/types/support";
import { readArrival } from "@/utils/attribution";
import { currencySymbol, money } from "@/utils/money";
import { Heart, Lock, PartyPopper, Repeat } from "lucide-react";
import { type ReactNode, useCallback, useEffect, useState } from "react";
import { useCheckoutConfirmation } from "./useCheckoutConfirmation";
import { useCheckoutRedirect } from "./useCheckoutRedirect";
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
  onConfirmed,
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
  onConfirmed?: () => void;
}) {
  const [params, setParams] = useSearchParams();
  const returned = params.get("support");
  const sessionId = params.get("session_id");

  const { token } = useFanSession();
  const picks = availablePicks(support);
  const firstPick = picks[0];
  const [quantity, setQuantity] = useState<number | null>(firstPick);
  const [custom, setCustom] = useState("");
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  // A signed-in contribution can include a profile name even if the name field is blank.
  const [privateChoice, setPrivateChoice] = useState<boolean | null>(null);
  const isPrivate = privateChoice ?? Boolean(token);
  const [paying, setPaying] = useCheckoutRedirect(false);
  const [error, setError] = useState<string | null>(null);
  const confirm = useCallback((id: string, signal: AbortSignal) => confirmSupport(handle, id, signal), [handle]);
  const { result: confirmation, unavailable } = useCheckoutConfirmation(returned === "success" ? sessionId : null, confirm, onConfirmed);
  const [monthlySelected, setMonthlySelected] = useState(false);
  const everyMonth = Boolean(monthly && monthlySelected);

  const currency = support.currency;
  const customCents = customAmount(custom);
  const amountCents = quantity !== null ? quantity * support.unit_price_cents : customCents;
  const validAmount = amountCents >= support.min_amount_cents && amountCents <= support.max_amount_cents;

  useEffect(() => {
    if (paying || post || !monthly) return;
    return onRevealSection((section, focusId) => {
      if (section === "support" && (focusId === "support-message" || focusId === "monthly-support")) {
        setMonthlySelected(focusId === "monthly-support");
        setError(null);
      }
    });
  }, [monthly, paying, post]);

  const dismissReturn = () => {
    const next = new URLSearchParams(params);
    next.delete("support");
    next.delete("session_id");
    setParams(next, { replace: true });
  };

  const pay = async () => {
    if (ownerView || paying) return;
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
      const { url } = await startSupportCheckout(
        handle,
        {
          ...(quantity !== null ? { quantity } : { amount_cents: customCents }),
          name: name.trim() || undefined,
          message: message.trim() || undefined,
          private: isPrivate,
          cid: arrival?.cid ?? null,
          utm: arrival?.utm,
          referrer: arrival?.referrer || undefined,
          post_code: post?.code,
        },
        token,
      );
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
      <div className="tly-contribute">
        {returned === "success" ? (
          unavailable || !sessionId ? (
            <div className="p-6 text-center" role="alert">
              <h2 className="font-display text-lg font-bold">Payment status unavailable</h2>
              <p className="my-3 text-sm">Check your receipt before trying another payment.</p>
              {sessionId ? (
                <Btn onClick={() => window.location.reload()}>Check again</Btn>
              ) : (
                <Btn onClick={dismissReturn}>Back to the page</Btn>
              )}
            </div>
          ) : (
            <Returned confirmation={confirmation} support={support} onDone={dismissReturn} />
          )
        ) : (
          <div className="tly-contribute-body">
            {headerAction}
            <header className="tly-contribute-heading">
              <span className="tly-contribute-icon" aria-hidden>
                {support.unit_emoji || <Heart size={21} />}
              </span>
              <h2>{post ? `Support ${post.label}` : support.headline || `Support ${displayName}`}</h2>
            </header>
            {support.support_message && <p className="tlp-funding-message">{support.support_message}</p>}
            {support.goal && !everyMonth && <FundingGoal goal={support.goal} currency={currency} />}

            {returned === "cancelled" && (
              <p className="mt-4 rounded-xl bg-sun-2 px-4 py-2.5 text-[13px] text-sun-d" role="status">
                Payment cancelled — nothing was charged.
              </p>
            )}

            {monthly && (
              <div className="tly-frequency" role="group" aria-label="Support frequency">
                <button
                  type="button"
                  disabled={paying}
                  aria-pressed={!everyMonth}
                  onClick={() => {
                    setMonthlySelected(false);
                    setError(null);
                  }}
                >
                  <Heart size={15} aria-hidden /> One-time
                </button>
                <button
                  type="button"
                  disabled={paying}
                  id="monthly-support"
                  aria-pressed={everyMonth}
                  onClick={() => {
                    setMonthlySelected(true);
                    setError(null);
                  }}
                >
                  <Repeat size={15} aria-hidden /> Monthly
                </button>
              </div>
            )}

            <fieldset className="tly-amounts" disabled={paying}>
              <legend>
                <b>{money(support.unit_price_cents, currency)}</b> per {support.unit_name}
                {everyMonth && " each month"}
              </legend>
              <div
                className={cx(
                  "tly-picks",
                  picks.some((q) => money(q * support.unit_price_cents, currency).length > 7) && "tly-picks--long",
                )}
              >
                {picks.map((q) => (
                  <button
                    key={q}
                    type="button"
                    aria-pressed={quantity === q}
                    onClick={() => {
                      setQuantity(q);
                      setCustom("");
                      setError(null);
                    }}
                  >
                    <b>{money(q * support.unit_price_cents, currency)}</b>
                    <span>
                      {q} × {support.unit_emoji || support.unit_name}
                    </span>
                  </button>
                ))}
              </div>
              {support.allow_custom_amount && (
                <label className="tly-custom" data-active={quantity === null}>
                  <span>{currencySymbol(currency)}</span>
                  <input
                    inputMode="decimal"
                    aria-label={`Custom amount in ${currency}`}
                    placeholder="Other amount"
                    value={custom}
                    onFocus={() => setQuantity(null)}
                    onChange={(event) => {
                      setQuantity(null);
                      setCustom(event.target.value);
                      setError(null);
                    }}
                  />
                </label>
              )}
              {quantity === null && !validAmount && (
                <p className="mt-1 text-xs text-ink-2" role="status">
                  Enter {money(support.min_amount_cents, currency)} to {money(support.max_amount_cents, currency)} with up to two decimal
                  places.
                </p>
              )}
            </fieldset>

            {/* Say something: one-off support only. A monthly supporter shows
                up in the creator's members list under their account's name. */}
            <fieldset className={cx("min-w-0 space-y-2.5", everyMonth && "hidden")} disabled={paying}>
              <label className="block">
                <span className="sr-only">Your name or @handle (optional)</span>
                <input
                  className={cx(inputClass, "!bg-canvas dark:!bg-canvas dark:!text-ink")}
                  placeholder={token ? "Name (defaults to profile name)" : "Your name or @handle (optional)"}
                  maxLength={60}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
              <label className="block">
                <span className="sr-only">Say something nice (optional)</span>
                <textarea
                  id="support-message"
                  rows={2}
                  className={cx(inputClass, "resize-none !bg-canvas dark:!bg-canvas dark:!text-ink")}
                  placeholder="Say something nice (optional)"
                  maxLength={500}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                />
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-[13px] text-ink-2">
                <input
                  type="checkbox"
                  className="h-4 w-4 shrink-0 accent-violet-600"
                  checked={isPrivate}
                  onChange={(e) => setPrivateChoice(e.target.checked)}
                />
                <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> Hide my name and message from visitors
              </label>
            </fieldset>

            {error && (
              <div className="mt-4">
                <ErrorNote message={error} />
              </div>
            )}

            <Btn
              variant="primary"
              size="lg"
              className="tly-checkout w-full"
              loading={paying}
              disabled={!validAmount || ownerView}
              onClick={pay}
            >
              <Heart className="h-4 w-4" aria-hidden="true" />
              {paying
                ? "Opening secure checkout…"
                : `Support ${validAmount ? money(amountCents, currency) : ""}${everyMonth && validAmount ? "/month" : ""}`}
            </Btn>
            <p className="tly-checkout-note">
              <Lock size={12} aria-hidden />
              {ownerView
                ? "Only visitors can pay on your page."
                : everyMonth
                  ? "Monthly via Stripe. Sign in to manage or cancel."
                  : "Secure checkout via Stripe. No account needed."}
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
  if (!confirmation) {
    return (
      <div className="p-8 text-center" role="status">
        <div
          className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-[3px] border-dashline border-t-violetBrand"
          aria-hidden="true"
        />
        <h2 className="font-display text-[20px] font-bold">Confirming your payment…</h2>
      </div>
    );
  }

  if (confirmation.status === "failed") {
    return (
      <div className="p-8 text-center" role="alert">
        <h2 className="font-display text-[20px] font-bold">Payment not completed</h2>
        <p className="mt-1.5 text-[13.5px] text-ink-3">Check your payment status before trying again.</p>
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
      <p className="mx-auto mt-4 max-w-md whitespace-pre-line text-[15px] leading-relaxed text-ink-2">{confirmation.thank_you_message}</p>
      <Btn variant="soft" className="mt-6" onClick={onDone}>
        Back to the page
      </Btn>
    </div>
  );
}
