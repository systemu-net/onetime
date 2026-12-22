// Statistics (/statistics): what Home was until 2026-12-21, when Home became
// the creator's own page. One click from the page ("Statistics" in its top
// bar and in the menu), for when you want to know more.
//
// It leads with the creator's page: the steps from an empty page to the first
// supporter, as a timeline (2026-11-28: thin.ly specializes in personal pages
// and support). Then, read once in the morning and the day is planned: what
// happened since yesterday in one sentence, a plan of at most seven things
// (most urgent first, each with why and one button), four numbers against the
// period before, the links that are working, a campaign as a way to grow your
// supporters, and where the plan stands. Shortening a link happens right
// here — paste, press Enter, it's copied — and you stay here.
//
// Patterns borrowed on purpose: Buy Me a Coffee's step timeline, Bitly's quick
// create, Shopify's "things to do next", HubSpot's daily task queue and
// Stripe's headline numbers with a comparison.

import { fetchToday, type BestLink, type TodayBrief, type TodayNumber, type TodayTask } from "@/apis/today";
import { CampaignPulseCard } from "@/components/copilot/CampaignPulseCard";
import { cx } from "@/components/copilot/classes";
import { BtnLink, CopyButton, Meter, Skeleton } from "@/components/copilot/ui";
import { PageSetupTimeline } from "@/components/home/PageSetupTimeline";
import MainLayout from "@/components/layouts/MainLayout";
import { DomainNudge } from "@/components/links/DomainNudge";
import { QuickShorten } from "@/components/links/QuickShorten";
import { LINKS_ROUTE, PLANS_ROUTE, BILLING_ROUTE } from "@/routes";
import { readDaily, writeDaily } from "@/utils/dailyMemory";
import { getCachedUser } from "@/utils/userCache";
import { ArrowDownRight, ArrowRight, ArrowUpRight, Check, Minus } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useCookies } from "react-cookie";
import { Link } from "react-router-dom";

export default function DashboardPage() {
  const [cookies] = useCookies(["token", "email"]);
  const token = cookies.token as string;
  const [brief, setBrief] = useState<TodayBrief | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    if (!token) return;
    fetchToday(token)
      .then((value) => {
        setBrief(value);
        setFailed(false);
      })
      .catch(() => setFailed(true));
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  const cached = getCachedUser();
  const name = cached?.handle ? `@${cached.handle}` : (cookies.email as string | undefined)?.split("@")[0] ?? "there";
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const dateLabel = new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });

  return (
    <MainLayout>
      <div className="tly-ui min-h-full bg-canvas font-sans text-ink dark:bg-zinc-950 dark:text-zinc-100">
        <div className="mx-auto w-full max-w-[1280px] px-4 pb-14 pt-2 sm:px-7">
          {/* 1 — the day in one sentence */}
          <header className="mb-5">
            <div className="font-mono text-[12px] text-ink-3 dark:text-zinc-400">Statistics · {dateLabel}</div>
            <h1 className="mt-1 font-display text-[32px] font-bold leading-[1.05] tracking-[-0.03em] sm:text-[38px]">
              {greeting}, <span className="text-violetBrand">{name}</span>
            </h1>
            <p className="mt-2 max-w-3xl text-[15.5px] leading-relaxed text-ink-2 dark:text-zinc-300">
              {brief ? brief.summary : failed ? "Couldn't load today's summary — the shortener still works." : <Skeleton className="h-5 w-2/3" />}
            </p>
          </header>

          {/* 2 — the page, and the steps to its first supporter */}
          <PageSetupTimeline setup={brief?.setup ?? null} failed={failed} token={token} />

          {/* 3 — shorten here, stay here */}
          <div className="mt-6">
            <QuickShorten token={token} onCreated={load} footer={<DomainNudge token={token} />} />
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
            {/* 4 — the plan for today */}
            <TodayPlan tasks={brief?.plan ?? null} />

            <div className="space-y-6">
              {/* 5 — four numbers that matter */}
              <AtAGlance brief={brief} />
              {/* 6 — where the plan stands */}
              <UsageCard usage={brief?.usage ?? null} />
            </div>
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
            {/* 7 — what's working */}
            <BestLinks links={brief?.best_links ?? null} />
            {/* 8 — a campaign, to grow your supporters */}
            <CampaignPulseCard
              token={token}
              span=""
              pageUrl={brief?.setup?.page.url ?? null}
              payments={brief?.setup?.payments ?? false}
            />
          </div>
        </div>
      </div>
    </MainLayout>
  );
}

// ── 2. Quick shorten: components/links/QuickShorten (shared with Links) ──────

// ── 3. The plan for today ────────────────────────────────────────────────────

const DONE_KEY = "thinly:home:done-today";

function TodayPlan({ tasks }: { tasks: TodayTask[] | null }) {
  const [done, setDone] = useState<string[]>(() => readDaily<string[]>(DONE_KEY, []));

  const toggle = (key: string) => {
    const next = done.includes(key) ? done.filter((k) => k !== key) : [...done, key];
    setDone(next);
    writeDaily(DONE_KEY, next);
  };

  const left = (tasks ?? []).filter((task) => !done.includes(task.key)).length;
  const checklist = (tasks ?? [])
    .map((task) => `${done.includes(task.key) ? "[x]" : "[ ]"} ${task.title} — ${task.why}`)
    .join("\n");

  return (
    <section aria-labelledby="plan-heading" className="rounded-bento bg-canvas-2 shadow-bento-sm dark:bg-zinc-900">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-dashline px-5 py-4 dark:border-zinc-800 sm:px-6">
        <div>
          <h2 id="plan-heading" className="font-display text-[20px] font-bold tracking-[-0.02em]">
            Your plan for today
          </h2>
          <p className="mt-0.5 text-[13px] text-ink-3 dark:text-zinc-400">
            {tasks === null
              ? "Working out what matters today…"
              : tasks.length === 0
                ? "Nothing needs you today."
                : left === 0
                  ? "All done for today."
                  : `${left} of ${tasks.length} left · most important first`}
          </p>
        </div>
        {tasks && tasks.length > 0 && <CopyButton text={checklist} label="Copy as a checklist" />}
      </div>

      {tasks === null ? (
        <div className="space-y-3 p-6">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      ) : tasks.length === 0 ? (
        <p className="px-6 py-8 text-[14px] text-ink-3 dark:text-zinc-400">
          A quiet day. Share your best link again, or plan a campaign for the week ahead.
        </p>
      ) : (
        <ol className="px-5 py-1 sm:px-6">
          {tasks.map((task, index) => (
            <PlanRow
              key={task.key}
              task={task}
              number={index + 1}
              done={done.includes(task.key)}
              isNext={!done.includes(task.key) && tasks.findIndex((t) => !done.includes(t.key)) === index}
              isLast={index === tasks.length - 1}
              onToggle={() => toggle(task.key)}
            />
          ))}
        </ol>
      )}
    </section>
  );
}

const KIND_LABEL: Record<TodayTask["kind"], string> = {
  money: "Money",
  campaign: "Campaign",
  people: "People",
  links: "Links",
  plan: "Plan",
  setup: "Set-up",
};

function PlanRow({
  task,
  number,
  done,
  isNext,
  isLast,
  onToggle,
}: {
  task: TodayTask;
  number: number;
  done: boolean;
  isNext: boolean;
  isLast: boolean;
  onToggle: () => void;
}) {
  return (
    <li className="grid grid-cols-[1.75rem_minmax(0,1fr)] gap-x-3 sm:gap-x-4">
      <div className="relative flex justify-center" aria-hidden="true">
        {!isLast && <span className="absolute bottom-0 top-9 w-px bg-ink/15 dark:bg-white/15" />}
        <span
          className={cx(
            "relative mt-4 flex size-6 items-center justify-center rounded-full text-[11px] font-bold",
            done && "bg-mint-d text-white",
            !done && isNext && "bg-violetBrand text-white ring-4 ring-violetBrand/15",
            !done && !isNext && "border-2 border-ink/20 bg-canvas-2 text-ink-3 dark:border-white/25 dark:bg-zinc-900 dark:text-zinc-400",
          )}
        >
          {done ? <Check className="size-3.5" strokeWidth={3} /> : number}
        </span>
      </div>

      <div className={cx("min-w-0 py-3.5", !isLast && "border-b border-dashline dark:border-zinc-800")}>
        {/* On a phone the button goes under the text, so the text keeps the full width. */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className={cx("text-[15px] font-semibold", done && "text-ink-3 line-through decoration-ink/30 dark:text-zinc-500")}>
                {task.title}
              </span>
              <span className="rounded-full bg-ink/[0.06] px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-ink-3 dark:bg-white/10 dark:text-zinc-400">
                {KIND_LABEL[task.kind]}
              </span>
            </div>
            {!done && <p className="mt-0.5 text-[13.5px] leading-relaxed text-ink-3 dark:text-zinc-400">{task.why}</p>}
          </div>
          {!done && (
            <div className="flex shrink-0 items-center gap-2">
              {task.copy ? (
                <CopyButton text={task.copy} label={task.cta} variant={isNext ? "brand" : "soft"} />
              ) : (
                task.url && (
                  <BtnLink to={task.url} size="sm" variant={isNext ? "brand" : "soft"}>
                    {task.cta}
                  </BtnLink>
                )
              )}
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={onToggle}
          className="mt-1.5 text-[12px] font-medium text-ink-4 underline-offset-2 hover:text-ink hover:underline dark:text-zinc-500 dark:hover:text-zinc-200"
        >
          {done ? "Not done yet" : "Mark done for today"}
        </button>
      </div>
    </li>
  );
}

// ── 4. At a glance ───────────────────────────────────────────────────────────

function AtAGlance({ brief }: { brief: TodayBrief | null }) {
  if (!brief) {
    return <Skeleton className="h-[300px] w-full rounded-bento" />;
  }
  const max = Math.max(1, ...brief.daily_clicks.map((day) => day.clicks));
  return (
    <section aria-labelledby="glance-heading" className="rounded-bento bg-canvas-2 p-5 shadow-bento-sm dark:bg-zinc-900">
      <h2 id="glance-heading" className="font-display text-[18px] font-bold tracking-[-0.02em]">
        At a glance
      </h2>
      <div className="mt-3 grid grid-cols-2 gap-2.5">
        {brief.numbers.map((item) => (
          <NumberTile key={item.key} item={item} />
        ))}
      </div>
      <div className="mt-4">
        <div className="flex items-baseline justify-between text-[12.5px] text-ink-3 dark:text-zinc-400">
          <span>Clicks per day, last 7 days</span>
          <span>people only</span>
        </div>
        <div className="mt-2 flex h-16 items-end gap-1.5" role="img" aria-label={brief.daily_clicks.map((d) => `${d.date}: ${d.clicks}`).join(", ")}>
          {brief.daily_clicks.map((day, index) => (
            <div key={day.date} className="flex h-full flex-1 flex-col justify-end">
              <div
                className={cx(
                  "w-full rounded-t-md",
                  index === brief.daily_clicks.length - 1 ? "bg-violetBrand" : "bg-violetBrand/35 dark:bg-violetBrand/45",
                )}
                style={{ height: `${Math.max(day.clicks > 0 ? 6 : 2, (day.clicks / max) * 100)}%` }}
                title={`${day.clicks} clicks`}
              />
            </div>
          ))}
        </div>
        <div className="mt-1 flex gap-1.5 text-center font-mono text-[10px] text-ink-4 dark:text-zinc-500">
          {brief.daily_clicks.map((day, index) => (
            <span key={day.date} className="flex-1">
              {index === brief.daily_clicks.length - 1
                ? "today"
                : new Date(`${day.date}T12:00:00`).toLocaleDateString("en-US", { weekday: "short" })}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}

function NumberTile({ item }: { item: TodayNumber }) {
  const Arrow = item.change?.direction === "up" ? ArrowUpRight : item.change?.direction === "down" ? ArrowDownRight : Minus;
  return (
    <Link
      to={item.path}
      className="group rounded-2xl bg-canvas p-3.5 transition hover:bg-ink/[0.04] dark:bg-zinc-950 dark:hover:bg-white/[0.04]"
    >
      <div className="text-[12px] text-ink-3 dark:text-zinc-400">{item.label}</div>
      <div className="mt-0.5 truncate font-display text-[24px] font-bold leading-tight tracking-[-0.02em]">{item.value}</div>
      {item.change ? (
        <div
          className={cx(
            "mt-0.5 inline-flex items-center gap-0.5 text-[11.5px] font-medium",
            item.change.direction === "up" && "text-mint-d dark:text-mint",
            item.change.direction === "down" && "text-coral-d dark:text-coral",
            item.change.direction === "flat" && "text-ink-3",
          )}
        >
          <Arrow className="size-3.5" aria-hidden="true" /> {item.change.text}
        </div>
      ) : (
        <div className="mt-0.5 truncate text-[11.5px] text-ink-4 dark:text-zinc-500">{item.hint}</div>
      )}
    </Link>
  );
}

// ── 6. What's working ────────────────────────────────────────────────────────

function BestLinks({ links }: { links: BestLink[] | null }) {
  return (
    <section aria-labelledby="best-heading" className="rounded-bento bg-canvas-2 shadow-bento-sm dark:bg-zinc-900">
      <div className="flex items-end justify-between gap-3 px-5 pt-5 sm:px-6">
        <div>
          <h2 id="best-heading" className="font-display text-[18px] font-bold tracking-[-0.02em]">
            Your best links this week
          </h2>
          <p className="mt-0.5 text-[13px] text-ink-3 dark:text-zinc-400">Copy one and share it again where it worked.</p>
        </div>
        <Link to={LINKS_ROUTE} className="inline-flex items-center gap-1 text-[13px] font-medium text-ink-2 hover:text-ink dark:text-zinc-300">
          All links <ArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
      </div>
      {links === null ? (
        <div className="space-y-2 p-6">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : links.length === 0 ? (
        <p className="px-6 pb-6 pt-3 text-[14px] text-ink-3 dark:text-zinc-400">
          No clicks this week yet. Shorten a link above, share it, and it shows up here.
        </p>
      ) : (
        <ul className="mt-2 divide-y divide-dashline px-5 pb-3 dark:divide-zinc-800 sm:px-6">
          {links.map((link) => {
            const change = link.clicks_7d - link.clicks_prior_7d;
            return (
              <li key={link.lookup_code} className="flex items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[14.5px] font-semibold">{link.title}</div>
                  <div className="truncate font-mono text-[12px] text-ink-3 dark:text-zinc-400">{link.short_url.replace(/^https?:\/\//, "")}</div>
                </div>
                <div className="text-right">
                  <div className="text-[14px] font-semibold tabular-nums">{link.clicks_7d.toLocaleString("en-US")}</div>
                  <div
                    className={cx(
                      "text-[11.5px] tabular-nums",
                      change > 0 ? "text-mint-d dark:text-mint" : change < 0 ? "text-coral-d dark:text-coral" : "text-ink-4",
                    )}
                  >
                    {link.clicks_prior_7d === 0 ? "new this week" : `${change >= 0 ? "+" : "−"}${Math.abs(change)} vs last week`}
                  </div>
                </div>
                <CopyButton text={link.short_url} label={`Copy ${link.title}`} iconOnly />
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

// ── 7. Where the plan stands ─────────────────────────────────────────────────

function UsageCard({ usage }: { usage: TodayBrief["usage"] | null }) {
  if (!usage) return <Skeleton className="h-[160px] w-full rounded-bento" />;
  const share = usage.links_limit > 0 ? usage.links_used / usage.links_limit : 0;
  return (
    <section aria-labelledby="usage-heading" className="rounded-bento bg-canvas-2 p-5 shadow-bento-sm dark:bg-zinc-900">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="usage-heading" className="font-display text-[18px] font-bold tracking-[-0.02em]">
          {usage.plan_label} plan
        </h2>
        <Link to={BILLING_ROUTE} className="text-[13px] font-medium text-ink-3 hover:text-ink dark:text-zinc-400">
          Plan & billing
        </Link>
      </div>
      {usage.links_limit > 0 && (
        <>
          <p className="mt-2 text-[13.5px] text-ink-2 dark:text-zinc-300">
            {usage.links_used.toLocaleString("en-US")} of {usage.links_limit.toLocaleString("en-US")} links made in the last 30 days
          </p>
          <Meter value={share} tone={usage.near_limit ? "coral" : "brand"} className="mt-2" label="Links made this month" />
        </>
      )}
      {usage.near_limit ? (
        <BtnLink to={PLANS_ROUTE} variant="brand" size="sm" className="mt-4">
          See bigger plans
        </BtnLink>
      ) : (
        <p className="mt-3 text-[12.5px] text-ink-4 dark:text-zinc-500">Everything you've made keeps working on any plan.</p>
      )}
    </section>
  );
}
