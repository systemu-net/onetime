// The landing page's live demo: a visitor types their page and a budget and
// gets the actual plan thin.ly would build — before creating an account.
//
// It opens with an example plan already on screen, so the page shows what the
// product does without asking for anything first.

import { ApiError, fetchCatalog, previewPlan } from "@/apis/copilot";
import { cx } from "@/components/copilot/classes";
import { PlanView } from "@/components/copilot/PlanView";
import { Btn, ErrorNote, Pill, Spinner } from "@/components/copilot/ui";
import { CAMPAIGN_NEW_ROUTE, REGISTER_ROUTE } from "@/routes";
import type { Brief, Catalog, GoalKey, Plan, SiteInsight } from "@/types/copilot";
import { money } from "@/utils/money";
import { saveBrief } from "@/utils/savedBrief";
import { ArrowRight, Check, Sparkles } from "lucide-react";
import { FormEvent, useEffect, useRef, useState } from "react";
import { useCookies } from "react-cookie";
import { useNavigate } from "react-router-dom";

const BUDGETS = ["100", "250", "500", "1000", "2500"];
const HERO_GOALS: GoalKey[] = ["awareness", "signups", "sales", "leads", "launch"];

const EXAMPLE: Brief = {
  goal: "signups",
  budget: "500",
  currency: "USD",
  destination_url: "https://example.com",
  brand_name: "Your product",
  offer: "",
  audience: "developers",
  audience_notes: "",
  days: 14,
};

export default function HeroPlanner() {
  const [cookies] = useCookies(["token"]);
  const navigate = useNavigate();

  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [url, setUrl] = useState("");
  const [goal, setGoal] = useState<GoalKey>("signups");
  const [budget, setBudget] = useState("500");
  const [plan, setPlan] = useState<Plan | null>(null);
  const [site, setSite] = useState<SiteInsight | null>(null);
  const [isExample, setIsExample] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const requestId = useRef(0);

  useEffect(() => {
    fetchCatalog().then(setCatalog).catch(() => setCatalog(null));
    // Show a real plan straight away, clearly labelled as an example.
    previewPlan(EXAMPLE)
      .then((response) => setPlan((current) => current ?? response.plan))
      .catch(() => undefined);
  }, []);

  const brief = (overrides: Partial<Brief> = {}): Brief => ({
    ...EXAMPLE,
    brand_name: "",
    audience: "",
    destination_url: url.trim(),
    goal,
    budget,
    ...overrides,
  });

  const run = async (next: Partial<Brief> = {}, inspect = true) => {
    const current = brief(next);
    if (!current.destination_url) {
      setError("Add the page you want to promote.");
      return;
    }
    const id = ++requestId.current;
    setLoading(true);
    setError(null);
    try {
      const response = await previewPlan(current, { inspect });
      if (id !== requestId.current) return;
      setPlan(response.plan);
      if (inspect) setSite(response.site);
      setIsExample(false);
    } catch (err) {
      if (id !== requestId.current) return;
      setError(err instanceof ApiError ? err.message : "We couldn't build that plan. Try again.");
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    run().then(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  // Once a real plan is on screen, changing the goal or budget updates it in place.
  const pickGoal = (value: GoalKey) => {
    setGoal(value);
    if (!isExample && url.trim()) run({ goal: value }, false);
  };
  const pickBudget = (value: string) => {
    setBudget(value);
    if (!isExample && url.trim()) run({ budget: value }, false);
  };

  const claim = () => {
    saveBrief({
      destination_url: url.trim(),
      goal,
      budget,
      days: 14,
      ...(site?.ok ? { brand_name: site.brand ?? "", offer: site.description ?? "", audience: site.audience ?? "" } : {}),
    });
    navigate(cookies.token ? CAMPAIGN_NEW_ROUTE : REGISTER_ROUTE);
  };

  const goals = (catalog?.goals ?? []).filter((g) => HERO_GOALS.includes(g.key));

  return (
    <div>
      <form
        onSubmit={submit}
        className="mx-auto w-full max-w-3xl rounded-[26px] bg-gradient-to-br from-ink to-[#1f1f28] p-4 text-canvas-2 shadow-bento-lift sm:p-5"
      >
        <div className="flex flex-col gap-2 sm:flex-row">
          <label className="min-w-0 flex-1">
            <span className="sr-only">The page you want to promote</span>
            <input
              type="text"
              inputMode="url"
              autoComplete="url"
              placeholder="yourproduct.com"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              className="w-full rounded-full border border-white/10 bg-white/[0.07] px-5 py-3.5 font-mono text-[14px] text-white outline-none transition placeholder:text-white/35 focus:border-violetBrand-2 focus:bg-white/10"
            />
          </label>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-gradient-to-br from-violetBrand to-violetBrand-2 px-6 py-3.5 text-[15px] font-semibold text-white shadow-[0_4px_16px_rgba(124,58,237,0.35)] transition hover:shadow-[0_8px_28px_rgba(124,58,237,0.5)] disabled:opacity-70"
          >
            {loading ? <Spinner className="h-4 w-4" /> : <Sparkles className="h-4 w-4" aria-hidden="true" />}
            {loading ? "Reading your page…" : "Show me the plan"}
          </button>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <div className="mb-1.5 font-mono text-[10.5px] uppercase tracking-[0.08em] text-white/45" id="hero-goal">
              I want
            </div>
            <div role="radiogroup" aria-labelledby="hero-goal" className="flex flex-wrap gap-1.5">
              {goals.map((g) => (
                <button
                  key={g.key}
                  type="button"
                  role="radio"
                  aria-checked={goal === g.key}
                  onClick={() => pickGoal(g.key)}
                  className={cx(
                    "rounded-full px-3 py-1.5 text-[12.5px] font-medium transition",
                    goal === g.key ? "bg-white text-ink" : "bg-white/[0.08] text-white/75 hover:bg-white/15",
                  )}
                >
                  {g.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <div className="mb-1.5 font-mono text-[10.5px] uppercase tracking-[0.08em] text-white/45" id="hero-budget">
              I can spend
            </div>
            <div role="radiogroup" aria-labelledby="hero-budget" className="flex flex-wrap gap-1.5">
              {BUDGETS.map((amount) => (
                <button
                  key={amount}
                  type="button"
                  role="radio"
                  aria-checked={budget === amount}
                  onClick={() => pickBudget(amount)}
                  className={cx(
                    "rounded-full px-3 py-1.5 font-mono text-[12.5px] transition",
                    budget === amount ? "bg-white text-ink" : "bg-white/[0.08] text-white/75 hover:bg-white/15",
                  )}
                >
                  {money(Number(amount) * 100)}
                </button>
              ))}
            </div>
          </div>
        </div>
      </form>

      <p className="mt-3 text-center text-[13px] text-ink-3 dark:text-zinc-400">
        No sign-up to see your plan. Nothing is spent until you run the ads yourself.
      </p>

      {error && (
        <div className="mx-auto mt-4 max-w-3xl">
          <ErrorNote message={error} />
        </div>
      )}

      <div ref={resultRef} className="mx-auto mt-10 w-full max-w-[1100px] scroll-mt-24" aria-live="polite" aria-busy={loading}>
        {plan && (
          <div className="rounded-[30px] bg-canvas-2/60 p-3 ring-1 ring-dashline sm:p-5 dark:bg-zinc-900/50 dark:ring-zinc-800">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 px-2">
              <div className="flex flex-wrap items-center gap-2">
                {isExample ? (
                  <Pill tone="warn">Example plan — add your page above to get yours</Pill>
                ) : site?.ok ? (
                  <Pill tone="good">
                    <Check className="h-3 w-3" aria-hidden="true" /> We read {site.brand ?? "your page"}
                  </Pill>
                ) : (
                  <Pill tone="brand">Your plan</Pill>
                )}
                <span className="font-mono text-[11.5px] text-ink-3 dark:text-zinc-400">{plan.name}</span>
              </div>
              {!isExample && (
                <Btn variant="brand" onClick={claim}>
                  Launch this campaign <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Btn>
              )}
            </div>
            <div className={cx("transition-opacity", loading && "opacity-50")}>
              <PlanView plan={plan} compact />
            </div>
            {!isExample && (
              <div className="mt-5 flex flex-col items-center gap-2 pb-2 text-center">
                <Btn variant="brand" size="lg" onClick={claim}>
                  Launch this campaign — free to start <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Btn>
                <span className="text-[12.5px] text-ink-3 dark:text-zinc-400">
                  You'll get a tracked link, ad copy and step-by-step launch kit for every channel.
                </span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
