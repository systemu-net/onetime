// Plans and pricing, in the app ("Your plan", with what's used this month)
// and on the public pricing page. Pick monthly or yearly, see the four plans
// at a glance, compare them in full, and upgrade through Stripe Checkout
// (POST /api/v1/checkouts with the plan's lookup key, "creator" or
// "creator_year"). The plans' numbers live in pricing/plans.ts.
import { getCurrentUserApi } from "@/apis/authentication";
import { API_URL } from "@/apis/config";
import { Radio, RadioGroup } from "@headlessui/react";
import { Check, ChevronDown, HandCoins, Link2, Minus, Sparkles, Users } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { useCookies } from "react-cookie";
import { Link, useNavigate } from "react-router-dom";
import { useNotification } from "../Notifications";
import { BILLING_ROUTE, LOGIN_ROUTE, REGISTER_ROUTE } from "../routes";
import { COMPARE, FAQ, PLAN_ORDER, PLANS, type Cell, type Plan, type PlanId } from "./pricing/plans";
import IdentityBadge from "./profile/IdentityBadge";
import "./pricing/pricing.css";

type Frequency = "monthly" | "annually";
type TierState = "free" | "current" | "upgrade" | "downgrade";
type Feature = { name: string; limit: number | null; used: number };
type PlanInfo = { name?: string; features?: Feature[] };

const RANK: Record<string, number> = { free: 0, creator: 1, influencer: 2, business: 3 };
const ICONS = { fee: HandCoins, members: Users, links: Link2, ai: Sparkles };

// What's used of the plan this month, from the plan cookie
// (GET /api/v1/current_user → plan.features), shown in the app.
const METERS: { name: string; label: string }[] = [
  { name: "ai_runs", label: "AI copy runs this month" },
  { name: "links", label: "Links, last 30 days" },
  { name: "qr_codes", label: "QR codes, last 30 days" },
  { name: "campaigns", label: "Campaigns" },
];

function money(amount: number) {
  return Number.isInteger(amount) ? `$${amount}` : `$${amount.toFixed(2)}`;
}

function planName(id: string) {
  return PLANS.find((plan) => plan.id === id)?.name ?? "Free";
}

export default function Pricing({ inline }: { inline?: boolean }) {
  const [frequency, setFrequency] = useState<Frequency>("monthly");
  const [cookies, setCookie] = useCookies(["token", "plan"]);
  const [loadingId, setLoadingId] = useState<PlanId | null>(null);
  const navigate = useNavigate();
  const { addNotification } = useNotification();
  const compareId = useId();

  const signedIn = Boolean(cookies.token);

  // In the app, ask for the plan as it is now: the cookie can be older than
  // this month's usage, or than a plan change Stripe has just confirmed.
  const [fresh, setFresh] = useState<PlanInfo | null>(null);
  useEffect(() => {
    if (!inline || !cookies.token) return;
    let live = true;
    getCurrentUserApi(cookies.token).then(async ([response]) => {
      if (!live || !response) return;
      try {
        const data = await (response as Response).json();
        if (live && data?.user?.plan) setFresh(data.user.plan);
      } catch {
        // Keep showing what the cookie knows.
      }
    });
    return () => {
      live = false;
    };
  }, [inline, cookies.token]);

  const planInfo: PlanInfo = fresh ?? cookies.plan ?? {};
  const currentId = String(planInfo.name || "free").toLowerCase();
  const currentRank = RANK[currentId] ?? 0;
  const features: Feature[] = Array.isArray(planInfo.features) ? planInfo.features : [];
  const meters = METERS.flatMap((meter) => {
    const feature = features.find((item) => item.name === meter.name);
    return feature && typeof feature.limit === "number" && feature.limit > 0 ? [{ ...meter, ...feature }] : [];
  });

  const stateOf = (plan: Plan): TierState => {
    if (signedIn && plan.id === currentId) return "current";
    if (plan.id === "free") return "free";
    return (RANK[plan.id] ?? 0) > currentRank ? "upgrade" : "downgrade";
  };

  // The plan to compare first on phones: the next one up from yours.
  const nextUp = PLAN_ORDER[Math.min(currentRank + 1, PLAN_ORDER.length - 1)];
  const [focusPlan, setFocusPlan] = useState<PlanId>(signedIn ? nextUp : "creator");

  const choose = async (plan: Plan) => {
    if (!signedIn) return navigate(LOGIN_ROUTE);
    setLoadingId(plan.id);
    try {
      const response = await fetch(`${API_URL}/api/v1/checkouts`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: cookies.token },
        body: JSON.stringify({ lookup_key: frequency === "monthly" ? plan.id : `${plan.id}_year` }),
      });
      const data = await response.json();
      if (response.ok) {
        if (data.url) {
          // A new subscription: on to Stripe Checkout.
          window.location.href = data.url;
          return;
        }
        if (data.client_secret) {
          addNotification("Additional authentication required. Please complete the payment.", "info");
          return;
        }
        // Switched in place: show the new plan now rather than waiting for
        // Stripe's webhook to reach the database.
        setCookie("plan", { ...cookies.plan, name: plan.id });
        setFresh((known) => (known ? { ...known, name: plan.id } : known));
        addNotification(data.message || "Plan updated successfully!", "success");
      } else if (response.status === 422) {
        addNotification(data.message || "You are already subscribed to this plan.", "warning");
      } else {
        addNotification(data.message || "Something went wrong.", "error");
      }
    } catch (error) {
      addNotification(error instanceof Error ? error.message : "Something went wrong.", "error");
    } finally {
      setLoadingId(null);
    }
  };

  const seeAll = () => document.getElementById(compareId)?.scrollIntoView({ behavior: "smooth", block: "start" });

  return (
    <div className="tp-plans" data-inline={inline ? "" : undefined}>
      <section className="tp-hero">
        <div className="tp-hero-glow" aria-hidden="true" />
        <p className="tp-eyebrow">{inline && signedIn ? "Your plan" : "Pricing"}</p>
        <h1 className="tp-title">
          {inline && signedIn ? (
            <>
              You're on <span className="tp-title-plan">{planName(currentId)}</span>
            </>
          ) : (
            "Pricing that grows with you"
          )}
        </h1>
        <p className="tp-sub">
          Your page and support are free to start. Upgrade for a lower fee on supports, more membership tiers,
          more links and more AI-written copy.
        </p>

        <fieldset className="tp-toggle-wrap" aria-label="Payment frequency">
          <RadioGroup value={frequency} onChange={setFrequency} className="tp-toggle" data-yearly={frequency === "annually" ? "" : undefined}>
            <span className="tp-toggle-thumb" aria-hidden="true" />
            <Radio value="monthly" className="tp-toggle-option">
              Monthly
            </Radio>
            <Radio value="annually" className="tp-toggle-option">
              Yearly <span className="tp-save">2 months free</span>
            </Radio>
          </RadioGroup>
        </fieldset>

        {inline && signedIn && meters.length > 0 && (
          <ul className="tp-usage" aria-label="What you've used">
            {meters.map((meter) => {
              const share = Math.min(1, meter.used / (meter.limit as number));
              return (
                <li key={meter.name} className={share >= 1 ? "tp-meter tp-meter--full" : "tp-meter"}>
                  <span className="tp-meter-label">{meter.label}</span>
                  <span className="tp-meter-value">
                    {meter.used} <span className="tp-meter-of">of {meter.limit}</span>
                  </span>
                  <span className="tp-meter-bar" aria-hidden="true">
                    <span style={{ width: `${Math.max(share * 100, meter.used > 0 ? 4 : 0)}%` }} />
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="tp-cards" aria-label="Plans">
        {PLANS.map((plan) => (
          <PlanCard
            key={plan.id}
            plan={plan}
            frequency={frequency}
            state={stateOf(plan)}
            signedIn={signedIn}
            loading={loadingId === plan.id}
            busy={loadingId !== null}
            onChoose={() => choose(plan)}
            onSeeAll={seeAll}
          />
        ))}
      </section>

      <section className="tp-compare" id={compareId} aria-labelledby={`${compareId}-title`}>
        <h2 className="tp-section-title" id={`${compareId}-title`}>
          Compare plans
        </h2>

        {/* Wide: the whole table. */}
        <div className="tp-table-wrap">
          <table className="tp-table">
            <thead>
              <tr>
                <th scope="col" className="tp-table-corner">
                  <span className="tp-visually-hidden">Feature</span>
                </th>
                {PLANS.map((plan) => (
                  <th key={plan.id} scope="col" className={columnClass(plan, currentId, signedIn)}>
                    <span className="tp-col-name">{plan.name}</span>
                    <span className="tp-col-price">
                      {plan.monthly === 0
                        ? "$0"
                        : frequency === "monthly"
                          ? `${money(plan.monthly)}/mo`
                          : `${money(plan.yearly / 12)}/mo`}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            {COMPARE.map((group) => (
              <tbody key={group.group}>
                <tr className="tp-group">
                  <th scope="colgroup" colSpan={PLANS.length + 1}>
                    {group.group}
                  </th>
                </tr>
                {group.rows.map((row) => (
                  <tr key={row.label}>
                    <th scope="row">
                      {row.label}
                      {row.hint && <span className="tp-hint">{row.hint}</span>}
                    </th>
                    {PLANS.map((plan) => (
                      <td key={plan.id} className={columnClass(plan, currentId, signedIn)}>
                        <CellView value={row.values[plan.id]} premiumBadge={row.premiumBadge} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        </div>

        {/* Narrow: one plan at a time. */}
        <div className="tp-compare-narrow">
          <RadioGroup value={focusPlan} onChange={setFocusPlan} className="tp-picker" aria-label="Plan to compare">
            {PLANS.map((plan) => (
              <Radio key={plan.id} value={plan.id} className="tp-picker-option">
                {plan.name}
              </Radio>
            ))}
          </RadioGroup>
          {COMPARE.map((group) => (
            <div key={group.group} className="tp-list">
              <h3 className="tp-list-group">{group.group}</h3>
              <ul>
                {group.rows.map((row) => (
                  <li key={row.label}>
                    <span className="tp-list-label">
                      {row.label}
                      {row.hint && <span className="tp-hint">{row.hint}</span>}
                    </span>
                    <CellView value={row.values[focusPlan]} premiumBadge={row.premiumBadge} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section className="tp-faq" aria-labelledby={`${compareId}-faq`}>
        <h2 className="tp-section-title" id={`${compareId}-faq`}>
          Questions
        </h2>
        {FAQ.map((item) => (
          <details key={item.q}>
            <summary>
              {item.q}
              <ChevronDown aria-hidden="true" className="tp-faq-chevron" />
            </summary>
            <p>{item.a}</p>
          </details>
        ))}
      </section>
    </div>
  );
}

function columnClass(plan: Plan, currentId: string, signedIn: boolean) {
  if (signedIn && plan.id === currentId) return "tp-col tp-col--current";
  return plan.popular ? "tp-col tp-col--popular" : "tp-col";
}

function CellView({ value, premiumBadge }: { value: Cell; premiumBadge?: boolean }) {
  if (value === true) {
    return premiumBadge ? (
      <span className="tp-premium">
        <span className="tp-visually-hidden">Included: </span>
        <IdentityBadge verified size={24} />
        <span className="tp-premium-name" aria-hidden="true">Premium</span>
      </span>
    ) : (
      <span className="tp-yes" role="img" aria-label="Included">
        <Check aria-hidden="true" />
      </span>
    );
  }
  if (value === false) {
    return (
      <span className="tp-no" role="img" aria-label="Not included">
        <Minus aria-hidden="true" />
      </span>
    );
  }
  return <span className="tp-cell">{value}</span>;
}

function PlanCard({
  plan,
  frequency,
  state,
  signedIn,
  loading,
  busy,
  onChoose,
  onSeeAll,
}: {
  plan: Plan;
  frequency: Frequency;
  state: TierState;
  signedIn: boolean;
  loading: boolean;
  busy: boolean;
  onChoose: () => void;
  onSeeAll: () => void;
}) {
  const yearly = frequency === "annually" && plan.monthly > 0;
  const price = yearly ? money(plan.yearly / 12) : money(plan.monthly);
  const billing =
    plan.monthly === 0 ? (
      "No charge"
    ) : yearly ? (
      <>
        {money(plan.yearly)} billed yearly · <strong>save {money(plan.monthly * 12 - plan.yearly)}</strong>
      </>
    ) : (
      "Billed monthly"
    );
  const classes = ["tp-card", plan.popular && state !== "current" ? "tp-card--popular" : "", state === "current" ? "tp-card--current" : ""]
    .filter(Boolean)
    .join(" ");

  let action;
  if (state === "current") {
    action = (
      <button type="button" className="tp-cta tp-cta--current" disabled>
        <Check aria-hidden="true" /> You're on this plan
      </button>
    );
  } else if (state === "free" && !signedIn) {
    action = (
      <Link to={REGISTER_ROUTE} className="tp-cta tp-cta--ghost">
        Start free
      </Link>
    );
  } else if (state === "free") {
    action = (
      <Link to={BILLING_ROUTE} className="tp-cta tp-cta--ghost">
        Change in Plan & billing
      </Link>
    );
  } else {
    const label = !signedIn ? `Choose ${plan.name}` : state === "upgrade" ? `Upgrade to ${plan.name}` : `Switch to ${plan.name}`;
    action = (
      <button
        type="button"
        className={plan.popular ? "tp-cta tp-cta--sunset" : state === "upgrade" ? "tp-cta tp-cta--solid" : "tp-cta tp-cta--ghost"}
        disabled={busy}
        aria-busy={loading || undefined}
        onClick={onChoose}
      >
        {loading ? "One moment…" : label}
      </button>
    );
  }

  return (
    <article className={classes} aria-labelledby={`tp-plan-${plan.id}`}>
      {state === "current" ? (
        <span className="tp-badge tp-badge--current">Your plan</span>
      ) : (
        plan.popular && <span className="tp-badge tp-badge--popular">Most popular</span>
      )}
      <h3 className="tp-name" id={`tp-plan-${plan.id}`}>
        {plan.name}
        {plan.id !== "free" && <IdentityBadge verified size={22} decorative />}
      </h3>
      <p className="tp-tagline">{plan.tagline}</p>
      <p className="tp-price">
        <span className="tp-amount">{price}</span>
        <span className="tp-per">/month</span>
      </p>
      <p className="tp-billing">{billing}</p>
      {action}
      {state === "downgrade" && signedIn && (
        <p className="tp-note">Switches now · unused time is credited to your next invoice</p>
      )}
      <ul className="tp-highlights">
        {plan.highlights.map((item) => {
          const Icon = ICONS[item.icon];
          return (
            <li key={item.icon} className="tp-highlight">
              <span className="tp-highlight-icon" aria-hidden="true">
                <Icon />
              </span>
              <span>
                <b>{item.value}</b> {item.label}
              </span>
            </li>
          );
        })}
      </ul>
      <button type="button" className="tp-see-all" onClick={onSeeAll}>
        See everything in {plan.name} <ChevronDown aria-hidden="true" />
      </button>
    </article>
  );
}
