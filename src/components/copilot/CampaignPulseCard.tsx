// The campaign slot on the home dashboard, framed as a way to grow your
// supporters (Home leads with the page itself since 2026-11-28).
//
// New accounts see the promise and one field to start from, already holding
// their page's address; accounts with a campaign running see its pulse — money
// against budget, real visitors — and a way straight into the command centre.

import { listCampaigns } from "@/apis/copilot";
import { CAMPAIGN_NEW_ROUTE, CAMPAIGNS_HUB_ROUTE, campaignPath } from "@/routes";
import type { CampaignSummary } from "@/types/copilot";
import { count, money } from "@/utils/money";
import { hasSavedBrief } from "@/utils/savedBrief";
import { ArrowRight, Users } from "lucide-react";
import { FormEvent, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Meter } from "./ui";

/**
 * `span` sets the card's place in a parent grid (default: the old Home bento).
 * `pageUrl` is the creator's page, offered as the thing to promote; `payments`
 * says whether this server takes payments, so the card speaks of supporters
 * only when it does.
 */
export function CampaignPulseCard({
  token,
  span = "col-span-12 lg:col-span-5",
  pageUrl = null,
  payments = false,
}: {
  token?: string;
  span?: string;
  pageUrl?: string | null;
  payments?: boolean;
}) {
  const navigate = useNavigate();
  const [campaigns, setCampaigns] = useState<CampaignSummary[] | null>(null);
  // The page's address fills the field until they type something else.
  const [typed, setTyped] = useState<string | null>(null);
  const url = typed ?? pageUrl?.replace(/^https?:\/\//, "") ?? "";

  useEffect(() => {
    if (!token) return;
    listCampaigns(token)
      .then((all) => {
        const guided = all.filter((c) => c.guided);
        // A visitor who planned a campaign on the landing page and then signed
        // up lands here: take them straight back to their plan.
        if (guided.length === 0 && hasSavedBrief()) {
          navigate(CAMPAIGN_NEW_ROUTE, { replace: true });
          return;
        }
        setCampaigns(guided);
      })
      .catch(() => setCampaigns([]));
  }, [token, navigate]);

  const start = (event: FormEvent) => {
    event.preventDefault();
    navigate(url.trim() ? `${CAMPAIGN_NEW_ROUTE}?url=${encodeURIComponent(url.trim())}` : CAMPAIGN_NEW_ROUTE);
  };

  const shell = `tly-ui relative ${span} flex min-h-[240px] flex-col overflow-hidden rounded-bento px-7 py-6 shadow-bento-sm`;

  if (campaigns === null) {
    return <div className={`${shell} animate-pulse bg-coral-2`} aria-hidden="true" />;
  }

  // The campaign that most deserves attention: running with spend, else newest.
  const featured = [...campaigns].sort(
    (a, b) => (b.card?.channels_live ?? 0) - (a.card?.channels_live ?? 0) || b.id - a.id,
  )[0];

  if (!featured) {
    return (
      <div className={`${shell} bg-coral-2 text-ink`}>
        <span className="mb-3 inline-flex items-center gap-1.5 self-start rounded-full bg-sun px-2.5 py-1 text-[11px] font-semibold">
          <Users className="h-3 w-3" aria-hidden="true" /> {payments ? "Grow your supporters" : "Grow your audience"}
        </span>
        <h2 className="mb-2 max-w-[92%] font-display text-[27px] font-bold leading-[1.06] tracking-[-0.025em]">
          {payments ? "More supporters, from a budget you set" : "More people on your page, from a budget you set"}
        </h2>
        <p className="mb-4 max-w-[92%] text-[13.5px] leading-relaxed text-ink-2">
          Promote your page with the money you choose to spend. We pick the channels, split the budget and give each
          one a tracked link, so you see which one brings {payments ? "supporters" : "people"}.
        </p>
        <form onSubmit={start} className="mt-auto flex gap-2">
          <label className="min-w-0 flex-1">
            <span className="sr-only">What to promote: your page, or another address</span>
            <input
              type="text"
              inputMode="url"
              placeholder="thin.ly/@you"
              value={url}
              onChange={(e) => setTyped(e.target.value)}
              className="w-full rounded-full border border-ink/15 bg-white/70 px-4 py-2.5 font-mono text-[13px] text-ink outline-none transition placeholder:text-ink-4 focus:border-ink focus:bg-white"
            />
          </label>
          <button
            type="submit"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-ink px-4 py-2.5 text-[13px] font-medium text-canvas-2 transition hover:bg-coral-d"
          >
            Plan it <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </form>
      </div>
    );
  }

  const card = featured.card;
  const currency = featured.currency ?? "USD";
  const budget = featured.budget_cents ?? 0;
  const spend = card?.spend_cents ?? 0;
  const waiting = (card?.channels_live ?? 0) === 0;

  return (
    <div className={`${shell} bg-coral-2 text-ink`}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-sun px-2.5 py-1 text-[11px] font-semibold">
          {waiting ? "Ready to launch" : "Campaign running"}
        </span>
        <Link to={CAMPAIGNS_HUB_ROUTE} className="text-[12.5px] font-medium text-ink-2 underline underline-offset-2">
          All campaigns
        </Link>
      </div>
      <h2 className="font-display text-[24px] font-bold leading-[1.1] tracking-[-0.02em]">{featured.name}</h2>

      <div className="mt-4">
        <div className="flex items-baseline justify-between gap-2 text-[13px]">
          <span>
            <span className="font-display text-[22px] font-bold">{money(spend, currency)}</span>
            <span className="text-ink-2"> of {money(budget, currency)}</span>
          </span>
          <span className="font-mono text-[11px] text-ink-2/80">
            {count(card?.visitors ?? 0)} visitors · {card?.channels_live ?? 0}/{card?.channels_total ?? 0} channels live
          </span>
        </div>
        <Meter className="mt-2" value={budget > 0 ? spend / budget : 0} tone="ink" track="bg-white/60" label="Campaign budget spent" />
      </div>

      <div className="mt-auto flex flex-wrap gap-2 pt-5">
        <Link
          to={campaignPath(featured.id)}
          className="inline-flex items-center gap-1.5 rounded-full bg-ink px-4 py-2.5 text-[13px] font-medium text-canvas-2 transition hover:bg-coral-d"
        >
          {waiting ? "Launch the first channel" : "Open command centre"} <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
        <Link to={CAMPAIGN_NEW_ROUTE} className="rounded-full px-3 py-2.5 text-[13px] font-medium text-ink-2 underline underline-offset-2">
          New campaign
        </Link>
      </div>
    </div>
  );
}
