// Cancelling a plan, the thin.ly way: what the plan is doing for you in your
// own numbers, one tap for why, the one offer that fits that reason — and the
// cancel button is always on the very next screen. No maze, no guilt trip.

import { acceptOffer, fetchCancelOptions, scheduleCancel } from "@/apis/billing";
import { ApiError } from "@/apis/copilot";
import { cx } from "@/components/copilot/classes";
import { Btn, ChoiceChip, Drawer, Skeleton } from "@/components/copilot/ui";
import type { BillingStatus, CancelOptions, OfferType } from "@/types/billing";
import { count, money, shortDate } from "@/utils/money";
import { Check, PauseCircle, Percent, TrendingDown } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";

type Step = "loss" | "reason" | "offer" | "done";

export default function CancelFlow({
  open,
  token,
  onClose,
  onChanged,
}: {
  open: boolean;
  token: string;
  onClose: () => void;
  onChanged: (billing: BillingStatus) => void;
}) {
  const [step, setStep] = useState<Step>("loss");
  const [options, setOptions] = useState<CancelOptions | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reason, setReason] = useState<string | null>(null);
  const [comment, setComment] = useState("");
  const [months, setMonths] = useState(1);
  const [busy, setBusy] = useState<string | null>(null);
  const [done, setDone] = useState<{ message: string; stayed: boolean } | null>(null);

  useEffect(() => {
    if (!open) return;
    setStep("loss");
    setReason(null);
    setComment("");
    setMonths(1);
    setDone(null);
    setError(null);
    setOptions(null);
    fetchCancelOptions(token)
      .then(setOptions)
      .catch((err) => setError(err instanceof ApiError ? err.message : "Could not load your plan."));
  }, [open, token]);

  const offers: OfferType[] = options && reason ? options.offers_by_reason[reason] ?? [] : [];

  const run = async (key: string, action: () => Promise<{ message: string; billing: BillingStatus }>, stayed: boolean) => {
    setBusy(key);
    setError(null);
    try {
      const result = await action();
      onChanged(result.billing);
      setDone({ message: result.message, stayed });
      setStep("done");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "That didn't work. Nothing was changed.");
    } finally {
      setBusy(null);
    }
  };

  const take = (offer: OfferType) =>
    run(offer, () => acceptOffer(token, offer, { reason: reason ?? undefined, comment: comment || undefined, months }), true);
  const cancel = () => run("cancel", () => scheduleCancel(token, reason ?? "other", comment || undefined), false);

  const title =
    step === "loss"
      ? "Before you cancel"
      : step === "reason"
        ? "What's the main reason?"
        : step === "offer"
          ? offers.length > 0
            ? "Would one of these help?"
            : "Cancel your plan?"
          : done?.stayed
            ? "You're all set"
            : "Your plan is cancelled";

  const footer =
    step === "loss" ? (
      <div className="flex flex-wrap justify-between gap-2">
        <Btn variant="primary" onClick={onClose}>
          Keep my plan
        </Btn>
        <Btn variant="soft" onClick={() => setStep("reason")} disabled={!options}>
          Continue to cancel
        </Btn>
      </div>
    ) : step === "reason" ? (
      <div className="flex flex-wrap justify-between gap-2">
        <Btn variant="ghost" onClick={() => setStep("loss")}>
          Back
        </Btn>
        <Btn variant="primary" onClick={() => setStep("offer")} disabled={!reason}>
          Continue
        </Btn>
      </div>
    ) : step === "offer" ? (
      <div className="flex flex-wrap justify-between gap-2">
        <Btn variant="ghost" onClick={() => setStep("reason")}>
          Back
        </Btn>
        <Btn variant="danger" onClick={cancel} loading={busy === "cancel"} disabled={busy !== null && busy !== "cancel"}>
          {offers.length > 0 ? "No thanks, cancel my plan" : "Cancel my plan"}
        </Btn>
      </div>
    ) : (
      <div className="flex justify-end">
        <Btn variant="primary" onClick={onClose}>
          Done
        </Btn>
      </div>
    );

  return (
    <Drawer open={open} onClose={onClose} title={title} subtitle={subtitleFor(step, options)} footer={footer}>
      {error && (
        <p role="alert" className="mb-4 rounded-xl bg-coral-2 px-4 py-3 text-[13.5px] text-coral-d dark:bg-coral-d/25 dark:text-coral-2">
          {error}
        </p>
      )}

      {!options && !error && (
        <div className="space-y-3" aria-label="Loading">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      )}

      {options && step === "loss" && <LossStep options={options} />}

      {options && step === "reason" && (
        <div className="space-y-5">
          <div role="radiogroup" aria-label="Reason for cancelling" className="flex flex-wrap gap-2">
            {options.reasons.map((item) => (
              <ChoiceChip key={item.key} selected={reason === item.key} onSelect={() => setReason(item.key)}>
                {item.label}
              </ChoiceChip>
            ))}
          </div>
          <div>
            <label htmlFor="cancel-comment" className="mb-1.5 block text-[13px] font-medium">
              {reason === "missing_feature"
                ? "What do you need that thin.ly doesn't do?"
                : reason === "not_working"
                  ? "What isn't working?"
                  : "Anything we should know?"}{" "}
              <span className="font-mono text-[10.5px] uppercase tracking-wider text-ink-4">optional</span>
            </label>
            <textarea
              id="cancel-comment"
              rows={3}
              maxLength={500}
              value={comment}
              onChange={(event) => setComment(event.target.value)}
              className="w-full rounded-xl border border-dashline bg-canvas-2 px-3.5 py-2.5 text-[14px] outline-none focus:border-ink dark:border-zinc-700 dark:bg-zinc-900"
            />
            <p className="mt-1.5 text-[12.5px] text-ink-3 dark:text-zinc-400">A person reads every answer.</p>
          </div>
        </div>
      )}

      {options && step === "offer" && (
        // Offers appear in the order that fits the reason (the server decides it).
        <div className="flex flex-col gap-3">
          {offers.length === 0 && (
            <p className="text-[14px] leading-relaxed text-ink-2 dark:text-zinc-300">
              Your plan stays until {options.ends_on ? shortDate(options.ends_on) : "the end of this billing period"}, then
              your account moves to Free. Your links, QR codes and page keep working.
            </p>
          )}
          {offers.includes("pause") && options.offers.pause && (
            <OfferCard
              order={offers.indexOf("pause")}
              icon={<PauseCircle className="h-5 w-5" aria-hidden="true" />}
              title="Pause instead"
              text="No charges while paused. Your links, QR codes and page keep working, and billing restarts on its own."
            >
              <div role="radiogroup" aria-label="How long to pause" className="flex flex-wrap gap-2">
                {options.offers.pause.months.map((n) => (
                  <ChoiceChip key={n} selected={months === n} onSelect={() => setMonths(n)}>
                    {n} {n === 1 ? "month" : "months"}
                  </ChoiceChip>
                ))}
              </div>
              <Btn className="mt-3" onClick={() => take("pause")} loading={busy === "pause"} disabled={busy !== null && busy !== "pause"}>
                Pause for {months} {months === 1 ? "month" : "months"}
              </Btn>
            </OfferCard>
          )}
          {offers.includes("discount") && options.offers.discount && (
            <OfferCard
              order={offers.indexOf("discount")}
              icon={<Percent className="h-5 w-5" aria-hidden="true" />}
              title={`Stay for ${options.offers.discount.percent}% off`}
              text={`${options.offers.discount.percent}% off your next ${options.offers.discount.months} months — you'd save ${money(options.offers.discount.saves_cents)}. Then it's back to the normal price, and you can still cancel any time.`}
            >
              <Btn onClick={() => take("discount")} loading={busy === "discount"} disabled={busy !== null && busy !== "discount"}>
                Take {options.offers.discount.percent}% off
              </Btn>
            </OfferCard>
          )}
          {offers.includes("downgrade") && options.offers.downgrade && (
            <OfferCard
              order={offers.indexOf("downgrade")}
              icon={<TrendingDown className="h-5 w-5" aria-hidden="true" />}
              title={`Switch to ${options.offers.downgrade.plan_label} — ${money(options.offers.downgrade.price_cents)} a ${options.offers.downgrade.interval}`}
              text={`Saves ${money(options.offers.downgrade.saves_cents)} a ${options.offers.downgrade.interval}. Fewer extras, everything you've shared keeps working, and the unused part of your plan is credited.`}
            >
              <Btn onClick={() => take("downgrade")} loading={busy === "downgrade"} disabled={busy !== null && busy !== "downgrade"}>
                Switch to {options.offers.downgrade.plan_label}
              </Btn>
            </OfferCard>
          )}
          {reason === "not_working" && (
            <p className="order-last text-[13px] text-ink-3 dark:text-zinc-400">
              If something is broken, we'd like to fix it:{" "}
              <a className="underline" href="mailto:support@thin.ly?subject=Something%20isn't%20working">
                write to support@thin.ly
              </a>
              .
            </p>
          )}
        </div>
      )}

      {step === "done" && done && (
        <div className="flex items-start gap-3 rounded-2xl bg-mint-2/60 p-4 text-[14.5px] leading-relaxed dark:bg-mint-d/15">
          <Check className="mt-0.5 h-5 w-5 shrink-0 text-mint-d dark:text-mint" aria-hidden="true" />
          <p>{done.message}</p>
        </div>
      )}
    </Drawer>
  );
}

function subtitleFor(step: Step, options: CancelOptions | null): string | undefined {
  if (!options) return undefined;
  if (step === "loss") return `${options.plan_label} · ${money(options.price_cents)} a ${options.interval}`;
  if (step === "reason") return "One tap is enough.";
  return undefined;
}

function LossStep({ options }: { options: CancelOptions }) {
  const loss = options.loss;
  const tiles: { label: string; value: string; show: boolean }[] = [
    { label: "Links", value: count(loss.links), show: true },
    { label: "Clicks, last 30 days", value: count(loss.clicks_last_30_days), show: true },
    { label: "QR codes", value: count(loss.qr_codes), show: loss.qr_codes > 0 },
    { label: "Supporters", value: count(loss.supporters), show: loss.supporters > 0 },
    { label: "Earned, last 30 days", value: money(loss.earned_last_30_days_cents), show: loss.earned_last_30_days_cents > 0 },
    { label: "Campaigns running", value: count(loss.campaigns_running), show: loss.campaigns_running > 0 },
  ];
  return (
    <div className="space-y-5">
      <div>
        <div className="text-[13px] font-medium">What {options.plan_label} is doing for you</div>
        <ul className="mt-2 grid grid-cols-2 gap-2">
          {tiles
            .filter((tile) => tile.show)
            .map((tile) => (
              <li key={tile.label} className="rounded-2xl bg-canvas-2 p-3.5 dark:bg-zinc-900">
                <div className="text-[12px] text-ink-3 dark:text-zinc-400">{tile.label}</div>
                <div className="mt-0.5 font-display text-[22px] font-bold tracking-[-0.02em]">{tile.value}</div>
              </li>
            ))}
        </ul>
      </div>
      <div className="rounded-2xl border border-dashline p-4 dark:border-zinc-800">
        <p className="text-[14px] leading-relaxed">
          <strong>If you cancel, nothing you've shared breaks.</strong> Your links, QR codes and page keep working on
          Free. {options.ends_on ? `${options.plan_label} stays until ${shortDate(options.ends_on)}.` : ""}
        </p>
        {options.perks.length > 0 && (
          <>
            <p className="mt-3 text-[13px] font-medium">You'd give up:</p>
            <ul className="mt-1.5 space-y-1">
              {options.perks.map((perk) => (
                <li key={perk} className="text-[13.5px] text-ink-2 dark:text-zinc-300">
                  · {perk.charAt(0).toUpperCase() + perk.slice(1)}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}

function OfferCard({
  order,
  icon,
  title,
  text,
  children,
}: {
  order: number;
  icon: ReactNode;
  title: string;
  text: string;
  children: ReactNode;
}) {
  return (
    <div
      style={{ order }}
      className={cx("rounded-2xl border border-dashline bg-canvas-2 p-4 dark:border-zinc-800 dark:bg-zinc-900")}
    >
      <div className="flex items-start gap-3">
        <span className="mt-0.5 text-violetBrand">{icon}</span>
        <div className="min-w-0 flex-1">
          <div className="font-display text-[16.5px] font-bold tracking-[-0.01em]">{title}</div>
          <p className="mt-1 text-[13.5px] leading-relaxed text-ink-2 dark:text-zinc-300">{text}</p>
          <div className="mt-3">{children}</div>
        </div>
      </div>
    </div>
  );
}
