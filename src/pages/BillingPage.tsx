// Billing: the plan, what it costs, when it renews — and, when a card fails,
// one button that goes straight to the card form. Links, QR codes and pages
// keep working while a payment is being fixed, and the page says so.

import {
  type EmailPreferences,
  type ReferralSummary,
  fetchBillingStatus,
  fetchEmailPreferences,
  fetchReferrals,
  keepPlan,
  openBillingPortal,
  resumePlan,
  setCommentEmailsPreference,
  setNewSupporterEmails,
  setWeeklyResults,
  switchToYearly,
} from "@/apis/billing";
import { ApiError } from "@/apis/copilot";
import CancelFlow from "@/components/billing/CancelFlow";
import { cx } from "@/components/copilot/classes";
import { Btn, BtnLink, CopyButton, ErrorNote, Eyebrow, Pill, Skeleton, Surface } from "@/components/copilot/ui";
import MainLayout from "@/components/layouts/MainLayout";
import { PLANS_ROUTE } from "@/routes";
import type { BillingStatus, ChangeResult } from "@/types/billing";
import { money, shortDate } from "@/utils/money";
import { AlertTriangle, Check, CreditCard, ExternalLink, Receipt } from "lucide-react";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { useCookies } from "react-cookie";
import { useSearchParams } from "react-router-dom";

function longDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", { month: "long", day: "numeric" });
}

export default function BillingPage() {
  const [cookies] = useCookies(["token"]);
  const token = cookies.token as string;
  const [params] = useSearchParams();
  const fixing = params.get("fix") === "card";
  const keeping = params.get("keep") === "1";
  const cardUpdated = params.get("updated") === "card";
  const [status, setStatus] = useState<BillingStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      setStatus(await fetchBillingStatus(token));
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load your billing details.");
    }
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  // Back from saving a card: Stripe retries the invoice within moments, so look again.
  useEffect(() => {
    if (!cardUpdated) return;
    const timer = window.setTimeout(load, 6000);
    return () => window.clearTimeout(timer);
  }, [cardUpdated, load]);

  return (
    <MainLayout>
      <div className="tly-ui min-h-full bg-canvas font-sans text-ink dark:bg-zinc-950 dark:text-zinc-100">
        <div className="mx-auto w-full max-w-[880px] px-4 pb-14 pt-2 sm:px-7">
          <header className="mb-6">
            <h1 className="font-display text-[34px] font-bold leading-[1.05] tracking-[-0.03em]">Billing</h1>
            <p className="mt-1.5 text-[14.5px] text-ink-3 dark:text-zinc-400">
              Your plan, what it costs, your invoices and the emails you get.
            </p>
          </header>

          {error && (
            <div className="mb-4">
              <ErrorNote message={error} />
            </div>
          )}

          {cardUpdated && status?.status === "past_due" && (
            <Surface tone="sky" className="mb-4 flex items-start gap-3 p-4 text-[14px]">
              <Check className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Thanks — your new card is saved. We're retrying the payment now; this page updates by itself.</span>
            </Surface>
          )}

          {!status ? (
            !error && (
              <div className="space-y-4">
                <Skeleton className="h-40 w-full rounded-bento" />
                <Skeleton className="h-28 w-full rounded-bento" />
              </div>
            )
          ) : (
            <div className="space-y-5">
              {status.status === "past_due" && <PaymentFailing status={status} token={token} focus={fixing} />}
              {status.status === "canceling" && (
                <ChangeNote
                  tone="sun"
                  title={`Your plan ends on ${longDate(status.ends_on)}`}
                  text="Your links, QR codes and page keep working on Free after that. Changed your mind? One click keeps everything as it is."
                  actionLabel="Keep my plan"
                  action={() => keepPlan(token)}
                  focus={keeping}
                  onChanged={setStatus}
                />
              )}
              {status.status === "paused" && (
                <ChangeNote
                  tone="sky"
                  title={`Paused until ${longDate(status.paused_until)}`}
                  text="No charges until then, and everything keeps working. Billing restarts on its own — or pick it up now."
                  actionLabel="Resume now"
                  action={() => resumePlan(token)}
                  onChanged={setStatus}
                />
              )}
              {status.annual_offer && <YearlyOffer status={status} token={token} onChanged={setStatus} />}
              <PlanCard status={status} token={token} onCancel={() => setCancelOpen(true)} />
              <ReferralCard token={token} />
              <EmailsCard token={token} />
              <CancelFlow open={cancelOpen} token={token} onClose={() => setCancelOpen(false)} onChanged={setStatus} />
            </div>
          )}
        </div>
      </div>
    </MainLayout>
  );
}

function PaymentFailing({ status, token, focus }: { status: BillingStatus; token: string; focus: boolean }) {
  const [opening, setOpening] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const due = status.past_due;

  useEffect(() => {
    if (!focus || !button.current) return;
    button.current.scrollIntoView({ block: "center", behavior: "smooth" });
    button.current.focus({ preventScroll: true });
  }, [focus]);

  const updateCard = async () => {
    setOpening(true);
    setFailed(null);
    try {
      window.location.href = await openBillingPortal(token, "payment_method_update");
    } catch (err) {
      setFailed(err instanceof ApiError ? err.message : "Could not open the card form.");
      setOpening(false);
    }
  };

  return (
    <section
      aria-labelledby="payment-failing-heading"
      className="rounded-bento border border-coral bg-coral-2 p-5 text-ink shadow-bento-sm dark:border-coral-d dark:bg-coral-d/20 dark:text-zinc-100 sm:p-6"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-1 h-5 w-5 shrink-0 text-coral-d dark:text-coral" aria-hidden="true" />
        <div className="min-w-0">
          <h2 id="payment-failing-heading" className="font-display text-[21px] font-bold tracking-[-0.02em]">
            {due?.amount_cents ? `Your ${money(due.amount_cents)} payment didn't go through` : "Your last payment didn't go through"}
          </h2>
          <p className="mt-1.5 text-[14.5px] leading-relaxed text-ink-2 dark:text-zinc-300">
            <strong>Nothing has stopped</strong> — your links, QR codes and page keep working. Update your card to keep{" "}
            {status.plan_label}
            {due?.next_attempt_at ? `; we'll try again on ${longDate(due.next_attempt_at)}.` : "."}
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              ref={button}
              type="button"
              onClick={updateCard}
              disabled={opening}
              className="inline-flex items-center gap-1.5 rounded-full bg-ink px-5 py-2.5 text-[14px] font-semibold text-canvas-2 transition hover:bg-ink-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violetBrand disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900"
            >
              <CreditCard className="h-4 w-4" aria-hidden="true" /> {opening ? "Opening…" : "Update card"}
            </button>
            {due?.invoice_url && (
              <a
                href={due.invoice_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border border-ink/20 px-4 py-2.5 text-[13.5px] font-medium hover:border-ink/50 dark:border-white/20"
              >
                Pay this invoice <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            )}
          </div>
          <p className="mt-2.5 text-[12.5px] text-ink-3 dark:text-zinc-400">
            Saving a new card retries the payment straight away.
          </p>
          {failed && <p className="mt-2 text-[13px] text-coral-d dark:text-coral">{failed}</p>}
        </div>
      </div>
    </section>
  );
}

function ChangeNote({
  tone,
  title,
  text,
  actionLabel,
  action,
  focus = false,
  onChanged,
}: {
  tone: "sun" | "sky";
  title: string;
  text: string;
  actionLabel: string;
  action: () => Promise<ChangeResult>;
  focus?: boolean;
  onChanged: (status: BillingStatus) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (focus && button.current) {
      button.current.scrollIntoView({ block: "center", behavior: "smooth" });
      button.current.focus({ preventScroll: true });
    }
  }, [focus]);

  const go = async () => {
    setBusy(true);
    setNote(null);
    try {
      const result = await action();
      onChanged(result.billing);
    } catch (err) {
      setNote(err instanceof ApiError ? err.message : "That didn't work. Nothing was changed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Surface tone={tone} className="flex flex-wrap items-center justify-between gap-4 p-5">
      <div className="min-w-0">
        <div className="font-display text-[19px] font-bold tracking-[-0.02em]">{title}</div>
        <p className="mt-1 max-w-xl text-[14px] leading-relaxed">{text}</p>
        {note && <p className="mt-2 text-[13px] text-coral-d">{note}</p>}
      </div>
      <button
        ref={button}
        type="button"
        onClick={go}
        disabled={busy}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-ink px-5 py-2.5 text-[14px] font-semibold text-canvas-2 transition hover:bg-ink-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violetBrand disabled:opacity-60"
      >
        {busy ? "One moment…" : actionLabel}
      </button>
    </Surface>
  );
}

function PlanCard({ status, token, onCancel }: { status: BillingStatus; token: string; onCancel: () => void }) {
  const [opening, setOpening] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const free = status.status === "free";

  const manage = async () => {
    setOpening(true);
    setFailed(null);
    try {
      window.location.href = await openBillingPortal(token);
    } catch (err) {
      setFailed(err instanceof ApiError ? err.message : "Could not open billing.");
      setOpening(false);
    }
  };

  const price =
    status.price_cents > 0 ? `${money(status.price_cents)} ${status.interval === "year" ? "a year" : "a month"}` : "$0";

  return (
    <Surface className="p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Eyebrow>Your plan</Eyebrow>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <span className="font-display text-[30px] font-bold leading-tight tracking-[-0.02em]">{status.plan_label}</span>
            <StatusPill status={status} />
          </div>
          <p className="mt-1 text-[14px] text-ink-3 dark:text-zinc-400">
            {price}
            {status.renews_on && ` · renews ${shortDate(status.renews_on)}`}
            {status.ends_on && ` · ends ${shortDate(status.ends_on)}`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {status.can_manage && !free && (
            <Btn variant="soft" onClick={manage} loading={opening}>
              <Receipt className="h-3.5 w-3.5" aria-hidden="true" /> Invoices & card
            </Btn>
          )}
          <BtnLink to={PLANS_ROUTE} variant={free ? "brand" : "ghost"}>
            {free ? "See plans" : "Change plan"}
          </BtnLink>
        </div>
      </div>

      {status.perks.length > 0 && (
        <div className="mt-5 border-t border-dashline pt-4 dark:border-zinc-800">
          <div className="text-[13px] font-medium">Included in {status.plan_label}</div>
          <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
            {status.perks.map((perk) => (
              <li key={perk} className="flex items-start gap-2 text-[13.5px] text-ink-2 dark:text-zinc-300">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-mint-d" aria-hidden="true" />
                <span>{perk.charAt(0).toUpperCase() + perk.slice(1)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {free && (
        <p className="mt-4 text-[13.5px] text-ink-3 dark:text-zinc-400">
          Free covers 50 links and QR codes a month. Paid plans add more links, AI copy, a blue Premium badge and lower
          fees on supporter payments. The badge doesn't verify your identity.
        </p>
      )}
      {failed && <p className={cx("mt-3 text-[13px] text-coral-d dark:text-coral")}>{failed}</p>}
      {(status.status === "active" || status.status === "past_due") && (
        <div className="mt-5 border-t border-dashline pt-3 text-right dark:border-zinc-800">
          <button
            type="button"
            onClick={onCancel}
            className="text-[13px] text-ink-3 underline-offset-2 hover:text-ink hover:underline dark:text-zinc-400 dark:hover:text-zinc-100"
          >
            Cancel plan
          </button>
        </div>
      )}
    </Surface>
  );
}

function YearlyOffer({
  status,
  token,
  onChanged,
}: {
  status: BillingStatus;
  token: string;
  onChanged: (status: BillingStatus) => void;
}) {
  const offer = status.annual_offer!;
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);

  const go = async () => {
    setBusy(true);
    setFailed(null);
    try {
      const result = await switchToYearly(token);
      setMessage(result.message);
      onChanged(result.billing);
    } catch (err) {
      setFailed(err instanceof ApiError ? err.message : "That didn't work. Nothing was changed.");
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  };

  if (message) {
    return (
      <Surface tone="mint" className="flex items-start gap-3 p-5 text-[14px]">
        <Check className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{message}</span>
      </Surface>
    );
  }

  return (
    <Surface tone="mint" className="flex flex-wrap items-center justify-between gap-4 p-5">
      <div className="min-w-0">
        <div className="font-display text-[19px] font-bold tracking-[-0.02em]">
          Pay yearly, get two months free
        </div>
        <p className="mt-1 max-w-xl text-[14px] leading-relaxed">
          {status.plan_label} for {money(offer.year_cents)} a year instead of {money(offer.month_cents * 12)} — you save{" "}
          {money(offer.savings_cents)}. Stripe charges the yearly price now, minus what's left of this month.
        </p>
        {failed && <p className="mt-2 text-[13px] text-coral-d">{failed}</p>}
      </div>
      {confirming ? (
        <div className="flex shrink-0 flex-wrap gap-2">
          <Btn variant="ghost" onClick={() => setConfirming(false)} disabled={busy}>
            Not now
          </Btn>
          <Btn onClick={go} loading={busy}>
            Yes, switch to yearly
          </Btn>
        </div>
      ) : (
        <Btn variant="primary" onClick={() => setConfirming(true)}>
          Switch to yearly
        </Btn>
      )}
    </Surface>
  );
}

function ReferralCard({ token }: { token: string }) {
  const [referrals, setReferrals] = useState<ReferralSummary | null>(null);

  useEffect(() => {
    fetchReferrals(token)
      .then(setReferrals)
      .catch(() => {
        /* the invite card is optional */
      });
  }, [token]);

  if (!referrals?.link) return null;
  const credit = money(referrals.credit_cents);

  return (
    <Surface tone="lilac" className="p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="font-display text-[19px] font-bold tracking-[-0.02em]">
            Give {credit}, get {credit}
          </div>
          <p className="mt-1 max-w-xl text-[14px] leading-relaxed">
            Share your link. When someone who signs up through it starts a paid plan, you both get {credit} off your next
            bill. The “Create your own” link on your page already carries it.
          </p>
        </div>
        <CopyButton text={referrals.link} label="Copy your link" variant="primary" size="md" />
      </div>
      <p className="mt-3 break-all font-mono text-[12.5px] text-ink-3">{referrals.link}</p>
      <p className="mt-2 text-[13px] text-ink-2">
        {referrals.friends_signed_up === 0
          ? "No one has joined through it yet."
          : `${referrals.friends_signed_up} joined through it · ${referrals.friends_paying} paying · ${money(referrals.earned_cents)} earned`}
      </p>
    </Surface>
  );
}

function EmailsCard({ token }: { token: string }) {
  const [prefs, setPrefs] = useState<EmailPreferences | null>(null);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);

  useEffect(() => {
    fetchEmailPreferences(token)
      .then(setPrefs)
      .catch(() => setFailed("Could not load your email settings."));
  }, [token]);

  const toggle = async (key: "weekly_results" | "new_supporter" | "comments") => {
    if (!prefs) return;
    setSaving(true);
    setFailed(null);
    try {
      setPrefs(
        key === "weekly_results"
          ? await setWeeklyResults(token, !prefs.weekly_results)
          : key === "comments"
            ? await setCommentEmailsPreference(token, !prefs.comments)
            : await setNewSupporterEmails(token, !prefs.new_supporter),
      );
    } catch (err) {
      setFailed(err instanceof ApiError ? err.message : "Could not save that.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Surface className="p-5 sm:p-6">
      <Eyebrow>Emails</Eyebrow>
      <EmailSwitch
        title="Weekly results"
        on={prefs?.weekly_results ?? false}
        disabled={!prefs || saving}
        onToggle={() => void toggle("weekly_results")}
      >
        Every Monday: your clicks against the week before, your best links, new supporters and one idea for the week.
        {prefs?.last_weekly_results_at && ` Last sent ${shortDate(prefs.last_weekly_results_at)}.`}
      </EmailSwitch>
      <EmailSwitch
        title="New supporters"
        on={prefs?.new_supporter ?? true}
        disabled={!prefs || saving}
        onToggle={() => void toggle("new_supporter")}
      >
        The moment someone supports you: who, how much, what they wrote and where they came from.
      </EmailSwitch>
      <EmailSwitch
        title="Comments and replies"
        on={prefs?.comments ?? true}
        disabled={!prefs || saving}
        onToggle={() => void toggle("comments")}
      >
        New comments on your posts and replies to yours, at most one email an hour. They always show in the bell.
      </EmailSwitch>
      <p className="mt-3 text-[12.5px] text-ink-4 dark:text-zinc-500">Payment and billing emails always arrive.</p>
      {failed && <p className="mt-2 text-[13px] text-coral-d dark:text-coral">{failed}</p>}
    </Surface>
  );
}

function EmailSwitch({
  title,
  on,
  disabled,
  onToggle,
  children,
}: {
  title: string;
  on: boolean;
  disabled: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <div className="mt-3 flex items-start justify-between gap-4 first-of-type:mt-2">
      <div className="min-w-0">
        <div className="text-[15px] font-semibold">{title}</div>
        <p className="mt-0.5 text-[13.5px] leading-relaxed text-ink-3 dark:text-zinc-400">{children}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={`${title} email`}
        disabled={disabled}
        onClick={onToggle}
        className={cx(
          "relative mt-1 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violetBrand disabled:opacity-60",
          on ? "bg-violetBrand" : "bg-ink/20 dark:bg-white/20",
        )}
      >
        <span
          aria-hidden="true"
          className={cx("inline-block h-5 w-5 rounded-full bg-white shadow transition", on ? "translate-x-[22px]" : "translate-x-0.5")}
        />
      </button>
    </div>
  );
}

function StatusPill({ status }: { status: BillingStatus }) {
  switch (status.status) {
    case "free":
      return <Pill>Free</Pill>;
    case "past_due":
      return (
        <Pill tone="bad" dot>
          Payment failing
        </Pill>
      );
    case "canceling":
      return <Pill tone="warn">Ends {shortDate(status.ends_on)}</Pill>;
    case "paused":
      return <Pill tone="info">Paused</Pill>;
    case "trialing":
      return <Pill tone="info">Trial</Pill>;
    default:
      return (
        <Pill tone="good" dot>
          Active
        </Pill>
      );
  }
}
