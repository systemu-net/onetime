// The launch wizard: a brief on the left, the plan it produces on the right,
// both live.
//
// The page is built to ask as little as possible. The customer gives a URL, a
// goal and a budget; thin.ly reads the page to work out the brand, the offer
// and the audience, proposes the channel split, and — on one click — creates
// the campaign with a tracked link per channel.

import {
  ApiError,
  fetchCatalog,
  launchCampaign,
  planCampaign,
  writeCopy,
} from "@/apis/copilot";
import { getMyProfile } from "@/apis/profile";
import { cx, inputClass } from "@/components/copilot/classes";
import { ownPageDestination, samePage } from "@/components/copilot/ownPage";
import { PlanView } from "@/components/copilot/PlanView";
import { Btn, ChoiceChip, ErrorNote, Eyebrow, Field, Pill, Skeleton, Spinner, Surface } from "@/components/copilot/ui";
import MainLayout from "@/components/layouts/MainLayout";
import { useNotification } from "@/Notifications";
import { CAMPAIGNS_HUB_ROUTE, EARNINGS_ROUTE, campaignPath } from "@/routes";
import type { AiStatus, AudienceKey, Brief, Catalog, GoalKey, Plan, SiteInsight } from "@/types/copilot";
import { money, parseMoney } from "@/utils/money";
import { readSavedBrief, clearSavedBrief } from "@/utils/savedBrief";
import { ArrowLeft, Check, RotateCcw, Rocket, Sparkles } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useCookies } from "react-cookie";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

const BUDGET_PICKS = ["100", "250", "500", "1000", "2500"];
const DAY_PICKS = [7, 14, 30];

const EMPTY_BRIEF: Brief = {
  goal: "",
  budget: "500",
  currency: "USD",
  destination_url: "",
  brand_name: "",
  offer: "",
  audience: "",
  audience_notes: "",
  days: 14,
};

type Split = Record<string, number>;

function looksLikeUrl(value: string): boolean {
  const v = value.trim();
  return /^(https?:\/\/)?[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/i.test(v);
}

/** Keep the customer's (or the AI's) words when the numbers are re-planned. */
function carryWords(previous: Plan | null, next: Plan): Plan {
  if (!previous || previous.generated_by !== "ai") return next;
  const before = new Map(previous.channels.map((c) => [c.key, c]));
  return {
    ...next,
    generated_by: "ai",
    watch_outs: previous.watch_outs,
    audience: { ...next.audience, insight: previous.audience.insight },
    channels: next.channels.map((channel) => {
      const old = before.get(channel.key);
      if (!old) return channel;
      return { ...channel, why: old.why, targeting: old.targeting, creative: { ...channel.creative, ...old.creative, limits: channel.creative.limits } };
    }),
  };
}

export default function CampaignLaunchPage() {
  const [cookies] = useCookies(["token"]);
  const token = cookies.token as string;
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { addNotification } = useNotification();

  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [brief, setBrief] = useState<Brief>(() => {
    const saved = readSavedBrief();
    return {
      ...EMPTY_BRIEF,
      ...saved,
      destination_url: params.get("url") ?? saved?.destination_url ?? "",
      budget: params.get("budget") ?? saved?.budget ?? EMPTY_BRIEF.budget,
      goal: ((params.get("goal") as GoalKey | null) ?? saved?.goal ?? "") as Brief["goal"],
    };
  });
  const [site, setSite] = useState<SiteInsight | null>(null);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [split, setSplit] = useState<Split | null>(null);
  const [ai, setAi] = useState<AiStatus | null>(null);

  const [reading, setReading] = useState(false);
  const [planning, setPlanning] = useState(false);
  const [writing, setWriting] = useState(false);
  const [launching, setLaunching] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  // Fields the customer typed themselves are never overwritten by what the
  // page inspection found.
  const touched = useRef<Set<keyof Brief>>(new Set());
  const inspectedUrl = useRef<string>("");
  const requestId = useRef(0);
  const planRef = useRef<Plan | null>(null);
  planRef.current = plan;
  const briefRef = useRef(brief);
  briefRef.current = brief;

  // The customer's own thin.ly page, and the destination thin.ly filled in
  // for them (as opposed to one they typed).
  const [ownPageUrl, setOwnPageUrl] = useState<string | null>(null);
  const filledUrl = useRef<string | null>(null);

  useEffect(() => {
    fetchCatalog().then(setCatalog).catch(() => setCatalog(null));
  }, []);

  useEffect(() => {
    if (!token) return;
    getMyProfile(token)
      .then((profile) => setOwnPageUrl(profile.public_url || null))
      .catch(() => setOwnPageUrl(null));
  }, [token]);

  const set = useCallback(<K extends keyof Brief>(key: K, value: Brief[K]) => {
    touched.current.add(key);
    setBrief((current) => ({ ...current, [key]: value }));
    // A different goal, audience or total budget deserves a fresh recommendation.
    if (key === "goal" || key === "audience" || key === "budget") setSplit(null);
  }, []);

  const goalMeta = catalog?.goals.find((g) => g.key === brief.goal);
  const toOwnPage = goalMeta?.destination === "own_page";
  const onOwnPage = ownPageUrl !== null && samePage(brief.destination_url, ownPageUrl);

  // Supporters: people go to the customer's own page unless they chose
  // another. Runs when the goal or the page changes, not on every keystroke,
  // so clearing the field to type a different address is left alone.
  useEffect(() => {
    if (!toOwnPage) return;
    const next = ownPageDestination(briefRef.current.destination_url, ownPageUrl, filledUrl.current);
    if (next === null) return;
    filledUrl.current = next;
    if (next !== briefRef.current.destination_url) setBrief((current) => ({ ...current, destination_url: next }));
  }, [toOwnPage, ownPageUrl]);

  // The own page is a valid destination even on a dotless local host.
  const urlOk = looksLikeUrl(brief.destination_url) || onOwnPage;
  const ready = urlOk && brief.goal !== "";

  // ── Planning ──────────────────────────────────────────────────────────────

  const runPlan = useCallback(
    async (current: Brief, currentSplit: Split | null, inspect: boolean) => {
      const id = ++requestId.current;
      setError(null);
      if (inspect) setReading(true);
      setPlanning(true);
      try {
        const custom = currentSplit
          ? { channels: Object.entries(currentSplit).map(([key, budget_cents]) => ({ key, budget_cents })) }
          : undefined;
        const response = await planCampaign(token, current, { inspect, plan: custom });
        if (id !== requestId.current) return; // a newer request superseded this one

        setPlan(carryWords(planRef.current, response.plan));
        if (response.ai) setAi(response.ai);

        if (inspect && response.site) {
          setSite(response.site);
          if (response.site.ok) {
            const found = response.site;
            setBrief((b) => {
              const next = { ...b, site: { title: found.title, description: found.description, brand: found.brand, audience: found.audience } };
              if (!touched.current.has("brand_name") && found.brand) next.brand_name = found.brand;
              if (!touched.current.has("offer") && found.description) next.offer = found.description;
              if (!touched.current.has("audience") && found.audience) next.audience = found.audience;
              return next;
            });
          }
        }
      } catch (err) {
        if (id !== requestId.current) return;
        if (err instanceof ApiError) setError(err);
      } finally {
        if (id === requestId.current) {
          setPlanning(false);
          setReading(false);
        }
      }
    },
    [token],
  );

  // Re-plan whenever something that changes the plan changes. The first time
  // a URL is seen, thin.ly also reads the page.
  const planKey = useMemo(
    () =>
      JSON.stringify([
        brief.destination_url.trim(),
        brief.goal,
        brief.budget,
        brief.audience,
        brief.days,
        brief.brand_name,
        brief.offer,
        split,
      ]),
    [brief.destination_url, brief.goal, brief.budget, brief.audience, brief.days, brief.brand_name, brief.offer, split],
  );

  useEffect(() => {
    if (!token || !ready) return;
    const url = brief.destination_url.trim();
    const inspect = inspectedUrl.current !== url;
    const timer = window.setTimeout(
      () => {
        if (inspect) inspectedUrl.current = url;
        runPlan(brief, split, inspect);
      },
      inspect ? 500 : 350,
    );
    return () => window.clearTimeout(timer);
    // `brief` and `split` are captured through planKey.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [planKey, ready, token, runPlan]);

  // ── Editing the split ─────────────────────────────────────────────────────

  const currentSplit = useCallback((): Split => {
    if (split) return split;
    return Object.fromEntries((plan?.channels ?? []).map((c) => [c.key, c.budget_cents]));
  }, [split, plan]);

  const changeBudget = (key: string, cents: number) => setSplit({ ...currentSplit(), [key]: cents });
  const removeChannel = (key: string) => {
    const next = { ...currentSplit() };
    delete next[key];
    if (Object.keys(next).length === 0) {
      addNotification("A campaign needs at least one channel.", "warning");
      return;
    }
    setSplit(next);
  };

  // ── AI copy and launch ────────────────────────────────────────────────────

  const handleWrite = async () => {
    if (!plan) return;
    setWriting(true);
    setError(null);
    try {
      const response = await writeCopy(token, brief, plan);
      setPlan(response.plan);
      setAi(response.ai);
      addNotification("Copy written for every channel.", "success");
    } catch (err) {
      if (err instanceof ApiError) setError(err);
    } finally {
      setWriting(false);
    }
  };

  const handleLaunch = async () => {
    if (!plan) return;
    setLaunching(true);
    setError(null);
    try {
      const { campaign } = await launchCampaign(token, brief, plan);
      clearSavedBrief();
      navigate(`${campaignPath(campaign.id)}?launched=1`);
    } catch (err) {
      if (err instanceof ApiError) setError(err);
      setLaunching(false);
    }
  };

  const budgetCents = parseMoney(brief.budget);
  const linkCount = plan?.channels.length ?? 0;

  return (
    <MainLayout>
      <div className="tly-ui min-h-full bg-canvas font-sans text-ink dark:bg-zinc-950 dark:text-zinc-100">
        <div className="mx-auto w-full max-w-[1480px] px-4 pb-40 pt-2 sm:px-7">
          <Link
            to={CAMPAIGNS_HUB_ROUTE}
            className="mb-4 inline-flex items-center gap-1.5 text-[13px] text-ink-3 hover:text-ink dark:text-zinc-400 dark:hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Campaigns
          </Link>

          <header className="mb-6 max-w-3xl">
            <h1 className="font-display text-[34px] font-bold leading-[1.05] tracking-[-0.03em] sm:text-[40px]">
              Tell us the goal and the budget.
              <br />
              <span className="text-violetBrand dark:text-violetBrand-2">We'll work out the rest.</span>
            </h1>
            <p className="mt-3 text-[15px] leading-relaxed text-ink-3 dark:text-zinc-400">
              thin.ly reads your page, picks the channels that reach your audience, splits the budget and builds a
              tracked link for each one. You stay in charge of every number.
            </p>
          </header>

          <div className="grid gap-5 xl:grid-cols-[minmax(0,400px)_minmax(0,1fr)] xl:items-start">
            {/* ── The brief ─────────────────────────────────────────────── */}
            <div className="flex flex-col gap-3.5">
              <Surface className="space-y-6 px-6 py-6">
                <Field
                  label="1 · Where should people land?"
                  htmlFor="brief-url"
                  hint={
                    brief.destination_url && !urlOk ? (
                      "That doesn't look like a web address yet."
                    ) : toOwnPage && onOwnPage ? (
                      "Your thin.ly page. Everyone who supports you or joins there is counted for this campaign."
                    ) : toOwnPage && ownPageUrl ? (
                      <>
                        Supporters are counted for you on your thin.ly page.{" "}
                        <button
                          type="button"
                          onClick={() => set("destination_url", ownPageUrl)}
                          className="font-medium text-violetBrand underline underline-offset-2 dark:text-violetBrand-2"
                        >
                          Send people there instead
                        </button>
                      </>
                    ) : (
                      "Your site, a product page, a signup form — any page works."
                    )
                  }
                >
                  <div className="relative">
                    <input
                      id="brief-url"
                      type="url"
                      inputMode="url"
                      autoComplete="url"
                      placeholder="yourproduct.com"
                      className={cx(inputClass, "pr-10 font-mono text-[13.5px]")}
                      value={brief.destination_url}
                      onChange={(e) => set("destination_url", e.target.value)}
                    />
                    {reading && (
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-violetBrand">
                        <Spinner className="h-4 w-4" />
                      </span>
                    )}
                  </div>
                </Field>

                <SiteCard reading={reading} site={site} />

                <div>
                  <div className="mb-2 text-[13px] font-medium" id="goal-label">
                    2 · What do you want from this campaign?
                  </div>
                  <div role="radiogroup" aria-labelledby="goal-label" className="flex flex-wrap gap-2">
                    {(catalog?.goals ?? []).map((goal) => (
                      <ChoiceChip
                        key={goal.key}
                        selected={brief.goal === goal.key}
                        onSelect={() => set("goal", goal.key)}
                        hint={goal.tagline}
                        badge={site?.ok && site.goal === goal.key && brief.goal !== goal.key ? "suggested" : undefined}
                      >
                        {goal.label}
                      </ChoiceChip>
                    ))}
                    {!catalog && <Skeleton className="h-9 w-full" />}
                  </div>
                  {brief.goal && catalog && (
                    <p className="mt-2 text-[12.5px] text-ink-3 dark:text-zinc-400">
                      {catalog.goals.find((g) => g.key === brief.goal)?.tagline}.
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="brief-budget" className="mb-2 block text-[13px] font-medium">
                    3 · How much do you want to spend?
                  </label>
                  <div className="flex items-center gap-2">
                    <div className="flex flex-1 items-center rounded-xl border border-dashline bg-canvas-2 px-3.5 focus-within:border-ink dark:border-zinc-700 dark:bg-zinc-900 dark:focus-within:border-zinc-300">
                      <span className="font-display text-[20px] font-bold text-ink-3">$</span>
                      <input
                        id="brief-budget"
                        inputMode="decimal"
                        className="w-full bg-transparent px-1.5 py-2 font-display text-[24px] font-bold tracking-[-0.02em] outline-none"
                        value={brief.budget}
                        onChange={(e) => set("budget", e.target.value.replace(/[^\d.,]/g, ""))}
                      />
                    </div>
                    <div className="flex rounded-xl border border-dashline bg-canvas-2 p-1 dark:border-zinc-700 dark:bg-zinc-900" role="radiogroup" aria-label="Campaign length">
                      {DAY_PICKS.map((d) => (
                        <button
                          key={d}
                          type="button"
                          role="radio"
                          aria-checked={brief.days === d}
                          onClick={() => set("days", d)}
                          className={cx(
                            "rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium transition",
                            brief.days === d
                              ? "bg-ink text-canvas-2 dark:bg-zinc-100 dark:text-zinc-900"
                              : "text-ink-3 hover:text-ink dark:text-zinc-400 dark:hover:text-white",
                          )}
                        >
                          {d}d
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {BUDGET_PICKS.map((amount) => (
                      <button
                        key={amount}
                        type="button"
                        onClick={() => set("budget", amount)}
                        className={cx(
                          "rounded-full px-2.5 py-1 font-mono text-[11.5px] transition",
                          brief.budget === amount
                            ? "bg-violetBrand text-white"
                            : "bg-ink/[0.05] text-ink-2 hover:bg-ink/10 dark:bg-white/10 dark:text-zinc-300",
                        )}
                      >
                        {money(Number(amount) * 100)}
                      </button>
                    ))}
                  </div>
                  <p className="mt-2 text-[12.5px] leading-relaxed text-ink-3 dark:text-zinc-400">
                    This is what you plan to pay the ad platforms. thin.ly never takes or moves it.
                  </p>
                </div>

                <div>
                  <div className="mb-2 text-[13px] font-medium" id="audience-label">
                    4 · Who is it for?
                  </div>
                  <div role="radiogroup" aria-labelledby="audience-label" className="flex flex-wrap gap-2">
                    {(catalog?.audiences ?? []).map((audience) => (
                      <ChoiceChip
                        key={audience.key}
                        selected={brief.audience === audience.key}
                        onSelect={() => set("audience", audience.key as AudienceKey)}
                        hint={audience.hint}
                        badge={site?.ok && site.audience === audience.key ? "detected" : undefined}
                      >
                        {audience.label}
                      </ChoiceChip>
                    ))}
                  </div>
                </div>

                <details className="group">
                  <summary className="cursor-pointer list-none text-[13px] font-medium text-violetBrand hover:underline dark:text-violetBrand-2">
                    <span className="group-open:hidden">Add detail for better ad copy</span>
                    <span className="hidden group-open:inline">Detail for better ad copy</span>
                  </summary>
                  <div className="mt-4 space-y-4">
                    <Field label="Brand or product name" htmlFor="brief-brand" optional>
                      <input
                        id="brief-brand"
                        className={inputClass}
                        value={brief.brand_name}
                        onChange={(e) => set("brand_name", e.target.value)}
                        placeholder="We'll use your domain if you leave this"
                      />
                    </Field>
                    <Field
                      label="What are you offering, in one sentence?"
                      htmlFor="brief-offer"
                      optional
                      hint="Only what is true — the copy will not claim anything you don't say here."
                    >
                      <textarea
                        id="brief-offer"
                        rows={3}
                        className={cx(inputClass, "resize-none")}
                        value={brief.offer}
                        onChange={(e) => set("offer", e.target.value)}
                      />
                    </Field>
                  </div>
                </details>
              </Surface>

              {error && <ErrorNote message={error.message} upgrade={error.upgrade} />}

            </div>

            {/* ── The plan ──────────────────────────────────────────────── */}
            <div aria-live="polite" aria-busy={planning}>
              {plan ? (
                <div className={cx("transition-opacity", planning && "opacity-60")}>
                  <PlanView plan={plan} writing={writing} narrow onBudgetChange={changeBudget} onRemoveChannel={removeChannel} />
                </div>
              ) : planning ? (
                <PlanSkeleton reading={reading} />
              ) : (
                <EmptyPlan hasUrl={urlOk} budgetCents={budgetCents} />
              )}
            </div>
          </div>
        </div>

        {/* The launch bar: pinned to the bottom of the window on every screen
            size, so the one action that matters is never scrolled out of reach. */}
        {plan && (
          <div className="fixed inset-x-0 bottom-0 z-40 border-t border-dashline bg-canvas-2/95 px-4 py-3 backdrop-blur lg:left-72 dark:border-zinc-800 dark:bg-zinc-950/95">
            <div className="mx-auto w-full max-w-[1480px] sm:px-3">
              <LaunchActions
                plan={plan}
                ai={ai}
                writing={writing}
                launching={launching}
                planning={planning}
                linkCount={linkCount}
                customSplit={split !== null}
                onReset={() => setSplit(null)}
                onWrite={handleWrite}
                onLaunch={handleLaunch}
              />
            </div>
          </div>
        )}
      </div>
    </MainLayout>
  );
}

// ── Pieces ──────────────────────────────────────────────────────────────────

function SiteCard({ reading, site }: { reading: boolean; site: SiteInsight | null }) {
  if (reading) {
    return (
      <div className="flex items-center gap-3 rounded-xl bg-lilac-2 px-4 py-3 text-[13px] text-lilac-d dark:bg-violetBrand/15 dark:text-lilac">
        <Spinner className="h-4 w-4" />
        Reading your page to understand what you offer…
      </div>
    );
  }
  if (!site) return null;
  if (!site.ok) {
    return (
      <div className="rounded-xl bg-sun-2 px-4 py-3 text-[13px] leading-relaxed text-sun-d dark:bg-sun-d/20 dark:text-sun">
        We couldn't read that page, so we'll plan from what you tell us. Pick the audience below.
      </div>
    );
  }
  if (site.own_page) {
    const cannotPay = site.taking_support === false;
    return (
      <div className={cx("rounded-xl px-4 py-3", cannotPay ? "bg-sun-2 dark:bg-sun-d/20" : "bg-mint-3 dark:bg-mint-d/15")}>
        <div
          className={cx(
            "mb-1 flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-wider",
            cannotPay ? "text-sun-d dark:text-sun" : "text-mint-d dark:text-mint",
          )}
        >
          {!cannotPay && <Check className="h-3.5 w-3.5" aria-hidden="true" />} Your thin.ly page
        </div>
        <div className="text-[14px] font-semibold">{site.brand ?? site.title}</div>
        {site.description && (
          <p className="mt-0.5 line-clamp-3 text-[12.5px] leading-relaxed text-ink-2 dark:text-zinc-300">{site.description}</p>
        )}
        {cannotPay ? (
          <p className="mt-2 text-[12.5px] leading-relaxed text-sun-d dark:text-sun">
            It can't take support yet, so visitors would have no way to pay you.{" "}
            <Link to={EARNINGS_ROUTE} className="font-semibold underline underline-offset-2">
              Switch Support on
            </Link>{" "}
            before you spend on ads.
          </p>
        ) : (
          <p className="mt-2 text-[12px] text-ink-3 dark:text-zinc-400">
            We've filled in what we know from your page. Change anything below.
          </p>
        )}
      </div>
    );
  }
  return (
    <div className="rounded-xl bg-mint-3 px-4 py-3 dark:bg-mint-d/15">
      <div className="mb-1 flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-wider text-mint-d dark:text-mint">
        <Check className="h-3.5 w-3.5" aria-hidden="true" /> We read your page
      </div>
      <div className="text-[14px] font-semibold">{site.brand ?? site.title}</div>
      {site.description && (
        <p className="mt-0.5 line-clamp-3 text-[12.5px] leading-relaxed text-ink-2 dark:text-zinc-300">{site.description}</p>
      )}
      <p className="mt-2 text-[12px] text-ink-3 dark:text-zinc-400">
        We've filled in what we could below. Change anything we got wrong.
      </p>
    </div>
  );
}

function LaunchActions({
  plan,
  ai,
  writing,
  launching,
  planning,
  linkCount,
  customSplit,
  onReset,
  onWrite,
  onLaunch,
}: {
  plan: Plan | null;
  ai: AiStatus | null;
  writing: boolean;
  launching: boolean;
  planning: boolean;
  linkCount: number;
  customSplit: boolean;
  onReset: () => void;
  onWrite: () => void;
  onLaunch: () => void;
}) {
  const aiWritten = plan?.generated_by === "ai";
  const aiBlocked = ai ? !ai.available || ai.remaining <= 0 : false;
  const aiLabel = writing ? "Writing your copy…" : aiWritten ? "Rewrite the copy" : "Write my ad copy with AI";

  return (
    <div className="flex flex-col gap-2.5 md:flex-row md:items-center md:justify-between md:gap-4">
      <p className="hidden min-w-0 text-[12.5px] leading-relaxed text-ink-3 md:block dark:text-zinc-400">
        Launching creates {linkCount} tracked {linkCount === 1 ? "link" : "links"} and a launch kit per channel.
        Nothing is published or spent until you run the ads yourself.
        {ai?.available && (
          <>
            {" "}
            AI copilot: {ai.remaining} of {ai.limit} runs left this month
            {ai.remaining <= 0 ? (
              <>
                {" — "}
                <Link to="/plans" className="font-medium text-violetBrand underline">
                  get more
                </Link>
              </>
            ) : null}
            .
          </>
        )}
        {ai && !ai.available && <> The plan uses template copy; every line can be edited after launch.</>}
      </p>

      <div className="flex shrink-0 flex-wrap items-center gap-2">
        {customSplit && (
          <Btn variant="ghost" onClick={onReset} disabled={planning}>
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Recommended split
          </Btn>
        )}
        {/* On a phone the two actions share one row, so the AI button carries a
            short label there and its full name in aria-label. */}
        <Btn
          variant="soft"
          className="shrink-0"
          disabled={!plan || planning || launching || aiBlocked}
          loading={writing}
          onClick={onWrite}
          aria-label={aiLabel}
          title={ai && !ai.available ? "The AI copilot is not switched on for this account yet." : undefined}
        >
          <Sparkles className="h-4 w-4 text-violetBrand" aria-hidden="true" />
          <span className="sm:hidden">{writing ? "Writing…" : aiWritten ? "Rewrite" : "AI copy"}</span>
          <span className="hidden sm:inline">{aiLabel}</span>
        </Btn>
        <Btn
          variant="brand"
          size="lg"
          className="flex-1 md:flex-none"
          disabled={!plan || planning || writing}
          loading={launching}
          onClick={onLaunch}
        >
          <Rocket className="h-4 w-4" aria-hidden="true" />
          {launching ? "Building your campaign…" : "Launch campaign"}
        </Btn>
      </div>
    </div>
  );
}

function EmptyPlan({ hasUrl, budgetCents }: { hasUrl: boolean; budgetCents: number }) {
  return (
    <Surface className="flex min-h-[420px] flex-col items-center justify-center px-8 py-12 text-center">
      <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-violetBrand to-violetBrand-2 text-white shadow-[0_0_32px_rgba(124,58,237,0.35)]">
        <Sparkles className="h-6 w-6" aria-hidden="true" />
      </div>
      <h2 className="font-display text-[24px] font-bold tracking-[-0.02em]">Your plan appears here</h2>
      <p className="mt-2 max-w-md text-[14px] leading-relaxed text-ink-3 dark:text-zinc-400">
        {hasUrl
          ? "Now pick what you want from the campaign — the plan is built the moment you do."
          : `Add the page you want to promote and a goal. We'll show how ${money(budgetCents || 50_000)} should be split, what it should buy and what to do on which day.`}
      </p>
      <ul className="mt-6 flex flex-wrap justify-center gap-2">
        {["Channel mix", "Budget split", "Expected visitors", "Ad copy", "Tracked links", "Day-by-day plan"].map((item) => (
          <li key={item}>
            <Pill>{item}</Pill>
          </li>
        ))}
      </ul>
    </Surface>
  );
}

function PlanSkeleton({ reading }: { reading: boolean }) {
  return (
    <div className="flex flex-col gap-3.5">
      <Surface tone="ink" className="px-6 py-6">
        <Eyebrow className="mb-3 text-white">{reading ? "Reading your page" : "Building your plan"}</Eyebrow>
        <div className="space-y-2">
          <div className="h-4 w-11/12 animate-pulse rounded bg-white/15" />
          <div className="h-4 w-9/12 animate-pulse rounded bg-white/15" />
          <div className="h-4 w-7/12 animate-pulse rounded bg-white/15" />
        </div>
      </Surface>
      <Skeleton className="h-24 w-full rounded-bento" />
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-24 rounded-bento" />
        ))}
      </div>
      <div className="grid gap-3.5 lg:grid-cols-2">
        {[0, 1].map((i) => (
          <Skeleton key={i} className="h-48 rounded-bento" />
        ))}
      </div>
    </div>
  );
}
