// Renders a campaign plan: the strategy in a sentence, where the money goes,
// what to expect, and what thin.ly does along the way.
//
// One component for two places — the public landing page (read-only, compact)
// and the launch wizard (editable budgets) — so a visitor sees exactly the
// plan they will get after signing up.

import { SUPPORTERS_GOAL, type FleetService, type Plan, type PlanChannel } from "@/types/copilot";
import { count, countRange, currencySymbol, money, moneyRange, percent, shortDate } from "@/utils/money";
import { ChevronDown, Sparkles, X } from "lucide-react";
import { useState } from "react";
import { cx } from "./classes";
import { CopyButton, Eyebrow, Pill, Surface } from "./ui";

const SEGMENT_COLORS = [
  "bg-violetBrand",
  "bg-mint-d",
  "bg-coral-d",
  "bg-sky-d",
  "bg-sun-d",
  "bg-lilac-d",
  "bg-peach-d",
];

export interface PlanViewProps {
  plan: Plan;
  /** Hide copy, steps and the fine print (landing page). */
  compact?: boolean;
  /** Let the customer change or remove channel budgets (wizard). */
  onBudgetChange?: (channelKey: string, cents: number) => void;
  onRemoveChannel?: (channelKey: string) => void;
  /** Dim the words while the AI copilot rewrites them. */
  writing?: boolean;
  /** The plan sits in a narrow column (beside the brief): stack the channel cards. */
  narrow?: boolean;
}

export function PlanView({
  plan,
  compact = false,
  onBudgetChange,
  onRemoveChannel,
  writing = false,
  narrow = false,
}: PlanViewProps) {
  const currency = plan.budget.currency;
  const paid = plan.channels.filter((c) => c.kind === "paid" && c.budget_cents > 0);
  const free = plan.channels.filter((c) => !(c.kind === "paid" && c.budget_cents > 0));

  return (
    <div className="flex flex-col gap-3.5">
      {/* Strategy */}
      <Surface tone="ink" className="overflow-hidden px-6 py-6">
        <div className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-[radial-gradient(circle,rgba(124,58,237,0.28),transparent_70%)]" />
        <div className="relative">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <Pill tone="onDark">{plan.goal.label}</Pill>
            <Pill tone="onDark">
              {plan.audience.label}
              {plan.audience.inferred && <span className="opacity-60"> · detected</span>}
            </Pill>
            <Pill tone="onDark">
              {shortDate(plan.schedule.starts_on)} – {shortDate(plan.schedule.ends_on)}
            </Pill>
            {plan.generated_by === "ai" && (
              <Pill tone="onDark" className="!bg-violetBrand/40 !text-white">
                <Sparkles className="h-3 w-3" aria-hidden="true" /> Copy written by AI
              </Pill>
            )}
          </div>
          <p
            className={cx(
              "max-w-3xl font-display text-[19px] font-medium leading-snug tracking-[-0.01em] transition-opacity sm:text-[21px]",
              writing && "opacity-50",
            )}
          >
            {plan.summary}
          </p>
          {plan.audience.insight && !compact && (
            <p className="mt-3 max-w-3xl text-[13.5px] leading-relaxed text-white/65">{plan.audience.insight}</p>
          )}
        </div>
      </Surface>

      {/* Money */}
      <Surface className="px-6 py-5">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <Eyebrow>Where the money goes</Eyebrow>
          <div className="font-mono text-[12px] text-ink-3 dark:text-zinc-400">
            {money(plan.budget.total_cents, currency)} · {plan.budget.days} days · about{" "}
            {money(plan.budget.daily_cents, currency)}/day
          </div>
        </div>
        <BudgetBar plan={plan} />
      </Surface>

      {/* Forecast */}
      <ForecastTiles plan={plan} />

      {/* Channels */}
      <div className={cx("grid gap-3.5", narrow ? "min-[1700px]:grid-cols-2" : "md:grid-cols-2")}>
        {paid.map((channel, index) => (
          <ChannelPlanCard
            key={channel.key}
            channel={channel}
            currency={currency}
            color={SEGMENT_COLORS[index % SEGMENT_COLORS.length]}
            compact={compact}
            writing={writing}
            onBudgetChange={onBudgetChange}
            onRemove={onRemoveChannel}
          />
        ))}
      </div>

      {free.length > 0 && (
        <Surface className="px-6 py-5">
          <Eyebrow className="mb-3">Alongside, at no cost</Eyebrow>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {free.map((channel) => (
              <li key={channel.key} className="flex items-start justify-between gap-3 rounded-xl bg-canvas px-4 py-3 dark:bg-zinc-800/60">
                <div className="min-w-0">
                  <div className="text-[14px] font-semibold">{channel.name}</div>
                  <div className="mt-0.5 text-[12.5px] leading-relaxed text-ink-3 dark:text-zinc-400">{channel.detail}</div>
                </div>
                {onRemoveChannel && (
                  <button
                    type="button"
                    onClick={() => onRemoveChannel(channel.key)}
                    className="-mr-1 shrink-0 rounded-full p-1 text-ink-4 transition hover:bg-ink/[0.06] hover:text-ink dark:hover:bg-white/10 dark:hover:text-white"
                  >
                    <span className="sr-only">Remove {channel.name}</span>
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </Surface>
      )}

      {/* Timeline */}
      <Surface className="px-6 py-5">
        <Eyebrow className="mb-4">What happens when</Eyebrow>
        <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {plan.timeline.map((step, index) => (
            <li key={step.date + step.title} className="relative pl-7">
              <span className="absolute left-0 top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-ink font-mono text-[10px] text-canvas-2 dark:bg-zinc-100 dark:text-zinc-900">
                {index + 1}
              </span>
              <div className="font-mono text-[11px] text-ink-3 dark:text-zinc-400">{shortDate(step.date)}</div>
              <div className="text-[14px] font-semibold">{step.title}</div>
              <p className="mt-0.5 text-[12.5px] leading-relaxed text-ink-3 dark:text-zinc-400">{step.detail}</p>
            </li>
          ))}
        </ol>
      </Surface>

      {/* Fleet */}
      <Surface tone="lilac" className="px-6 py-5">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <Eyebrow>What thin.ly does for this campaign</Eyebrow>
          <span className="text-[12.5px] text-ink-2/80">
            {plan.services.filter((s) => s.state === "included").length} services switched on automatically
          </span>
        </div>
        <Fleet services={plan.services} />
      </Surface>

      {!compact && plan.watch_outs && plan.watch_outs.length > 0 && (
        <Surface tone="sun" className="px-6 py-5">
          <Eyebrow className="mb-2">Watch out for</Eyebrow>
          <ul className="space-y-1.5 text-[13.5px] leading-relaxed text-ink-2">
            {plan.watch_outs.map((risk) => (
              <li key={risk} className="flex gap-2">
                <span aria-hidden="true">•</span>
                <span>{risk}</span>
              </li>
            ))}
          </ul>
        </Surface>
      )}

      <ul className="space-y-1 px-1 text-[12px] leading-relaxed text-ink-3 dark:text-zinc-500">
        {plan.assumptions.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </div>
  );
}

// ── Budget bar ──────────────────────────────────────────────────────────────

function BudgetBar({ plan }: { plan: Plan }) {
  const currency = plan.budget.currency;
  const total = Math.max(plan.budget.total_cents, 1);
  const paid = plan.channels.filter((c) => c.kind === "paid" && c.budget_cents > 0);
  const reserve = plan.budget.reserve_cents;

  if (paid.length === 0) {
    return (
      <p className="text-[13.5px] text-ink-3 dark:text-zinc-400">
        No paid channels in this plan
        {reserve > 0 ? ` — the full ${money(reserve, currency)} stays in your pocket.` : "."}
      </p>
    );
  }

  return (
    <div>
      <div
        className="flex h-4 w-full overflow-hidden rounded-full bg-ink/[0.06] dark:bg-white/10"
        role="img"
        aria-label={`Budget split: ${paid.map((c) => `${c.name} ${money(c.budget_cents, currency)}`).join(", ")}${
          reserve > 0 ? `, reserve ${money(reserve, currency)}` : ""
        }`}
      >
        {paid.map((channel, index) => (
          <div
            key={channel.key}
            className={cx("h-full transition-[width] duration-500", SEGMENT_COLORS[index % SEGMENT_COLORS.length], index > 0 && "border-l-2 border-canvas-2 dark:border-zinc-900")}
            style={{ width: `${(channel.budget_cents / total) * 100}%` }}
          />
        ))}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-[13px]">
        {paid.map((channel, index) => (
          <li key={channel.key} className="flex items-center gap-2">
            <span className={cx("h-2.5 w-2.5 rounded-sm", SEGMENT_COLORS[index % SEGMENT_COLORS.length])} aria-hidden="true" />
            <span className="font-medium">{channel.name}</span>
            <span className="font-mono text-ink-3 dark:text-zinc-400">
              {money(channel.budget_cents, currency)} · {percent(channel.budget_cents / total)}
            </span>
          </li>
        ))}
        {reserve > 0 && (
          <li className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-sm border border-dashed border-ink-3" aria-hidden="true" />
            <span className="font-medium">Reserve</span>
            <span className="font-mono text-ink-3 dark:text-zinc-400">
              {money(reserve, currency)} · held for the winner
            </span>
          </li>
        )}
      </ul>
    </div>
  );
}

// ── Forecast ────────────────────────────────────────────────────────────────

function ForecastTiles({ plan }: { plan: Plan }) {
  const { forecast, budget } = plan;
  const hasPaid = forecast.clicks_high > 0;
  const visitorsTarget = plan.kpis.find((k) => k.key === "visitors")?.target;

  if (!hasPaid) return null;

  return (
    <div className="grid grid-cols-2 gap-3.5 2xl:grid-cols-4">
      <Surface tone="mint" className="px-5 py-4">
        <Eyebrow>Expected visitors</Eyebrow>
        <div className="mt-1 font-display text-[28px] font-extrabold leading-none tracking-[-0.03em]">
          {countRange(forecast.clicks_low, forecast.clicks_high)}
        </div>
        <p className="mt-1.5 text-[12px] text-ink-2/80">
          Real people. {visitorsTarget ? `Your target: ${count(visitorsTarget)}.` : ""}
        </p>
      </Surface>
      <Surface tone="peach" className="px-5 py-4">
        <Eyebrow>Cost per visitor</Eyebrow>
        <div className="mt-1 font-display text-[28px] font-extrabold leading-none tracking-[-0.03em]">
          {moneyRange(forecast.cost_per_click_low_cents, forecast.cost_per_click_high_cents, budget.currency)}
        </div>
        <p className="mt-1.5 text-[12px] text-ink-2/80">Planning range, replaced by your real cost.</p>
      </Surface>
      {forecast.conversions_high !== undefined && forecast.conversions_high > 0 ? (
        <Surface tone="lilac" className="px-5 py-4">
          <Eyebrow>Expected {forecast.conversion_label}</Eyebrow>
          <div className="mt-1 font-display text-[28px] font-extrabold leading-none tracking-[-0.03em]">
            {countRange(forecast.conversions_low, forecast.conversions_high)}
          </div>
          <p className="mt-1.5 text-[12px] text-ink-2/80">
            {plan.goal.key === SUPPORTERS_GOAL ? (
              <>
                An estimate: if {rate(forecast.conversion_rate_low)}–{rate(forecast.conversion_rate_high)} of visitors support
                you or join.
              </>
            ) : (
              <>
                If {percent(forecast.conversion_rate_low, 0)}–{percent(forecast.conversion_rate_high, 0)} of visitors convert.
              </>
            )}
          </p>
        </Surface>
      ) : (
        <Surface tone="lilac" className="px-5 py-4">
          <Eyebrow>Channels</Eyebrow>
          <div className="mt-1 font-display text-[28px] font-extrabold leading-none tracking-[-0.03em]">
            {plan.channels.length}
          </div>
          <p className="mt-1.5 text-[12px] text-ink-2/80">Each with its own tracked link.</p>
        </Surface>
      )}
      <Surface tone="sky" className="px-5 py-4">
        <Eyebrow>Reach</Eyebrow>
        <div className="mt-1 font-display text-[28px] font-extrabold leading-none tracking-[-0.03em]">
          {forecast.impressions_high > 0
            ? `${abbreviate(forecast.impressions_low)}–${abbreviate(forecast.impressions_high)}`
            : "—"}
        </div>
        <p className="mt-1.5 text-[12px] text-ink-2/80">Times your ads are shown.</p>
      </Surface>
    </div>
  );
}

/** A planning rate with as much precision as it needs: 0.005 → "0.5%", 0.02 → "2%". */
function rate(fraction: number | undefined): string {
  return percent(fraction, fraction !== undefined && fraction < 0.01 ? 1 : 0);
}

function abbreviate(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (n >= 1_000) return `${Math.round(n / 1_000)}k`;
  return String(n);
}

// ── Channel card ────────────────────────────────────────────────────────────

function ChannelPlanCard({
  channel,
  currency,
  color,
  compact: isCompact,
  writing,
  onBudgetChange,
  onRemove,
}: {
  channel: PlanChannel;
  currency: string;
  color: string;
  compact: boolean;
  writing: boolean;
  onBudgetChange?: (key: string, cents: number) => void;
  onRemove?: (key: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<string | null>(null);
  const headlines = channel.creative.headlines ?? [];
  const bodies = channel.creative.bodies ?? [];

  const commit = () => {
    if (draft === null || !onBudgetChange) return;
    const cents = Math.max(0, Math.round(Number.parseFloat(draft.replace(/[^\d.]/g, "") || "0") * 100));
    if (cents !== channel.budget_cents) onBudgetChange(channel.key, cents);
    setDraft(null);
  };

  return (
    <Surface as="article" className="flex flex-col px-5 py-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className={cx("h-2.5 w-2.5 shrink-0 rounded-sm", color)} aria-hidden="true" />
            <h3 className="font-display text-[17px] font-bold leading-tight tracking-[-0.015em]">{channel.name}</h3>
          </div>
          <p className="mt-0.5 text-[12.5px] text-ink-3 dark:text-zinc-400">{channel.detail}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {onBudgetChange ? (
            <label className="flex items-center rounded-full border border-dashline bg-canvas px-3 py-1.5 focus-within:border-ink dark:border-zinc-700 dark:bg-zinc-800 dark:focus-within:border-zinc-300">
              <span className="sr-only">Budget for {channel.name}</span>
              <span className="font-mono text-[13px] text-ink-3 dark:text-zinc-400">{currencySymbol(currency)}</span>
              <input
                inputMode="decimal"
                className="w-16 bg-transparent text-right font-display text-[16px] font-bold outline-none"
                value={draft ?? String(channel.budget_cents / 100)}
                onChange={(e) => setDraft(e.target.value)}
                onBlur={commit}
                onKeyDown={(e) => {
                  if (e.key === "Enter") (e.target as HTMLInputElement).blur();
                }}
              />
            </label>
          ) : (
            <span className="font-display text-[22px] font-extrabold tracking-[-0.03em]">
              {money(channel.budget_cents, currency)}
            </span>
          )}
          {onRemove && (
            <button
              type="button"
              onClick={() => onRemove(channel.key)}
              className="rounded-full p-1.5 text-ink-4 transition hover:bg-ink/[0.06] hover:text-ink dark:hover:bg-white/10 dark:hover:text-white"
            >
              <span className="sr-only">Remove {channel.name}</span>
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <dl className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-canvas px-3 py-2.5 text-center dark:bg-zinc-800/60">
        <div>
          <dt className="font-mono text-[9.5px] uppercase tracking-wider text-ink-3 dark:text-zinc-400">Per day</dt>
          <dd className="font-display text-[15px] font-bold">{money(channel.daily_budget_cents, currency)}</dd>
        </div>
        <div>
          <dt className="font-mono text-[9.5px] uppercase tracking-wider text-ink-3 dark:text-zinc-400">Visitors</dt>
          <dd className="font-display text-[15px] font-bold">
            {countRange(channel.forecast.clicks_low, channel.forecast.clicks_high)}
          </dd>
        </div>
        <div>
          <dt className="font-mono text-[9.5px] uppercase tracking-wider text-ink-3 dark:text-zinc-400">Cost each</dt>
          <dd className="font-display text-[15px] font-bold">
            {moneyRange(channel.benchmark.cpc_low_cents, channel.benchmark.cpc_high_cents, currency)}
          </dd>
        </div>
      </dl>

      <p className={cx("mt-3 text-[13.5px] leading-relaxed text-ink-2 transition-opacity dark:text-zinc-300", writing && "opacity-50")}>
        {channel.why}
      </p>

      {!isCompact && (
        <>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            className="mt-3 inline-flex items-center gap-1 self-start rounded-full text-[13px] font-medium text-violetBrand hover:underline dark:text-violetBrand-2"
          >
            {open ? "Hide" : "Preview"} the launch kit
            <ChevronDown className={cx("h-4 w-4 transition-transform", open && "rotate-180")} aria-hidden="true" />
          </button>

          {open && (
            <div className={cx("mt-3 space-y-4 border-t border-dashline pt-4 transition-opacity dark:border-zinc-800", writing && "opacity-50")}>
              {channel.targeting.length > 0 && (
                <div>
                  <Eyebrow className="mb-1.5">Targeting to start with</Eyebrow>
                  <ul className="space-y-1 text-[13px] text-ink-2 dark:text-zinc-300">
                    {channel.targeting.map((line) => (
                      <li key={line} className="flex gap-2">
                        <span aria-hidden="true" className="text-ink-4">›</span>
                        {line}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {headlines.length > 0 && <CopyList title="Headlines" items={headlines} limit={channel.creative.limits?.headline} />}
              {bodies.length > 0 && <CopyList title="Body copy" items={bodies} limit={channel.creative.limits?.body} />}
              <div>
                <Eyebrow className="mb-1.5">Steps you will follow</Eyebrow>
                <ol className="space-y-1.5 text-[13px] text-ink-2 dark:text-zinc-300">
                  {channel.checklist.map((step, index) => (
                    <li key={step.key} className="flex gap-2">
                      <span className="font-mono text-[11px] text-ink-4">{index + 1}.</span>
                      <span>
                        <span className="font-medium text-ink dark:text-zinc-100">{step.label}.</span> {step.detail}
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          )}
        </>
      )}
    </Surface>
  );
}

/** A list of copy lines, each with its length against the platform limit. */
export function CopyList({ title, items, limit }: { title: string; items: string[]; limit?: number | null }) {
  return (
    <div>
      <Eyebrow className="mb-1.5">
        {title}
        {limit ? ` · max ${limit} characters` : ""}
      </Eyebrow>
      <ul className="space-y-1.5">
        {items.map((text) => (
          <li
            key={text}
            className="flex items-start justify-between gap-3 rounded-xl bg-canvas px-3 py-2 text-[13.5px] leading-relaxed dark:bg-zinc-800/60"
          >
            <span className="min-w-0 break-words">{text}</span>
            <span className="flex shrink-0 items-center gap-2">
              {limit ? (
                <span className={cx("font-mono text-[10.5px]", text.length > limit ? "text-coral-d" : "text-ink-4")}>
                  {text.length}/{limit}
                </span>
              ) : null}
              <CopyButton text={text} iconOnly variant="ghost" label={`Copy: ${text}`} className="!p-1.5" />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ── Fleet ───────────────────────────────────────────────────────────────────

const SERVICE_STATE: Record<string, { label: string; className: string }> = {
  included: { label: "On", className: "bg-mint-d text-white" },
  active: { label: "Active", className: "bg-mint-d text-white" },
  setup: { label: "1 step to set up", className: "bg-sun text-ink" },
  optional: { label: "Optional", className: "bg-white/60 text-ink-2" },
};

/** onCard: the list sits on a white card that turns dark in dark mode (the
 * campaign's own page, retro.css) instead of the always-light lilac panel. */
export function Fleet({ services, onCard = false }: { services: FleetService[]; onCard?: boolean }) {
  return (
    <ul className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
      {services.map((service) => {
        const state = SERVICE_STATE[service.state ?? "optional"] ?? SERVICE_STATE.optional;
        return (
          <li key={service.key} className={cx("rounded-xl px-4 py-3", onCard ? "bg-[var(--cx-soft,#f6f4fb)]" : "bg-white/55")}>
            <div className="flex items-center justify-between gap-2">
              <span className={cx("text-[13.5px] font-semibold text-ink", onCard && "dark:text-zinc-100")}>{service.name}</span>
              <span className={cx("shrink-0 rounded-full px-2 py-0.5 font-mono text-[9.5px] uppercase tracking-wider", state.className)}>
                {state.label}
              </span>
            </div>
            <p className={cx("mt-1 text-[12.5px] leading-relaxed", onCard ? "text-ink-3 dark:text-zinc-400" : "text-ink-2/85")}>
              {service.summary}
            </p>
          </li>
        );
      })}
    </ul>
  );
}
