// The sales cockpit — what the thin.ly sales team opens every morning:
// how far ARR is from the goal and the pace needed, how many personal pages
// earn, where this month's money came from and went, the paying customers to
// save today, the free accounts ready to buy, who uses landing pages, and
// which rep brought in whom. Every row carries the reason in
// plain words and a first draft of the note to send; nothing is sent for you.

import { fetchCockpit, markContacted } from "@/apis/sales";
import { ApiError } from "@/apis/copilot";
import { cx } from "@/components/copilot/classes";
import {
  Btn,
  CopyButton,
  ErrorNote,
  Eyebrow,
  Meter,
  Pill,
  SectionTitle,
  Skeleton,
  Surface,
} from "@/components/copilot/ui";
import MainLayout from "@/components/layouts/MainLayout";
import type { Cockpit, Contacted, LeadRow, MoneyLine, SaveRow } from "@/types/sales";
import { count, money, percent, plural, shortDate } from "@/utils/money";
import { fullDate, timeAgo } from "@/utils/timeAgo";
import { Check, Flame, HandCoins, LayoutTemplate, LifeBuoy, Mail, RefreshCw, Target, TriangleAlert, Users } from "lucide-react";
import { type ReactNode, useCallback, useEffect, useState } from "react";
import { useCookies } from "react-cookie";

const SAVED_LABELS: Record<string, string> = {
  payment_recovered: "Failed cards fixed",
  cancel_saved: "Took an offer instead of cancelling",
  cancel_undone: "Kept their plan after scheduling a cancel",
};

function signed(cents: number): string {
  if (cents === 0) return money(0);
  return `${cents > 0 ? "+" : "−"}${money(Math.abs(cents))}`;
}

/** Headline figures read better without cents: 1131612 → "$11,316". */
function dollars(cents: number): string {
  return money(Math.round(cents / 100) * 100);
}

function planLabel(plan: string, interval?: string | null): string {
  const name = plan.charAt(0).toUpperCase() + plan.slice(1);
  return interval === "year" ? `${name} · yearly` : name;
}

function mailto(email: string, subject: string, body: string): string {
  return `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export default function SalesCockpitPage() {
  const [cookies] = useCookies(["token"]);
  const token = cookies.token as string;
  const [data, setData] = useState<Cockpit | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      setData(await fetchCockpit(token));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load the cockpit.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  const recordContact = (userId: number, contacted: Contacted) => {
    setData((current) =>
      current && {
        ...current,
        save_list: current.save_list.map((row) => (row.user_id === userId ? { ...row, contacted } : row)),
        leads: current.leads.map((row) => (row.user_id === userId ? { ...row, contacted } : row)),
      },
    );
  };

  return (
    <MainLayout>
      <div className="tly-ui min-h-full bg-canvas font-sans text-ink dark:bg-zinc-950 dark:text-zinc-100">
        <div className="mx-auto w-full max-w-[1480px] px-4 pb-14 pt-2 sm:px-7">
          <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="font-display text-[34px] font-bold leading-[1.05] tracking-[-0.03em]">Sales cockpit</h1>
              <p className="mt-1.5 text-[14.5px] text-ink-3 dark:text-zinc-400">
                {data
                  ? `Goal ${money(data.goal.target_arr_cents)} a year in subscriptions by ${new Date(`${data.goal.target_date}T00:00:00`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })} · updated ${timeAgo(data.generated_at)}`
                  : "Revenue, customers to save and leads to call."}
              </p>
            </div>
            <Btn variant="soft" onClick={load} loading={loading} aria-label="Refresh the numbers">
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Refresh
            </Btn>
          </header>

          {error && (
            <div className="mb-4">
              <ErrorNote message={error} />
            </div>
          )}

          {!data ? (
            !error && <CockpitSkeleton />
          ) : (
            <div className="space-y-8">
              <GoalBand data={data} />
              <Tiles data={data} />
              <EarningPagesBand data={data} />
              <div className="grid gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
                <Movements data={data} />
                <Funnel data={data} />
              </div>
              <div className="grid gap-6 xl:grid-cols-2">
                <SaveList rows={data.save_list} token={token} onContacted={recordContact} />
                <Leads rows={data.leads} token={token} onContacted={recordContact} />
              </div>
              <LandingPagesUse data={data} />
              <WeeklyResultsTest data={data} />
              <Reps data={data} />
              {data.notes.length > 0 && (
                <ul className="space-y-1 text-[12.5px] text-ink-3 dark:text-zinc-500">
                  {data.notes.map((note) => (
                    <li key={note}>· {note}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>
    </MainLayout>
  );
}

function CockpitSkeleton() {
  return (
    <div className="space-y-4" aria-label="Loading the cockpit">
      <Skeleton className="h-44 w-full rounded-bento" />
      <div className="grid gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <Skeleton key={i} className="h-24 rounded-bento" />
        ))}
      </div>
      <Skeleton className="h-72 w-full rounded-bento" />
    </div>
  );
}

// ── The goal ─────────────────────────────────────────────────────────────────

function GoalBand({ data }: { data: Cockpit }) {
  const { goal, revenue } = data;
  return (
    <Surface tone="ink" className="p-6 sm:p-7">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:items-end">
        <div>
          <Eyebrow className="text-canvas-2/70">
            <Target className="mr-1 inline h-3.5 w-3.5 align-[-2px]" aria-hidden="true" />
            Yearly subscription revenue
          </Eyebrow>
          <div className="mt-2 flex flex-wrap items-baseline gap-x-3">
            <span className="font-display text-[46px] font-bold leading-none tracking-[-0.03em]">{dollars(goal.arr_cents)}</span>
            <span className="text-[15px] text-canvas-2/70">
              of {money(goal.target_arr_cents)} · {percent(goal.progress, goal.progress < 0.1 ? 1 : 0)}
            </span>
          </div>
          <Meter value={goal.progress} tone="light" track="bg-white/15" className="mt-4" label="Progress to the revenue goal" />
          <p className="mt-3 text-[13px] text-canvas-2/70">
            {money(revenue.mrr_cents)} a month from {plural(revenue.paying_customers, "paying customer")} ·{" "}
            {goal.months_left} months left
          </p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <PaceStat
            label="Needed each month"
            value={`+${dollars(goal.needed_net_new_mrr_cents_per_month)}`}
            hint={goal.customers_to_go !== null ? `≈ ${count(goal.customers_to_go)} more customers at today's average` : "net new monthly revenue"}
          />
          <PaceStat
            label="Last 30 days"
            value={signed(Math.round(goal.net_new_mrr_cents_last_30_days / 100) * 100)}
            hint={goal.on_pace ? "On pace" : "Behind pace"}
            tone={goal.on_pace ? "good" : "bad"}
          />
        </div>
      </div>
    </Surface>
  );
}

function PaceStat({ label, value, hint, tone }: { label: string; value: string; hint: string; tone?: "good" | "bad" }) {
  return (
    <div className="rounded-2xl bg-white/[0.07] p-4">
      <div className="text-[12px] text-canvas-2/65">{label}</div>
      <div className="mt-1 font-display text-[26px] font-bold leading-tight tracking-[-0.02em]">{value}</div>
      <div
        className={cx(
          "mt-1 text-[12px]",
          tone === "good" ? "text-mint" : tone === "bad" ? "text-coral-2" : "text-canvas-2/65",
        )}
      >
        {hint}
      </div>
    </div>
  );
}

function Tiles({ data }: { data: Cockpit }) {
  const { revenue } = data;
  const tiles = [
    { label: "Monthly revenue", value: dollars(revenue.mrr_cents), hint: "what customers pay each month" },
    { label: "Paying customers", value: count(revenue.paying_customers), hint: "thin.ly plans only" },
    { label: "Average per customer", value: money(revenue.arpu_cents), hint: "a month" },
    {
      label: "Revenue at risk",
      value: dollars(revenue.at_risk_mrr_cents),
      hint: "failing cards and scheduled cancellations",
      warn: revenue.at_risk_mrr_cents > 0,
    },
    { label: "Paid yearly", value: percent(revenue.annual_share), hint: "of monthly revenue" },
    { label: "Page fees", value: money(data.earning_pages.fee_cents), hint: "thin.ly's cut of supports and memberships, 30 days" },
  ];
  return (
    <div className="grid gap-3 sm:grid-cols-3 xl:grid-cols-6">
      {tiles.map((tile) => (
        <Surface key={tile.label} className="p-4">
          <div className="text-[12.5px] text-ink-3 dark:text-zinc-400">{tile.label}</div>
          <div className={cx("mt-1 font-display text-[24px] font-bold tracking-[-0.02em]", tile.warn && "text-coral-d dark:text-coral")}>
            {tile.value}
          </div>
          <div className="mt-0.5 text-[11.5px] text-ink-4 dark:text-zinc-500">{tile.hint}</div>
        </Surface>
      ))}
    </div>
  );
}

// ── Where the money moved ────────────────────────────────────────────────────

function Movements({ data }: { data: Cockpit }) {
  const m = data.movements;
  const rows: { label: string; line: MoneyLine; tone: "good" | "bad" }[] = [
    { label: "New customers", line: m.new, tone: "good" },
    { label: "Upgrades", line: m.expansion, tone: "good" },
    { label: "Came back", line: m.reactivation, tone: "good" },
    { label: "Back from a pause", line: m.resumed, tone: "good" },
    { label: "Paused", line: m.paused, tone: "bad" },
    { label: "Downgrades", line: m.contraction, tone: "bad" },
    { label: "Chose to leave", line: m.churn_chose_to_leave, tone: "bad" },
    { label: "Card failed, never fixed", line: m.churn_failed_payment, tone: "bad" },
  ];
  const biggest = Math.max(1, ...rows.map((row) => Math.abs(row.line.mrr_cents)));

  return (
    <Surface className="p-5 sm:p-6">
      <SectionTitle
        title="Where the money moved"
        hint={`Last ${m.days} days · customer churn ${percent(m.customer_churn_rate, 1)} · revenue churn ${percent(m.revenue_churn_rate, 1)}`}
      />
      <ul className="space-y-2.5">
        {rows.map((row) => (
          <li
            key={row.label}
            className="grid grid-cols-[6.5rem_minmax(0,1fr)_6.25rem] items-center gap-2.5 text-[13.5px] sm:grid-cols-[10rem_minmax(0,1fr)_7rem] sm:gap-3"
          >
            <span className="truncate text-ink-2 dark:text-zinc-300">{row.label}</span>
            <div className="h-2 rounded-full bg-ink/[0.06] dark:bg-white/10">
              <div
                className={cx("h-full rounded-full", row.tone === "good" ? "bg-mint-d" : "bg-coral-d")}
                style={{ width: `${(Math.abs(row.line.mrr_cents) / biggest) * 100}%` }}
              />
            </div>
            <span className="whitespace-nowrap text-right tabular-nums">
              <span className={cx("font-semibold", row.line.mrr_cents < 0 && "text-coral-d dark:text-coral")}>
                {signed(row.line.mrr_cents)}
              </span>
              <span className="ml-1.5 text-[12px] text-ink-4 dark:text-zinc-500">{count(row.line.customers)}</span>
            </span>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex items-center justify-between border-t border-dashline pt-3 text-[14px] dark:border-zinc-800">
        <span className="font-medium">Net change in monthly revenue</span>
        <span className={cx("font-display text-[20px] font-bold", m.net_mrr_cents < 0 && "text-coral-d dark:text-coral")}>
          {signed(m.net_mrr_cents)}
        </span>
      </div>
      <SavedByRetention saved={data.saved} recovery={data.payment_recovery} cancelFlow={data.cancel_flow} />
    </Surface>
  );
}

function SavedByRetention({
  saved,
  recovery,
  cancelFlow,
}: {
  saved: Cockpit["saved"];
  recovery: Cockpit["payment_recovery"];
  cancelFlow: Cockpit["cancel_flow"];
}) {
  return (
    <div className="mt-4 rounded-2xl bg-mint-2/60 p-4 dark:bg-mint-d/15">
      <div className="flex items-center gap-1.5 text-[13px] font-semibold text-mint-d dark:text-mint">
        <LifeBuoy className="h-4 w-4" aria-hidden="true" /> Kept by retention, last 30 days
      </div>
      {recovery.failed > 0 && (
        <p className="mt-1 text-[12.5px] text-ink-2 dark:text-zinc-300">
          Failed cards fixed: <span className="font-semibold">{count(recovery.recovered)}</span> of {count(recovery.failed)} (
          {percent(recovery.rate)}) · {count(recovery.still_trying)} still being retried · industry median about 13%
        </p>
      )}
      {cancelFlow.decided > 0 && (
        <p className="mt-1 text-[12.5px] text-ink-2 dark:text-zinc-300">
          Stayed after starting to cancel: <span className="font-semibold">{count(cancelFlow.stayed)}</span> of{" "}
          {count(cancelFlow.decided)} ({percent(cancelFlow.rate)}) · a good flow keeps 15–30%
          {cancelFlow.reasons.length > 0 && ` · top reason: “${cancelFlow.reasons[0].label}”`}
        </p>
      )}
      {saved.length === 0 ? (
        <p className="mt-1 text-[12.5px] text-ink-3 dark:text-zinc-400">
          Nothing recorded yet. Fixed cards and cancellations that were talked out show up here.
        </p>
      ) : (
        <ul className="mt-2 grid gap-2 sm:grid-cols-2">
          {saved.map((item) => (
            <li key={item.name} className="text-[13px]">
              <span className="font-semibold">{money(item.mrr_cents)}/mo</span>{" "}
              <span className="text-ink-3 dark:text-zinc-400">
                · {SAVED_LABELS[item.name] ?? item.name.replace(/_/g, " ")} ({count(item.customers)})
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Funnel({ data }: { data: Cockpit }) {
  const f = data.funnel;
  const steps = [
    { label: "Signed up", value: f.signups },
    { label: "Made a link", value: f.made_a_link },
    { label: "Got a first click", value: f.got_a_click },
    { label: "Started paying", value: f.started_paying },
  ];
  return (
    <Surface className="p-5 sm:p-6">
      <SectionTitle title="New accounts" hint={`Signed up in the last ${f.days} days, and how far they got`} />
      <StepList steps={steps} base={f.signups} />
      <p className="mt-4 text-[12px] text-ink-4 dark:text-zinc-500">
        Counts every new account, including ones made for LevelCode, so the first step runs high.
      </p>
    </Surface>
  );
}

/** Each step as a share of the first; the last step in mint. */
function StepList({ steps, base }: { steps: { label: string; value: number }[]; base: number }) {
  return (
    <ol className="space-y-3">
      {steps.map((step, index) => {
        const share = base > 0 ? step.value / base : 0;
        return (
          <li key={step.label}>
            <div className="flex items-baseline justify-between gap-3 text-[13.5px]">
              <span>
                <span className="mr-2 font-mono text-[11px] text-ink-4">{index + 1}</span>
                {step.label}
              </span>
              <span className="whitespace-nowrap tabular-nums">
                <span className="font-semibold">{count(step.value)}</span>
                {index > 0 && <span className="ml-1.5 text-[12px] text-ink-4 dark:text-zinc-500">{percent(share)}</span>}
              </span>
            </div>
            <Meter value={share} tone={index === steps.length - 1 ? "mint" : "brand"} className="mt-1.5" label={`${step.label}: ${percent(share)}`} />
          </li>
        );
      })}
    </ol>
  );
}

// ── Pages that earn ──────────────────────────────────────────────────────────

/** Small shares keep their digits: 0.0001 → "0.01%", 0.034 → "3.4%". */
function smallPercent(fraction: number): string {
  if (fraction === 0) return "0%";
  return percent(fraction, fraction < 0.001 ? 2 : fraction < 0.1 ? 1 : 0);
}

function trendLine(now: number, before: number, days: number): string {
  if (now === 0 && before === 0) return `None yet, and none the ${days} days before`;
  if (now === before) return `Same as the ${days} days before`;
  return `${now > before ? "Up" : "Down"} ${count(Math.abs(now - before))} from ${count(before)} the ${days} days before`;
}

function EarningPagesBand({ data }: { data: Cockpit }) {
  const e = data.earning_pages;
  const average = e.pages > 0 ? Math.round(e.paid_cents / e.pages) : null;
  const feeShare = e.paid_cents > 0 ? e.fee_cents / e.paid_cents : null;
  const paidPlanShare = e.pages > 0 ? e.on_paid_plan / e.pages : null;
  const steps = [
    { label: "Made a personal page", value: e.funnel.pages },
    { label: "Can take payments", value: e.funnel.taking_payments },
    { label: "Paid at least once", value: e.funnel.ever_paid },
    { label: `Paid in the last ${e.days} days`, value: e.funnel.earning },
  ];

  return (
    <Surface className="p-5 sm:p-6">
      <SectionTitle
        title="Pages that earn"
        hint={`Personal pages that took a support or a membership payment in the last ${e.days} days`}
      />
      {!e.switched_on && (
        <p className="mb-4 flex items-start gap-2 rounded-2xl bg-sun-2/70 p-3 text-[13px] leading-relaxed text-ink-2 dark:bg-sun-d/20 dark:text-zinc-200">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-sun-d dark:text-sun" aria-hidden="true" />
          Support payments are switched off on this server, so no page can be paid yet. SUPPORT_PAYMENTS_ENABLED=true turns
          them on (see SUPPORT_SETUP.md).
        </p>
      )}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-3">
            <span className="font-display text-[40px] font-bold leading-none tracking-[-0.03em]">
              <HandCoins className="mr-2 inline h-7 w-7 align-[-3px] text-mint-d dark:text-mint" aria-hidden="true" />
              {count(e.pages)}
            </span>
            <span className="text-[14.5px] text-ink-3 dark:text-zinc-400">
              of {count(e.goal)} earning pages · {smallPercent(e.progress)}
            </span>
          </div>
          <Meter value={e.progress} tone="mint" className="mt-3" label="Progress to the earning pages goal" />
          <p className="mt-2 text-[12.5px] text-ink-3 dark:text-zinc-400">
            {trendLine(e.pages, e.pages_prior, e.days)}.{e.goal_basis && ` The goal is ${e.goal_basis}.`}
          </p>
          <dl className="mt-5 grid grid-cols-2 gap-3 xl:grid-cols-4">
            <PageStat
              label="Paid to pages"
              value={dollars(e.paid_cents)}
              hint={`${plural(e.supports, "support")} · ${plural(e.member_payments, "member payment")}`}
            />
            <PageStat
              label="Per earning page"
              value={average === null ? "—" : money(average)}
              hint={`assumed ${money(e.assumed.average_paid_cents)}`}
            />
            <PageStat
              label="thin.ly's cut"
              value={percent(feeShare, 1)}
              hint={`${money(e.fee_cents)} · assumed ${percent(e.assumed.fee_share)}`}
            />
            <PageStat
              label="On a paid plan"
              value={percent(paidPlanShare)}
              hint={`${plural(e.on_paid_plan, "page")} · assumed ${percent(e.assumed.paid_plan_share)}`}
            />
          </dl>
        </div>
        <div className="min-w-0">
          <div className="mb-3 text-[13.5px] font-semibold">From page to paid</div>
          <StepList steps={steps} base={e.funnel.pages} />
          <p className="mt-4 text-[12px] text-ink-4 dark:text-zinc-500">
            {plural(e.members_now, "member")} paying right now. Fans' private pages aren't counted.
          </p>
        </div>
      </div>
    </Surface>
  );
}

function PageStat({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="min-w-0 rounded-2xl bg-canvas p-3.5 dark:bg-zinc-950">
      <dt className="text-[12px] text-ink-3 dark:text-zinc-400">{label}</dt>
      <dd className="mt-0.5 font-display text-[21px] font-bold tracking-[-0.02em]">{value}</dd>
      <dd className="text-[11.5px] text-ink-4 dark:text-zinc-500">{hint}</dd>
    </div>
  );
}

// ── People to call ───────────────────────────────────────────────────────────

const RISK_TONE = { high: "bad", medium: "warn", low: "neutral" } as const;

function SaveList({
  rows,
  token,
  onContacted,
}: {
  rows: SaveRow[];
  token: string;
  onContacted: (userId: number, contacted: Contacted) => void;
}) {
  return (
    <section>
      <SectionTitle
        title="Customers to save"
        hint="Paying customers showing the signs that come before a cancellation, worst first"
      />
      {rows.length === 0 ? (
        <EmptyCard text="No paying customer shows a warning sign right now." />
      ) : (
        <ul className="space-y-3">
          {rows.map((row) => (
            <PersonCard
              key={row.user_id}
              userId={row.user_id}
              kind="save"
              token={token}
              name={row.name}
              email={row.email}
              handle={row.handle}
              badge={<Pill tone={RISK_TONE[row.risk]} dot>{row.risk === "high" ? "High risk" : row.risk === "medium" ? "Medium risk" : "Watch"}</Pill>}
              money={`${money(row.mrr_cents)}/mo · ${planLabel(row.plan, row.interval)}`}
              reasons={row.reasons.map((reason) => reason.text)}
              action={row.action}
              message={row.message}
              subject="Your thin.ly plan"
              contacted={row.contacted}
              onContacted={onContacted}
              facts={[
                row.last_active_at ? `Seen ${timeAgo(row.last_active_at)}` : "Not seen since sign-ins were recorded",
                `${count(row.clicks_14d)} clicks in 14 days`,
                plural(row.links, "link"),
              ]}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

function Leads({
  rows,
  token,
  onContacted,
}: {
  rows: LeadRow[];
  token: string;
  onContacted: (userId: number, contacted: Contacted) => void;
}) {
  return (
    <section>
      <SectionTitle title="Ready to buy" hint="Free accounts doing what comes before paying, with the plan that fits" />
      {rows.length === 0 ? (
        <EmptyCard text="No free account is showing buying signals yet." />
      ) : (
        <ul className="space-y-3">
          {rows.map((row) => (
            <PersonCard
              key={row.user_id}
              userId={row.user_id}
              kind="lead"
              token={token}
              name={row.name}
              email={row.email}
              handle={row.handle}
              badge={
                <Pill tone="brand">
                  <Flame className="h-3 w-3" aria-hidden="true" /> {planLabel(row.pitch.plan, row.pitch.interval)}
                </Pill>
              }
              money={row.owner ? `Brought in by ${row.owner}` : `Signed up ${shortDate(row.signed_up_at)}`}
              reasons={row.signals.map((signal) => signal.text)}
              action={`${row.pitch.why} ${row.pitch.offer}`}
              message={row.message}
              subject={`thin.ly ${row.pitch.plan.charAt(0).toUpperCase()}${row.pitch.plan.slice(1)} for you`}
              contacted={row.contacted}
              onContacted={onContacted}
              facts={[row.last_active_at ? `Seen ${timeAgo(row.last_active_at)}` : "No sign-in recorded yet"]}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

function EmptyCard({ text }: { text: string }) {
  return (
    <Surface className="flex items-center gap-2 p-5 text-[13.5px] text-ink-3 dark:text-zinc-400">
      <Check className="h-4 w-4 text-mint-d" aria-hidden="true" /> {text}
    </Surface>
  );
}

function PersonCard({
  userId,
  kind,
  token,
  name,
  email,
  handle,
  badge,
  money: moneyLine,
  reasons,
  action,
  message,
  subject,
  facts,
  contacted,
  onContacted,
}: {
  userId: number;
  kind: "save" | "lead";
  token: string;
  name: string;
  email: string;
  handle?: string | null;
  badge: ReactNode;
  money: string;
  reasons: string[];
  action: string;
  message: string;
  subject: string;
  facts: string[];
  contacted?: Contacted | null;
  onContacted: (userId: number, contacted: Contacted) => void;
}) {
  const [showNote, setShowNote] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);

  const mark = async () => {
    setSaving(true);
    setFailed(null);
    try {
      onContacted(userId, await markContacted(token, userId, kind));
    } catch (err) {
      setFailed(err instanceof ApiError ? err.message : "Could not save that.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <li>
      <Surface className="p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-display text-[16.5px] font-bold tracking-[-0.01em]">{name}</span>
              {badge}
            </div>
            <div className="mt-0.5 truncate text-[12.5px] text-ink-3 dark:text-zinc-400">
              {email}
              {handle && <span className="text-ink-4"> · @{handle}</span>}
            </div>
          </div>
          <div className="text-right text-[13px] font-semibold tabular-nums">{moneyLine}</div>
        </div>

        <ul className="mt-3 flex flex-wrap gap-1.5">
          {reasons.map((reason) => (
            <li key={reason}>
              <Pill tone={kind === "save" ? "warn" : "info"}>{reason}</Pill>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[13.5px] leading-relaxed text-ink-2 dark:text-zinc-300">{action}</p>
        <p className="mt-1.5 text-[12px] text-ink-4 dark:text-zinc-500">{facts.join(" · ")}</p>

        {showNote && (
          <pre className="mt-3 whitespace-pre-wrap rounded-xl bg-canvas p-3 font-sans text-[13px] leading-relaxed text-ink-2 dark:bg-zinc-950 dark:text-zinc-300">
            {message}
          </pre>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Btn variant="ghost" size="sm" onClick={() => setShowNote((open) => !open)} aria-expanded={showNote}>
            {showNote ? "Hide note" : "Show note"}
          </Btn>
          <CopyButton text={message} label="Copy note" />
          <a
            href={mailto(email, subject, message)}
            className="inline-flex items-center gap-1.5 rounded-full border border-dashline bg-canvas-2 px-3 py-1.5 text-[12.5px] font-medium text-ink transition hover:border-ink/40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
          >
            <Mail className="h-3.5 w-3.5" aria-hidden="true" /> Email
          </a>
          {contacted ? (
            <span className="inline-flex items-center gap-1 text-[12.5px] text-mint-d dark:text-mint" title={fullDate(contacted.at)}>
              <Check className="h-3.5 w-3.5" aria-hidden="true" /> {contacted.by.startsWith("@") ? contacted.by : `@${contacted.by}`} reached out{" "}
              {timeAgo(contacted.at)}
            </span>
          ) : (
            <Btn variant="soft" size="sm" onClick={mark} loading={saving}>
              Mark as contacted
            </Btn>
          )}
          {failed && <span className="text-[12px] text-coral-d">{failed}</span>}
        </div>
      </Surface>
    </li>
  );
}

// ── Who uses landing pages ───────────────────────────────────────────────────

function LandingPagesUse({ data }: { data: Cockpit }) {
  const l = data.landing_pages;
  const tiles = [
    {
      label: "Paying customers using them",
      value: count(l.paying_in_use.customers),
      hint: `${money(l.paying_in_use.mrr_cents)}/mo · ${count(l.paying.customers)} paying customers have one`,
    },
    { label: "Accounts using them", value: count(l.in_use), hint: `${count(l.accounts)} have one · ${count(l.live)} live` },
    { label: `Made in ${l.days} days`, value: count(l.made), hint: "new landing pages" },
    { label: `Views in ${l.days} days`, value: count(l.views), hint: "on live landing pages" },
  ];
  return (
    <section>
      <SectionTitle
        title="Who uses landing pages"
        hint={`To check before changing how landing pages are sold. Using one means editing it, or a live page getting views, in the last ${l.days} days.`}
      />
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {tiles.map((tile) => (
          <Surface key={tile.label} className="p-4">
            <div className="text-[12.5px] text-ink-3 dark:text-zinc-400">{tile.label}</div>
            <div className="mt-1 font-display text-[24px] font-bold tracking-[-0.02em]">{tile.value}</div>
            <div className="mt-0.5 text-[11.5px] text-ink-4 dark:text-zinc-500">{tile.hint}</div>
          </Surface>
        ))}
      </div>
      {l.customers.length === 0 ? (
        <div className="mt-3">
          <EmptyCard text={`No paying customer used a landing page in the last ${l.days} days.`} />
        </div>
      ) : (
        <Surface className="mt-3 overflow-x-auto p-0">
          <table className="w-full min-w-[760px] text-left text-[13.5px]">
            <caption className="sr-only">Paying customers who use landing pages, most revenue first</caption>
            <thead className="whitespace-nowrap text-[12px] text-ink-3 dark:text-zinc-400">
              <tr className="border-b border-dashline dark:border-zinc-800">
                <th className="min-w-[13rem] px-5 py-3 font-medium">Paying customer</th>
                <th className="px-3 py-3 font-medium">Plan</th>
                <th className="px-3 py-3 text-right font-medium">Monthly</th>
                <th className="px-3 py-3 text-right font-medium">Landing pages</th>
                <th className="px-3 py-3 text-right font-medium">Views ({l.days} days)</th>
                <th className="px-3 py-3 font-medium">Last edited</th>
                <th className="px-5 py-3 font-medium">Personal page</th>
              </tr>
            </thead>
            <tbody>
              {l.customers.map((row) => (
                <tr key={row.user_id} className="border-b border-dashline last:border-0 dark:border-zinc-800">
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-2 font-medium">
                      <LayoutTemplate className="h-4 w-4 shrink-0 text-ink-4" aria-hidden="true" /> {row.name}
                    </div>
                    <div className="text-[12px] text-ink-4">
                      {row.email}
                      {row.handle && ` · @${row.handle}`}
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-3 py-3">{planLabel(row.plan, row.interval)}</td>
                  <td className="px-3 py-3 text-right font-semibold tabular-nums">{money(row.mrr_cents)}</td>
                  <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums">
                    {count(row.pages)} <span className="text-ink-4">· {count(row.live)} live</span>
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums">{count(row.views)}</td>
                  <td
                    className="whitespace-nowrap px-3 py-3 text-ink-3 dark:text-zinc-400"
                    title={row.last_edited_at ? fullDate(row.last_edited_at) : undefined}
                  >
                    {row.last_edited_at ? timeAgo(row.last_edited_at) : "—"}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3">
                    {row.earning_page ? (
                      <Pill tone="good" dot>
                        Earns
                      </Pill>
                    ) : (
                      <span className="text-[12.5px] text-ink-4">Not earning</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Surface>
      )}
    </section>
  );
}

// ── Is the weekly email worth sending? ───────────────────────────────────────

function WeeklyResultsTest({ data }: { data: Cockpit }) {
  const w = data.weekly_results;
  const groups = [
    { label: "Get the weekly email", group: w.treated },
    { label: "Held out (10%)", group: w.holdout },
  ];
  return (
    <Surface className="p-5 sm:p-6">
      <SectionTitle
        title="Does the weekly email keep customers?"
        hint={`A fixed 10% of accounts never get it. Cancellations among paying customers, last ${w.window_days} days · ${count(w.sent_last_7_days)} sent this week`}
      />
      <div className="grid gap-3 sm:grid-cols-[1fr_1fr_1.3fr]">
        {groups.map(({ label, group }) => (
          <div key={label} className="rounded-2xl bg-canvas p-4 dark:bg-zinc-950">
            <div className="text-[12.5px] text-ink-3 dark:text-zinc-400">{label}</div>
            <div className="mt-1 font-display text-[24px] font-bold tracking-[-0.02em]">{percent(group.rate, 1)}</div>
            <div className="text-[12px] text-ink-4 dark:text-zinc-500">
              {count(group.churned)} of {count(group.customers)} cancelled
            </div>
          </div>
        ))}
        <div className="flex items-center rounded-2xl border border-dashline p-4 text-[13.5px] leading-relaxed dark:border-zinc-800">
          <p>
            {w.verdict}
            {w.p_value !== null && <span className="text-ink-4 dark:text-zinc-500"> (p = {w.p_value})</span>}
          </p>
        </div>
      </div>
    </Surface>
  );
}

// ── The team ─────────────────────────────────────────────────────────────────

function Reps({ data }: { data: Cockpit }) {
  return (
    <section>
      <SectionTitle
        title="Who brought in whom"
        hint={`Signups through each person's referral link, and what those customers pay now · customers inviting customers (“Give $10, get $10”): ${count(data.referrals.signups)} signups in ${data.referrals.days} days, ${count(data.referrals.paying_now)} paying (${money(data.referrals.mrr_cents)}/mo), ${money(data.referrals.credits_given_cents)} in credits`}
      />
      {data.reps.length === 0 ? (
        <EmptyCard text="Give someone the sales role and a profile handle, and their referral link shows up here." />
      ) : (
        <Surface className="overflow-x-auto p-0">
          <table className="w-full min-w-[640px] text-left text-[13.5px]">
            <thead className="text-[12px] text-ink-3 dark:text-zinc-400">
              <tr className="border-b border-dashline dark:border-zinc-800">
                <th className="px-5 py-3 font-medium">Person</th>
                <th className="px-3 py-3 font-medium">Referral link</th>
                <th className="px-3 py-3 text-right font-medium">Signups (30 days)</th>
                <th className="px-3 py-3 text-right font-medium">Paying now</th>
                <th className="px-5 py-3 text-right font-medium">Monthly revenue</th>
              </tr>
            </thead>
            <tbody>
              {data.reps.map((rep) => (
                <tr key={rep.handle} className="border-b border-dashline last:border-0 dark:border-zinc-800">
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-2 font-medium">
                      <Users className="h-4 w-4 text-ink-4" aria-hidden="true" /> {rep.name}
                      {data.me.handle === rep.handle && <Pill tone="brand">You</Pill>}
                    </div>
                    <div className="text-[12px] text-ink-4">@{rep.handle}</div>
                  </td>
                  <td className="px-3 py-3">
                    <CopyButton text={rep.referral_link} label="Copy link" />
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums">
                    {count(rep.signups_last_30_days)} <span className="text-ink-4">/ {count(rep.signups)}</span>
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums">{count(rep.paying_customers)}</td>
                  <td className="px-5 py-3 text-right font-semibold tabular-nums">{money(rep.mrr_cents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Surface>
      )}
    </section>
  );
}
