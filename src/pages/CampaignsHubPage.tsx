// Campaigns: what your money is doing, campaign by campaign. A night-sky hero
// adds up every campaign (budget, spent, real visitors, cost per visitor,
// conversions) beside the one way to start the next; then a card per campaign
// with its money against its time, its result and the next thing to do; link
// groups at the end. Styles: components/copilot/retro.css.

import { ApiError, listCampaigns } from "@/apis/copilot";
import { PHASE_LABEL, phaseFrom, type Phase } from "@/components/copilot/campaignPhase";
import { BtnLink, ErrorNote, Meter, Skeleton } from "@/components/copilot/ui";
import MainLayout from "@/components/layouts/MainLayout";
import { CAMPAIGN_NEW_ROUTE, LINK_GROUPS_ROUTE, campaignPath } from "@/routes";
import { SUPPORTERS_GOAL, type CampaignSummary } from "@/types/copilot";
import { count, money, plural, shortDate } from "@/utils/money";
import { ArrowRight, FolderOpen, LineChart, ListChecks, Rocket, Sparkles } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useCookies } from "react-cookie";
import { Link } from "react-router-dom";
import "@/components/copilot/retro.css";

const PHASE_ORDER: Phase[] = ["running", "ready", "paused", "ended"];

function dayOf(iso?: string): Date | null {
  if (!iso) return null;
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return y && m && d ? new Date(y, m - 1, d) : null;
}

function today(): Date {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return now;
}

function daysLeft(endsOn?: string): number | null {
  const end = dayOf(endsOn);
  return end ? Math.round((end.getTime() - today().getTime()) / 86_400_000) : null;
}

/** How much of the campaign's time has gone, 0..1 (null without dates).
 * Days count inclusively, as on the campaign's own page: Nov 26 – Dec 9 is
 * 14 days, and Nov 28 is the third of them. */
function timeGone(startsOn?: string, endsOn?: string): number | null {
  const start = dayOf(startsOn);
  const end = dayOf(endsOn);
  if (!start || !end || end < start) return null;
  const total = Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1;
  const elapsed = Math.round((today().getTime() - start.getTime()) / 86_400_000) + 1;
  return Math.max(0, Math.min(1, elapsed / total));
}

function phaseOf(campaign: CampaignSummary): Phase {
  const left = daysLeft(campaign.ends_on);
  return phaseFrom({
    state: campaign.state,
    ended: left !== null && left < 0,
    liveChannels: campaign.card?.channels_live ?? 0,
    spendCents: campaign.card?.spend_cents ?? 0,
  });
}

/** The next thing that moves this campaign, in a line. */
function nextStep(campaign: CampaignSummary, phase: Phase): { text: string; tone: "go" | "watch" | "done" | "rest" } {
  const card = campaign.card;
  const visitors = card?.visitors ?? 0;
  if (phase === "paused") return { text: "Paused. Resume it when you're ready.", tone: "rest" };
  if (phase === "ended") return { text: "Finished. Read what each dollar bought.", tone: "done" };
  if (phase === "ready") return { text: "Launch your first channel. The kit walks you through it.", tone: "go" };
  if ((card?.spend_cents ?? 0) === 0) return { text: "Log what you've spent to see what each visitor costs.", tone: "watch" };
  if (campaign.kpi_target && visitors >= campaign.kpi_target) {
    return { text: `Goal reached: ${count(visitors)} real visitors. See which channel earned it.`, tone: "done" };
  }
  return { text: "See which channel is earning its place.", tone: "watch" };
}

export default function CampaignsHubPage() {
  const [cookies] = useCookies(["token"]);
  const token = cookies.token as string;
  const [campaigns, setCampaigns] = useState<CampaignSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Phase | "all">("all");

  useEffect(() => {
    if (!token) return;
    listCampaigns(token)
      .then(setCampaigns)
      .catch((err) => {
        setCampaigns([]);
        setError(err instanceof ApiError ? err.message : "Could not load campaigns.");
      });
  }, [token]);

  const guided = useMemo(() => (campaigns ?? []).filter((c) => c.guided), [campaigns]);
  const groups = useMemo(() => (campaigns ?? []).filter((c) => !c.guided), [campaigns]);
  const phases = useMemo(() => new Map(guided.map((c) => [c.id, phaseOf(c)])), [guided]);
  const counts = useMemo(() => {
    const tally: Record<Phase, number> = { running: 0, ready: 0, paused: 0, ended: 0 };
    phases.forEach((phase) => (tally[phase] += 1));
    return tally;
  }, [phases]);
  const shown = filter === "all" ? guided : guided.filter((c) => phases.get(c.id) === filter);

  return (
    <MainLayout>
      <div className="cx tly-ui min-h-full bg-canvas font-sans text-ink dark:bg-zinc-950 dark:text-zinc-100">
        <div className="mx-auto w-full max-w-[1480px] px-4 pb-14 pt-2 sm:px-7">
          {error && (
            <div className="mb-4">
              <ErrorNote message={error} />
            </div>
          )}

          {campaigns === null ? (
            <>
              <Skeleton className="h-56 rounded-[26px]" />
              <div className="cx-campaigns mt-5">
                {[0, 1, 2].map((i) => (
                  <Skeleton key={i} className="h-72 rounded-[22px]" />
                ))}
              </div>
            </>
          ) : guided.length === 0 ? (
            <FirstCampaign />
          ) : (
            <>
              <Overview campaigns={guided} counts={counts} />

              {guided.length >= 4 && (
                <div className="cx-filter" role="group" aria-label="Show campaigns">
                  <button type="button" aria-pressed={filter === "all"} onClick={() => setFilter("all")}>
                    All <span>{guided.length}</span>
                  </button>
                  {PHASE_ORDER.filter((phase) => counts[phase] > 0).map((phase) => (
                    <button key={phase} type="button" aria-pressed={filter === phase} onClick={() => setFilter(phase)}>
                      {PHASE_LABEL[phase]} <span>{counts[phase]}</span>
                    </button>
                  ))}
                </div>
              )}

              <ul className="cx-campaigns">
                {shown.map((campaign) => (
                  <CampaignCard key={campaign.id} campaign={campaign} phase={phases.get(campaign.id) ?? "running"} />
                ))}
              </ul>
            </>
          )}

          {groups.length > 0 && <LinkGroups groups={groups} />}
        </div>
      </div>
    </MainLayout>
  );
}

/** The hero: every campaign added up, and the way to start the next. */
function Overview({ campaigns, counts }: { campaigns: CampaignSummary[]; counts: Record<Phase, number> }) {
  const currencies = new Set(campaigns.map((c) => c.currency ?? "USD"));
  const currency = currencies.size === 1 ? [...currencies][0] : null;
  const budget = campaigns.reduce((sum, c) => sum + (c.budget_cents ?? 0), 0);
  const spent = campaigns.reduce((sum, c) => sum + (c.card?.spend_cents ?? 0), 0);
  const estimated = campaigns.some((c) => c.card?.spend_estimated);
  const visitors = campaigns.reduce((sum, c) => sum + (c.card?.visitors ?? 0), 0);
  const conversions = campaigns.reduce((sum, c) => sum + (c.card?.conversions ?? 0), 0);
  const costEach = currency && spent > 0 && visitors > 0 ? Math.round(spent / visitors) : null;
  const status = PHASE_ORDER.filter((phase) => counts[phase] > 0)
    .map((phase) => `${counts[phase]} ${PHASE_LABEL[phase].toLowerCase()}`)
    .join(" · ");

  return (
    <section className="cx-hero cx-overview" aria-labelledby="cx-overview-title">
      <div className="cx-hero-glow" aria-hidden="true" />
      <div className="cx-overview-head">
        <div>
          <span className="cx-eyebrow">What your money is doing</span>
          <h1 id="cx-overview-title" className="cx-overview-title">
            Campaigns
          </h1>
          <p className="cx-overview-sub">{status}</p>
        </div>
        <BtnLink to={CAMPAIGN_NEW_ROUTE} variant="brand" size="lg" className="cx-cta">
          <Rocket className="h-4 w-4" aria-hidden="true" /> Launch a campaign
        </BtnLink>
      </div>
      <dl className="cx-totals">
        <div>
          <dt>Budget</dt>
          <dd>{currency ? money(budget, currency) : "—"}</dd>
        </div>
        <div>
          <dt>Spent{estimated ? " (est.)" : ""}</dt>
          <dd>{currency ? money(spent, currency) : "—"}</dd>
        </div>
        <div>
          <dt>Real visitors</dt>
          <dd>{count(visitors)}</dd>
        </div>
        <div>
          <dt>Cost per visitor</dt>
          <dd>{costEach !== null && currency ? money(costEach, currency) : "—"}</dd>
        </div>
        <div>
          <dt>Conversions</dt>
          <dd>{count(conversions)}</dd>
        </div>
      </dl>
    </section>
  );
}

function CampaignCard({ campaign, phase }: { campaign: CampaignSummary; phase: Phase }) {
  const card = campaign.card;
  const currency = campaign.currency ?? "USD";
  const budget = campaign.budget_cents ?? 0;
  const spend = card?.spend_cents ?? 0;
  const visitors = card?.visitors ?? 0;
  const left = daysLeft(campaign.ends_on);
  const gone = timeGone(campaign.starts_on, campaign.ends_on);
  const costEach = visitors > 0 && spend > 0 ? Math.round(spend / visitors) : null;
  const next = nextStep(campaign, phase);
  const when =
    phase === "ended"
      ? `Ended ${shortDate(campaign.ends_on)}`
      : left !== null
        ? `${plural(left, "day")} left`
        : "";

  return (
    <li>
      <Link to={campaignPath(campaign.id)} className="cx-card cx-campaign">
        <div className="cx-campaign-tags">
          <span className={`cx-phase cx-phase--${phase}`}>{PHASE_LABEL[phase]}</span>
          {campaign.goal_label && <span className="cx-tag">{campaign.goal_label}</span>}
        </div>
        <h2 className="cx-campaign-name">{campaign.name}</h2>
        {campaign.audience_label && <p className="cx-campaign-for">For {campaign.audience_label}</p>}

        <div className="cx-money">
          <div className="cx-money-line">
            <span>
              <b>{money(spend, currency)}</b> of {money(budget, currency)}
              {card?.spend_estimated && <span className="cx-est"> est.</span>}
            </span>
            <span className="cx-when">{when}</span>
          </div>
          <Meter
            value={budget > 0 ? spend / budget : 0}
            marker={gone ?? undefined}
            label={`${campaign.name}: budget spent${gone !== null ? `, against time gone` : ""}`}
          />
          {gone !== null && (
            <p className="cx-money-hint">
              {Math.round((budget > 0 ? spend / budget : 0) * 100)}% spent · {Math.round(gone * 100)}% of the time gone
            </p>
          )}
        </div>

        <dl className="cx-results">
          <div>
            <dt>Real visitors</dt>
            <dd>
              {count(visitors)}
              {campaign.kpi_target ? <span className="cx-of"> of {count(campaign.kpi_target)}</span> : null}
            </dd>
          </div>
          <div>
            <dt>Cost each</dt>
            <dd>{money(costEach, currency)}</dd>
          </div>
          <div>
            <dt>{campaign.goal === SUPPORTERS_GOAL ? "Supporters" : "Conversions"}</dt>
            <dd>{count(card?.conversions ?? 0)}</dd>
          </div>
        </dl>

        <p className={`cx-next cx-next--${next.tone}`}>
          <span className="cx-next-text">{next.text}</span>
          <ArrowRight className="cx-next-arrow" aria-hidden="true" />
        </p>
      </Link>
    </li>
  );
}

function LinkGroups({ groups }: { groups: CampaignSummary[] }) {
  const shown = groups.slice(0, 4);
  return (
    <section className="cx-groups" aria-labelledby="cx-groups-title">
      <div className="cx-groups-head">
        <div>
          <h2 id="cx-groups-title" className="cx-section-title">
            Link groups
          </h2>
          <p className="cx-section-hint">Plain collections of links, with no goal or budget.</p>
        </div>
        <Link to={LINK_GROUPS_ROUTE} className="cx-text-link">
          Open link groups <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
      <ul className="cx-group-list">
        {shown.map((group) => (
          <li key={group.id}>
            <Link to={LINK_GROUPS_ROUTE} className="cx-card cx-group">
              <span className="cx-group-icon" style={{ backgroundColor: `${group.accent_color}22`, color: group.accent_color }}>
                <FolderOpen className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="cx-group-text">
                <span className="cx-group-name">{group.name}</span>
                <span className="cx-group-meta">
                  {plural(group.links_count, "link")} · {plural(group.total_clicks, "click")}
                </span>
              </span>
            </Link>
          </li>
        ))}
        {groups.length > shown.length && (
          <li>
            <Link to={LINK_GROUPS_ROUTE} className="cx-card cx-card--soft cx-group cx-group--more">
              +{groups.length - shown.length} more
            </Link>
          </li>
        )}
      </ul>
    </section>
  );
}

/** No campaign yet: what a campaign is here, and the way in. */
function FirstCampaign() {
  const steps = [
    {
      icon: Sparkles,
      title: "Tell us the goal and the budget",
      body: "Paste your page. thin.ly reads it, works out who it is for and proposes where the money should go.",
    },
    {
      icon: ListChecks,
      title: "Launch with a kit per channel",
      body: "A tracked link, copy sized for the platform, targeting to start with and the steps in order.",
    },
    {
      icon: LineChart,
      title: "Watch what each dollar buys",
      body: "Real visitors, bots filtered out, cost per visitor, and a plain verdict per channel: working, watch or cut.",
    },
  ];

  return (
    <div className="cx-first">
      <section className="cx-hero cx-first-hero" aria-labelledby="cx-first-title">
        <div className="cx-hero-glow" aria-hidden="true" />
        <span className="cx-eyebrow">Your first campaign</span>
        <h1 id="cx-first-title" className="cx-first-title">
          Bring a budget. Leave with a campaign that <span className="cx-sunset-text">proves itself.</span>
        </h1>
        <p className="cx-first-sub">
          You don't need to know which platform to use or how to split the money. Give us a page, a goal and what you're
          prepared to spend, and you'll have a plan in about a minute.
        </p>
        <div className="cx-first-actions">
          <BtnLink to={CAMPAIGN_NEW_ROUTE} variant="brand" size="lg" className="cx-cta">
            <Rocket className="h-4 w-4" aria-hidden="true" /> Plan my first campaign
          </BtnLink>
          <span className="cx-first-note">Free to plan. Nothing is spent until you run the ads.</span>
        </div>
      </section>

      <section className="cx-card cx-first-steps" aria-label="How it works">
        <ol className="cx-timeline">
          {steps.map((step, index) => (
            <li key={step.title}>
              <span className="cx-eyebrow cx-step-number">Step {index + 1}</span>
              <h2 className="cx-step-title">
                <step.icon className="h-4 w-4" aria-hidden="true" /> {step.title}
              </h2>
              <p className="cx-step-body">{step.body}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
