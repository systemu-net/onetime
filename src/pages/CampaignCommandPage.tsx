// The command centre for one guided campaign.
//
// Read top to bottom it answers, in order: how is the money pacing, how many
// real people came, what did each one cost, what should I do next, and which
// channel is earning its place. Everything actionable opens in place — a
// launch kit, a spend entry — and comes back with a fresh report.
//
// It wears the retro brand of the Campaigns list (components/copilot/retro.css):
// the budget is the night-sky hero with its spend on the sunset, each result
// is a white card with its own coloured top edge, and the plan is a timeline.

import {
  ApiError,
  deleteCampaign,
  fetchReport,
  pauseCampaign,
  requestDebrief,
  resumeCampaign,
} from "@/apis/copilot";
import { PHASE_LABEL, phaseFrom } from "@/components/copilot/campaignPhase";
import { cx } from "@/components/copilot/classes";
import { ChannelKit } from "@/components/copilot/command/ChannelKit";
import { SpendModal } from "@/components/copilot/command/SpendModal";
import { TimelineChart } from "@/components/copilot/command/TimelineChart";
import { TrackingPanel } from "@/components/copilot/command/TrackingPanel";
import { StatusChip, VerdictChip } from "@/components/copilot/command/Verdict";
import { Fleet } from "@/components/copilot/PlanView";
import {
  Btn,
  BtnLink,
  Drawer,
  ErrorNote,
  Eyebrow,
  Meter,
  Pill,
  SectionTitle,
  Skeleton,
  Surface,
} from "@/components/copilot/ui";
import "@/components/copilot/retro.css";
import MainLayout from "@/components/layouts/MainLayout";
import { useNotification } from "@/Notifications";
import { CAMPAIGN_NEW_ROUTE, CAMPAIGNS_HUB_ROUTE, EARNINGS_ROUTE, LINK_GROUPS_ROUTE, LINKS_ROUTE } from "@/routes";
import { SUPPORTERS_GOAL, type CampaignReport, type Debrief, type Insight, type ReportChannel } from "@/types/copilot";
import { count, money, moneyRange, percent, plural, shortDate } from "@/utils/money";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  CircleAlert,
  Info,
  PartyPopper,
  Pause,
  Play,
  Sparkles,
  Trash2,
  Wallet,
  Zap,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useCookies } from "react-cookie";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";

const REFRESH_MS = 30_000;

export default function CampaignCommandPage() {
  const { id } = useParams<{ id: string }>();
  const campaignId = Number(id);
  const [cookies] = useCookies(["token"]);
  const token = cookies.token as string;
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { addNotification } = useNotification();

  const [report, setReport] = useState<CampaignReport | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [kitFor, setKitFor] = useState<number | null>(null);
  const [spendOpen, setSpendOpen] = useState(false);
  const [spendFor, setSpendFor] = useState<number | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [debrief, setDebrief] = useState<Debrief | null>(null);
  const [debriefOpen, setDebriefOpen] = useState(false);
  const [debriefError, setDebriefError] = useState<ApiError | null>(null);

  const justLaunched = params.get("launched") === "1";
  const overlayOpen = useRef(false);
  overlayOpen.current = kitFor !== null || spendOpen || debriefOpen;

  const load = useCallback(
    async (signal?: AbortSignal) => {
      if (!token || !Number.isFinite(campaignId)) return;
      try {
        setReport(await fetchReport(token, campaignId, signal));
        setError(null);
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        if (err instanceof ApiError) setError(err);
      }
    },
    [token, campaignId],
  );

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  // Keep the numbers live while the page is in view and nothing is being edited.
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible" && !overlayOpen.current) load();
    }, REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [load]);

  const openKit = (channelId: number | null) => channelId !== null && setKitFor(channelId);
  const openSpend = (channelId: number | null) => {
    setSpendFor(channelId);
    setSpendOpen(true);
  };
  const scrollToTracking = () => document.getElementById("tracking")?.scrollIntoView({ behavior: "smooth", block: "start" });

  const act = (insight: Insight) => {
    switch (insight.action) {
      case "open_kit":
      case "edit_budget":
        return openKit(insight.channel_id);
      case "log_spend":
        return openSpend(insight.channel_id);
      case "install_tracking":
      case "add_pixels":
        return scrollToTracking();
      case "setup_support":
        return navigate(EARNINGS_ROUTE);
      default:
        return openKit(insight.channel_id);
    }
  };

  const togglePause = async () => {
    if (!report) return;
    const paused = report.campaign.state === "paused";
    if (!paused && !window.confirm("Pausing stops every link in this campaign from redirecting. Pause your ads first, or people who click them will reach a dead link. Pause the campaign?")) return;
    setBusy("pause");
    try {
      await (paused ? resumeCampaign(token, campaignId) : pauseCampaign(token, campaignId));
      await load();
      addNotification(paused ? "Campaign resumed." : "Campaign paused.", "info");
    } catch (err) {
      if (err instanceof ApiError) addNotification(err.message, "error");
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    if (!report) return;
    if (!window.confirm(`Delete "${report.campaign.name}"? Its links keep working, but the plan, channels and spend log are removed.`)) return;
    setBusy("delete");
    try {
      await deleteCampaign(token, campaignId);
      addNotification("Campaign deleted.", "info");
      navigate(CAMPAIGNS_HUB_ROUTE);
    } catch (err) {
      if (err instanceof ApiError) addNotification(err.message, "error");
      setBusy(null);
    }
  };

  const askDebrief = async () => {
    setDebriefOpen(true);
    setDebrief(null);
    setDebriefError(null);
    try {
      const response = await requestDebrief(token, campaignId);
      setDebrief(response.debrief);
    } catch (err) {
      if (err instanceof ApiError) setDebriefError(err);
    }
  };

  if (error && !report) {
    return (
      <MainLayout>
        <div className="mx-auto max-w-xl px-4 py-16 text-center">
          <h1 className="font-display text-[26px] font-bold tracking-[-0.02em] text-ink dark:text-zinc-100">
            {error.status === 404 ? "We can't find that campaign" : "Something went wrong"}
          </h1>
          <p className="mt-2 text-[14px] text-ink-3 dark:text-zinc-400">{error.message}</p>
          <BtnLink to={CAMPAIGNS_HUB_ROUTE} className="mt-6">
            Back to campaigns
          </BtnLink>
        </div>
      </MainLayout>
    );
  }

  if (!report) {
    return (
      <MainLayout>
        <div className="mx-auto w-full max-w-[1480px] space-y-3.5 px-4 py-6 sm:px-7">
          <Skeleton className="h-10 w-80" />
          <div className="grid grid-cols-12 gap-3.5">
            <Skeleton className="col-span-12 h-44 rounded-bento lg:col-span-5" />
            <Skeleton className="col-span-6 h-44 rounded-bento lg:col-span-3" />
            <Skeleton className="col-span-6 h-44 rounded-bento lg:col-span-2" />
            <Skeleton className="col-span-12 h-44 rounded-bento lg:col-span-2" />
          </div>
          <Skeleton className="h-64 rounded-bento" />
        </div>
      </MainLayout>
    );
  }

  const { campaign, totals, pacing, goal_progress: goal, channels } = report;
  const currency = campaign.currency;
  // A Supporters campaign counts supports and memberships, and says so.
  const resultLabel = campaign.goal === SUPPORTERS_GOAL ? "Supporters" : "Conversions";
  const kitChannel = channels.find((c) => c.id === kitFor) ?? null;
  const firstPlanned = channels.find((c) => c.id !== null && c.status === "planned");
  const phase = phaseFrom({
    state: campaign.state,
    ended: pacing.status === "finished",
    liveChannels: channels.filter((c) => c.id !== null && c.status === "live").length,
    spendCents: totals.spend_cents,
  });

  if (!campaign.guided) {
    return (
      <MainLayout>
        <div className="mx-auto max-w-xl px-4 py-16 text-center text-ink dark:text-zinc-100">
          <h1 className="font-display text-[26px] font-bold tracking-[-0.02em]">{campaign.name}</h1>
          <p className="mt-2 text-[14px] leading-relaxed text-ink-3 dark:text-zinc-400">
            This is a link group — it has no goal or budget, so there is nothing to pace or judge. Manage its links on
            the Links page, or start a guided campaign to get a plan and a scoreboard.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <BtnLink to={LINK_GROUPS_ROUTE} variant="soft">
              Open link groups
            </BtnLink>
            <BtnLink to={CAMPAIGN_NEW_ROUTE} variant="brand">
              Launch a guided campaign
            </BtnLink>
          </div>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="cx tly-ui min-h-full bg-canvas font-sans text-ink dark:bg-zinc-950 dark:text-zinc-100">
        <div className="mx-auto w-full max-w-[1480px] px-4 pb-12 pt-2 sm:px-7">
          <Link
            to={CAMPAIGNS_HUB_ROUTE}
            className="mb-4 inline-flex items-center gap-1.5 text-[13px] text-ink-3 hover:text-ink dark:text-zinc-400 dark:hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Campaigns
          </Link>

          {/* ── Header ──────────────────────────────────────────────────── */}
          <header className="mb-5 flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <h1 className="font-display text-[30px] font-extrabold leading-[1.08] tracking-[-0.03em] sm:text-[36px]">
                {campaign.name}
              </h1>
              <div className="cx-campaign-tags cx-page-tags mt-3">
                <span className={`cx-phase cx-phase--${phase}`}>{PHASE_LABEL[phase]}</span>
                {campaign.goal_label && <span className="cx-tag">{campaign.goal_label}</span>}
                {campaign.audience_label && <span className="cx-tag">{campaign.audience_label}</span>}
                <span className="cx-tag">
                  {shortDate(campaign.starts_on)} – {shortDate(campaign.ends_on)}
                </span>
                {/* "Ended" already shows as the phase; a paused campaign past its end still says so here. */}
                {phase !== "ended" && (
                  <span className={cx("cx-tag", campaign.days_left <= 2 && pacing.status !== "finished" && "cx-tag--warn")}>
                    {pacing.status === "finished" ? "Ended" : `${plural(campaign.days_left, "day")} left`}
                  </span>
                )}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Btn variant="soft" onClick={askDebrief}>
                <Sparkles className="h-4 w-4 text-violetBrand" aria-hidden="true" /> AI debrief
              </Btn>
              <Btn variant="soft" onClick={() => openSpend(null)}>
                <Wallet className="h-4 w-4" aria-hidden="true" /> Log spend
              </Btn>
              <Btn variant="ghost" onClick={togglePause} loading={busy === "pause"}>
                {campaign.state === "paused" ? (
                  <>
                    <Play className="h-4 w-4" aria-hidden="true" /> Resume
                  </>
                ) : (
                  <>
                    <Pause className="h-4 w-4" aria-hidden="true" /> Pause
                  </>
                )}
              </Btn>
              <Btn variant="ghost" onClick={remove} loading={busy === "delete"} aria-label="Delete campaign">
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </Btn>
            </div>
          </header>

          {justLaunched && (
            <Surface className="cx-card cx-card--good mb-3.5 flex flex-wrap items-center justify-between gap-4 px-6 py-5">
              <div className="flex items-start gap-3">
                <PartyPopper className="mt-0.5 h-6 w-6 shrink-0 text-mint-d dark:text-mint" aria-hidden="true" />
                <div>
                  <h2 className="font-display text-[19px] font-bold tracking-[-0.02em]">Your campaign is built.</h2>
                  <p className="mt-0.5 text-[13.5px] leading-relaxed text-ink-2 dark:text-zinc-300">
                    {plural(channels.reduce((n, c) => n + c.links.length, 0), "tracked link")} are live and counting.
                    Nothing has been spent — the next step is publishing your first channel with its launch kit.
                  </p>
                </div>
              </div>
              <div className="flex max-w-full flex-wrap items-center gap-2">
                {firstPlanned && (
                  <Btn
                    className="cx-cta max-w-full !whitespace-normal text-left"
                    onClick={() => {
                      openKit(firstPlanned.id);
                      setParams({}, { replace: true });
                    }}
                  >
                    Open the {firstPlanned.name} kit <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Btn>
                )}
                <Btn variant="ghost" onClick={() => setParams({}, { replace: true })}>
                  Dismiss
                </Btn>
              </div>
            </Surface>
          )}

          {/* ── Scoreboard ──────────────────────────────────────────────── */}
          <div className="grid grid-cols-12 gap-3.5">
            <Surface tone="ink" className="cx-hero col-span-12 px-6 pb-6 pt-5 2xl:col-span-5">
              <div className="cx-hero-glow" aria-hidden="true" />
              <div className="relative">
                <div className="flex items-center justify-between gap-3">
                  <p className="cx-eyebrow">Budget</p>
                  <PacingPill status={pacing.status} />
                </div>
                <div className="mt-2.5 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                  <span className="font-display text-[44px] font-extrabold leading-none tracking-[-0.04em]">
                    {money(totals.spend_cents, currency)}
                  </span>
                  <span className="text-[15px] text-white/65">of {money(totals.budget_cents, currency)}</span>
                </div>
                <div className="mt-4 text-white">
                  <Meter
                    value={pacing.spend_pct}
                    marker={pacing.status === "not_started" || pacing.status === "finished" ? undefined : pacing.time_pct}
                    tone="brand"
                    track="bg-white/15"
                    label="Budget spent"
                  />
                </div>
                <div className="mt-1.5 flex justify-between gap-3 font-mono text-[10.5px] text-white/60">
                  <span>{percent(pacing.spend_pct)} spent</span>
                  <span>{percent(pacing.time_pct)} of the time gone</span>
                </div>
                <p className="mt-3 text-[13px] leading-relaxed text-white/75">{pacing.message}</p>
                <dl className="cx-hero-stats mt-4 grid grid-cols-3 gap-2">
                  <Mini label="Remaining" value={money(totals.remaining_cents, currency)} />
                  <Mini label="In reserve" value={money(totals.reserve_cents, currency)} />
                  <Mini label="Per day" value={money(pacing.daily_budget_cents, currency)} />
                </dl>
                {(totals.spend_source === "estimated" || totals.spend_source === "mixed") && (
                  <button
                    type="button"
                    onClick={() => openSpend(null)}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-sun px-3 py-1 text-[12px] font-medium text-ink transition hover:bg-[#f1c925]"
                  >
                    Includes estimates — enter your real spend
                  </button>
                )}
              </div>
            </Surface>

            <Surface className="cx-card cx-card--good col-span-12 flex flex-col px-5 py-5 sm:col-span-4 2xl:col-span-3">
              <Eyebrow>Qualified visitors</Eyebrow>
              <div className="mt-2 font-display text-[44px] font-extrabold leading-none tracking-[-0.04em]">
                {count(totals.visitors)}
              </div>
              {goal.target > 0 ? (
                <>
                  <Meter className="mt-4" value={goal.pct ?? 0} tone="mint" label="Visitors against target" />
                  <p className="mt-1.5 text-[12.5px] text-ink-3 dark:text-zinc-400">
                    {percent(goal.pct ?? 0)} of your target of {count(goal.target)}
                  </p>
                </>
              ) : (
                <p className="mt-3 text-[12.5px] text-ink-3 dark:text-zinc-400">Real people through your tracked links.</p>
              )}
              <div className="mt-auto flex flex-wrap gap-x-3 gap-y-1 pt-3 font-mono text-[11px] text-ink-3 dark:text-zinc-400">
                <span>{count(totals.visitors_24h)} in 24h</span>
                <span>{count(totals.bots)} bots filtered</span>
              </div>
            </Surface>

            <Surface className="cx-card cx-card--sun col-span-6 flex flex-col px-5 py-5 sm:col-span-4 2xl:col-span-2">
              <Eyebrow>Cost per visitor</Eyebrow>
              <div className="mt-2 font-display text-[36px] font-extrabold leading-none tracking-[-0.04em]">
                {money(totals.cost_per_visitor_cents, currency)}
              </div>
              <p className="mt-3 text-[12.5px] leading-relaxed text-ink-3 dark:text-zinc-400">
                Planned at{" "}
                {moneyRange(report.plan.forecast.cost_per_click_low_cents, report.plan.forecast.cost_per_click_high_cents, currency)}
              </p>
              <div className="mt-auto pt-3">
                {totals.spend_source === "logged" && <Pill tone="good">From your figures</Pill>}
                {(totals.spend_source === "estimated" || totals.spend_source === "mixed") && <Pill tone="warn">Estimated</Pill>}
                {totals.spend_source === "none" && <Pill>No spend yet</Pill>}
              </div>
            </Surface>

            <Surface className="cx-card cx-card--violet col-span-6 flex flex-col px-5 py-5 sm:col-span-4 2xl:col-span-2">
              <Eyebrow>{campaign.conversion_label ?? "Conversions"}</Eyebrow>
              {totals.conversions > 0 ? (
                <>
                  <div className="mt-2 font-display text-[36px] font-extrabold leading-none tracking-[-0.04em]">
                    {count(totals.conversions)}
                  </div>
                  <p className="mt-3 text-[12.5px] leading-relaxed text-ink-3 dark:text-zinc-400">
                    {money(totals.cost_per_conversion_cents, currency)} each · {percent(totals.conversion_rate, 1)} of visitors
                  </p>
                  {totals.return_on_spend !== null && (
                    <p className="mt-auto pt-3 font-mono text-[11px] text-ink-3 dark:text-zinc-400">
                      {money(totals.conversion_value_cents, currency)} back · {totals.return_on_spend}× spend
                    </p>
                  )}
                </>
              ) : report.tracking.automatic ? (
                <>
                  <div className="mt-2 font-display text-[36px] font-extrabold leading-none tracking-[-0.04em] text-ink/40 dark:text-white/40">0</div>
                  <p className="mt-3 text-[12.5px] leading-relaxed text-ink-3 dark:text-zinc-400">
                    Everyone who supports you or joins through these links is counted here. Nothing to set up.
                  </p>
                </>
              ) : (
                <>
                  <div className="mt-2 font-display text-[36px] font-extrabold leading-none tracking-[-0.04em] text-ink/40 dark:text-white/40">—</div>
                  <p className="mt-3 text-[12.5px] leading-relaxed text-ink-3 dark:text-zinc-400">
                    {campaign.conversion_label
                      ? `Not tracking ${campaign.conversion_label} yet.`
                      : "Track what visits turn into."}
                  </p>
                  <button
                    type="button"
                    onClick={scrollToTracking}
                    className="mt-auto self-start pt-3 text-[12.5px] font-semibold text-violetBrand underline underline-offset-2 dark:text-violetBrand-2"
                  >
                    Set it up in 2 minutes
                  </button>
                </>
              )}
            </Surface>
          </div>

          {/* ── What to do next + activity ───────────────────────────────── */}
          <div className="mt-3.5 grid grid-cols-12 gap-3.5">
            <Surface className="cx-card col-span-12 px-6 py-5 2xl:col-span-7">
              <SectionTitle title="What to do next" hint="Ordered by what moves the result most." />
              {report.insights.length === 0 ? (
                <p className="rounded-xl bg-[var(--cx-soft)] px-4 py-6 text-center text-[13.5px] text-ink-3 dark:text-zinc-400">
                  Nothing needs you right now. We'll flag it here the moment something does.
                </p>
              ) : (
                <ul className="space-y-2">
                  {report.insights.map((insight, index) => (
                    <InsightRow key={insight.key} insight={insight} lead={index === 0} onAct={() => act(insight)} />
                  ))}
                </ul>
              )}
            </Surface>

            <Surface className="cx-card col-span-12 px-6 py-5 2xl:col-span-5">
              <SectionTitle title="Day by day" hint={`${plural(totals.unique_visitors, "unique visitor")} so far.`} />
              <TimelineChart
                points={report.timeline}
                today={new Date().toISOString().slice(0, 10)}
                noun={resultLabel.toLowerCase()}
              />
            </Surface>
          </div>

          {/* ── Channels ─────────────────────────────────────────────────── */}
          <div className="mt-8">
            <SectionTitle
              title="Where the money went"
              hint="One line per channel: what you gave it, what it brought back, and whether it is earning its place."
            />
            <ul className="space-y-2.5">
              {channels.map((channel) => (
                <ChannelRow
                  key={channel.id ?? channel.key}
                  channel={channel}
                  currency={currency}
                  resultLabel={resultLabel}
                  onOpen={() => openKit(channel.id)}
                  onLogSpend={() => openSpend(channel.id)}
                />
              ))}
            </ul>
          </div>

          {/* ── Tracking ─────────────────────────────────────────────────── */}
          <div className="mt-8">
            <SectionTitle title="Measure what the visit turned into" />
            <TrackingPanel report={report} token={token} onChanged={() => load()} />
          </div>

          {/* ── Audience + plan ──────────────────────────────────────────── */}
          <div className="mt-8 grid grid-cols-12 gap-3.5">
            <Surface className="cx-card col-span-12 px-6 py-5 xl:col-span-7">
              <SectionTitle title="Who came" hint="Real visitors only." />
              {totals.visitors === 0 ? (
                <p className="py-6 text-center text-[13.5px] text-ink-3 dark:text-zinc-400">
                  This fills in with your first visitors.
                </p>
              ) : (
                <div className="grid gap-5 sm:grid-cols-3">
                  <Breakdown title="Countries" rows={report.breakdowns.countries} total={totals.visitors} />
                  <Breakdown title="Devices" rows={report.breakdowns.devices} total={totals.visitors} capitalize />
                  <Breakdown title="Came from" rows={report.breakdowns.referrers} total={totals.visitors} />
                </div>
              )}
            </Surface>

            <Surface className="cx-card col-span-12 px-6 py-5 xl:col-span-5">
              <SectionTitle title="The plan" />
              <ol className="cx-timeline space-y-4">
                {report.plan.timeline.map((step) => {
                  const past = step.date < new Date().toISOString().slice(0, 10);
                  return (
                    <li key={step.date + step.title} data-done={past || undefined}>
                      <div className="text-[13.5px] font-semibold">
                        {step.title}{" "}
                        <span className="font-mono text-[11px] font-normal text-ink-3 dark:text-zinc-400">
                          · {shortDate(step.date)}
                          {past && <span className="sr-only"> (done)</span>}
                        </span>
                      </div>
                      <p className="text-[12.5px] leading-relaxed text-ink-3 dark:text-zinc-400">{step.detail}</p>
                    </li>
                  );
                })}
              </ol>
              {report.plan.watch_outs.length > 0 && (
                <div className="mt-4 rounded-xl bg-sun-2 px-4 py-3 dark:bg-sun-d/20">
                  <Eyebrow className="mb-1.5 text-sun-d dark:text-sun">Watch out for</Eyebrow>
                  <ul className="space-y-1 text-[12.5px] leading-relaxed text-ink-2 dark:text-zinc-300">
                    {report.plan.watch_outs.map((risk) => (
                      <li key={risk}>{risk}</li>
                    ))}
                  </ul>
                </div>
              )}
            </Surface>
          </div>

          <Surface className="cx-card cx-card--violet mt-3.5 px-6 py-5">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <Eyebrow>What thin.ly is doing for this campaign</Eyebrow>
              <span className="text-[12.5px] text-ink-3 dark:text-zinc-400">
                {report.plan.services.filter((s) => s.state === "included" || s.state === "active").length} of{" "}
                {report.plan.services.length} services running
              </span>
            </div>
            <Fleet services={report.plan.services} onCard />
          </Surface>

          <ul className="mt-4 space-y-1 px-1 text-[12px] leading-relaxed text-ink-3 dark:text-zinc-500">
            {report.plan.assumptions.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>
      </div>

      <ChannelKit
        open={kitFor !== null}
        onClose={() => setKitFor(null)}
        report={report}
        channel={kitChannel}
        token={token}
        onReport={setReport}
        onLogSpend={(channelId) => openSpend(channelId)}
      />

      <SpendModal
        open={spendOpen}
        onClose={() => setSpendOpen(false)}
        report={report}
        channelId={spendFor}
        token={token}
        onReport={setReport}
      />

      <Drawer
        open={debriefOpen}
        onClose={() => setDebriefOpen(false)}
        title="AI debrief"
        subtitle="An analyst's read of the numbers on this page."
        width="max-w-lg"
      >
        {debriefError ? (
          <ErrorNote message={debriefError.message} upgrade={debriefError.upgrade} />
        ) : !debrief ? (
          <div className="space-y-3">
            <p className="text-[13.5px] text-ink-3 dark:text-zinc-400">Reading your campaign…</p>
            <Skeleton className="h-6 w-11/12" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-10/12" />
            <Skeleton className="h-4 w-9/12" />
          </div>
        ) : (
          <div className="space-y-6">
            <p className="font-display text-[20px] font-semibold leading-snug tracking-[-0.01em]">{debrief.headline}</p>
            <div>
              <Eyebrow className="mb-2">What happened</Eyebrow>
              <ul className="space-y-2 text-[14px] leading-relaxed">
                {debrief.what_happened.map((line) => (
                  <li key={line} className="flex gap-2">
                    <span aria-hidden="true" className="text-ink-4">•</span>
                    {line}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <Eyebrow className="mb-2">Do next</Eyebrow>
              <ol className="space-y-2 text-[14px] leading-relaxed">
                {debrief.do_next.map((line, index) => (
                  <li key={line} className="flex gap-2.5">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-ink font-mono text-[10px] text-canvas-2 dark:bg-zinc-100 dark:text-zinc-900">
                      {index + 1}
                    </span>
                    {line}
                  </li>
                ))}
              </ol>
            </div>
            <p className="text-[12px] text-ink-3 dark:text-zinc-500">
              Written by AI from the figures above. Check anything important against the numbers before acting on it.
            </p>
          </div>
        )}
      </Drawer>
    </MainLayout>
  );
}

// ── Pieces ──────────────────────────────────────────────────────────────────

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="font-mono text-[9.5px] uppercase tracking-wider text-white/65">{label}</dt>
      <dd className="font-display text-[17px] font-bold">{value}</dd>
    </div>
  );
}

function PacingPill({ status }: { status: CampaignReport["pacing"]["status"] }) {
  const map: Record<string, { label: string; className: string }> = {
    not_started: { label: "Not started", className: "bg-white/10 text-white/80" },
    on_track: { label: "On track", className: "bg-mint text-ink" },
    ahead: { label: "Spending fast", className: "bg-sun text-ink" },
    behind: { label: "Spending slow", className: "bg-sun text-ink" },
    finished: { label: "Finished", className: "bg-white/10 text-white/80" },
  };
  const meta = map[status] ?? map.on_track;
  return <span className={cx("rounded-full px-2.5 py-0.5 text-[11.5px] font-medium", meta.className)}>{meta.label}</span>;
}

const INSIGHT_STYLE: Record<Insight["tone"], { wrap: string; icon: typeof Zap; iconClass: string; label: string }> = {
  action: { wrap: "bg-lilac-2 dark:bg-violetBrand/15", icon: Zap, iconClass: "text-violetBrand dark:text-violetBrand-2", label: "Do this" },
  warn: { wrap: "bg-sun-2 dark:bg-sun-d/20", icon: CircleAlert, iconClass: "text-sun-d dark:text-sun", label: "Check this" },
  win: { wrap: "bg-mint-3 dark:bg-mint-d/15", icon: CheckCircle2, iconClass: "text-mint-d dark:text-mint", label: "Working" },
  info: { wrap: "bg-sky-2 dark:bg-sky-d/20", icon: Info, iconClass: "text-sky-d dark:text-sky", label: "Good to know" },
};

const ACTION_LABEL: Record<string, string> = {
  open_kit: "Open launch kit",
  log_spend: "Enter spend",
  edit_budget: "Adjust budget",
  install_tracking: "Set up tracking",
  add_pixels: "Attach a pixel",
  setup_support: "Switch Support on",
};

/** lead: the first thing to do; its button is the page's sunset call to action. */
function InsightRow({ insight, lead = false, onAct }: { insight: Insight; lead?: boolean; onAct: () => void }) {
  const style = INSIGHT_STYLE[insight.tone] ?? INSIGHT_STYLE.info;
  const Icon = style.icon;
  const actionable = insight.action !== null || insight.channel_id !== null;
  return (
    <li className={cx("flex flex-col gap-3 rounded-xl px-4 py-3.5 sm:flex-row sm:items-start sm:justify-between", style.wrap)}>
      <div className="flex min-w-0 flex-1 gap-3">
        <Icon className={cx("mt-0.5 h-5 w-5 shrink-0", style.iconClass)} aria-hidden="true" />
        <div className="min-w-0">
          <div className="text-[14.5px] font-semibold leading-snug text-ink dark:text-zinc-100">
            <span className="sr-only">{style.label}: </span>
            {insight.title}
          </div>
          <p className="mt-0.5 text-[13px] leading-relaxed text-ink-2 dark:text-zinc-300">{insight.body}</p>
        </div>
      </div>
      {actionable && insight.tone !== "win" && (
        <Btn
          size="sm"
          variant={insight.tone === "action" ? "primary" : "soft"}
          className={lead && insight.tone === "action" ? "cx-cta" : undefined}
          onClick={onAct}
        >
          {ACTION_LABEL[insight.action ?? "open_kit"] ?? "Open"}
        </Btn>
      )}
    </li>
  );
}

function ChannelRow({
  channel,
  currency,
  resultLabel,
  onOpen,
  onLogSpend,
}: {
  channel: ReportChannel;
  currency: string;
  /** "Supporters" for a Supporters campaign, "Conversions" otherwise. */
  resultLabel: string;
  onOpen: () => void;
  onLogSpend: () => void;
}) {
  const real = channel.id !== null;
  const paid = channel.kind === "paid";
  const spendShare = channel.budget_cents > 0 ? channel.spend_cents / channel.budget_cents : 0;

  return (
    <li className="cx-card px-5 py-4">
      <div className="grid grid-cols-3 items-center gap-x-5 gap-y-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1.2fr)_repeat(3,minmax(0,0.65fr))_auto]">
        {/* Channel */}
        <div className="col-span-3 min-w-0 md:col-span-2 xl:col-span-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-display text-[17px] font-bold tracking-[-0.015em]">{channel.name}</h3>
            {/* Not launched yet: the verdict below already says so. */}
            {real && channel.status !== "planned" && <StatusChip status={channel.status} />}
          </div>
          <div className="mt-1.5 flex items-start gap-2">
            {real && <VerdictChip verdict={channel.verdict} />}
            <span className="line-clamp-2 text-[12.5px] leading-snug text-ink-3 dark:text-zinc-400">{channel.verdict.reason}</span>
          </div>
        </div>

        {/* Money */}
        <div className="col-span-3 md:col-span-1 md:row-start-2 xl:row-start-auto">
          {paid || channel.budget_cents > 0 ? (
            <>
              <div className="flex items-baseline justify-between gap-2 text-[13px]">
                <span>
                  <span className="font-display text-[17px] font-bold">{money(channel.spend_cents, currency)}</span>
                  <span className="text-ink-3 dark:text-zinc-400"> of {money(channel.budget_cents, currency)}</span>
                </span>
                {channel.spend_source === "estimated" && (
                  <button type="button" onClick={onLogSpend} className="font-mono text-[10.5px] uppercase tracking-wider text-sun-d underline underline-offset-2 dark:text-sun">
                    estimated · confirm
                  </button>
                )}
              </div>
              <Meter
                className="mt-1.5"
                value={spendShare}
                tone={channel.verdict.key === "cut" ? "coral" : channel.verdict.key === "working" ? "mint" : "brand"}
                label={`${channel.name} spend against budget`}
              />
            </>
          ) : (
            <span className="font-mono text-[11.5px] uppercase tracking-wider text-ink-3 dark:text-zinc-400">No media cost</span>
          )}
        </div>

        <Stat label="Visitors" value={count(channel.visitors)} sub={channel.bots > 0 ? `${count(channel.bots)} bots filtered` : undefined} />
        <Stat
          label="Cost each"
          value={money(channel.cost_per_visitor_cents, currency)}
          sub={channel.benchmark.cpc_low_cents ? `plan ${moneyRange(channel.benchmark.cpc_low_cents, channel.benchmark.cpc_high_cents, currency)}` : undefined}
        />
        <Stat
          label={resultLabel}
          value={count(channel.conversions)}
          sub={channel.cost_per_conversion_cents ? `${money(channel.cost_per_conversion_cents, currency)} each` : undefined}
        />

        <div className="col-span-3 flex gap-2 md:col-span-1 md:col-start-3 md:row-start-1 md:justify-end xl:col-start-auto xl:row-start-auto">
          {real ? (
            <Btn variant={channel.status === "planned" ? "primary" : "soft"} size="sm" onClick={onOpen}>
              {channel.status === "planned" ? "Launch kit" : "Open"}
            </Btn>
          ) : (
            <BtnLink to={LINKS_ROUTE} variant="soft" size="sm">
              View links
            </BtnLink>
          )}
        </div>
      </div>
    </li>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div>
      <div className="font-mono text-[9.5px] uppercase tracking-wider text-ink-3 dark:text-zinc-400">{label}</div>
      <div className="font-display text-[19px] font-bold tracking-[-0.02em]">{value}</div>
      {sub && <div className="truncate font-mono text-[10.5px] text-ink-3 dark:text-zinc-400">{sub}</div>}
    </div>
  );
}

function Breakdown({
  title,
  rows,
  total,
  capitalize = false,
}: {
  title: string;
  rows: { name: string; visitors: number }[];
  total: number;
  capitalize?: boolean;
}) {
  return (
    <div>
      <Eyebrow className="mb-2">{title}</Eyebrow>
      {rows.length === 0 ? (
        <p className="text-[12.5px] text-ink-3 dark:text-zinc-400">Not enough data yet.</p>
      ) : (
        <ul className="space-y-2">
          {rows.map((row) => (
            <li key={row.name}>
              <div className="flex items-baseline justify-between gap-2 text-[13px]">
                <span className={cx("truncate", capitalize && "capitalize")}>{row.name.replace(/^www\./i, "")}</span>
                <span className="font-mono text-[11.5px] text-ink-3 dark:text-zinc-400">{count(row.visitors)}</span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-ink/[0.06] dark:bg-white/10">
                <div className="h-full rounded-full bg-violetBrand/70" style={{ width: `${Math.max(4, (row.visitors / Math.max(total, 1)) * 100)}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
