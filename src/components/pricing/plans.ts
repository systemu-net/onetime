// The plans, as the plans page shows them (Pricing.tsx). The numbers mirror
// the backend: PlanEntitlements in thin.ly (AI copy runs, pixels, API keys,
// days of data, own domains, membership tiers, scheduled posts, the fee on
// supports) and the Plan model (links, QR codes, campaigns; only guided
// campaigns count, link groups have no cap). Change them together.
//
// The personal page leads (owner, 2026-11-28): the fee on supports and the
// membership tiers come first. Landing pages aren't sold any more, so they
// aren't listed; the Plan model keeps their limits for accounts that have one.

export type PlanId = "free" | "creator" | "influencer" | "business";

/** true: included · false: not included · text: how much. */
export type Cell = string | boolean;

export type Highlight = { icon: "fee" | "members" | "links" | "ai"; value: string; label: string };

/** thin.ly's fee on supports and memberships (PlanEntitlements). Stripe's processing fee is separate. */
export const SUPPORT_FEES: Record<PlanId, string> = { free: "5%", creator: "3%", influencer: "2%", business: "0%" };

export type Plan = {
  id: PlanId;
  name: string;
  /** Who it's for, in a line. */
  tagline: string;
  /**
   * Dollars. Yearly is twelve months at the monthly price rounded down to
   * whole dollars ($7, $24, $82 a month): a little more than two months free.
   * Stripe's yearly prices (creator_year…) and PlanCatalog must match.
   */
  monthly: number;
  yearly: number;
  highlights: Highlight[];
  popular?: boolean;
};

export const PLAN_ORDER: PlanId[] = ["free", "creator", "influencer", "business"];

export const PLANS: Plan[] = [
  {
    id: "free",
    name: "Free",
    tagline: "Everything you need to start: your page, support and your first links.",
    monthly: 0,
    yearly: 0,
    highlights: [
      { icon: "fee", value: SUPPORT_FEES.free, label: "fee on supports" },
      { icon: "members", value: "1", label: "membership tier" },
      { icon: "links", value: "50", label: "links a month" },
      { icon: "ai", value: "30", label: "AI copy runs a month" },
    ],
  },
  {
    id: "creator",
    name: "Creator",
    tagline: "For creators growing a page and an audience.",
    monthly: 9,
    yearly: 84,
    popular: true,
    highlights: [
      { icon: "fee", value: SUPPORT_FEES.creator, label: "fee on supports" },
      { icon: "members", value: "3", label: "membership tiers" },
      { icon: "links", value: "300", label: "links a month" },
      { icon: "ai", value: "100", label: "AI copy runs a month" },
    ],
  },
  {
    id: "influencer",
    name: "Influencer",
    tagline: "For full-time creators and growing brands.",
    monthly: 29,
    yearly: 288,
    highlights: [
      { icon: "fee", value: SUPPORT_FEES.influencer, label: "fee on supports" },
      { icon: "members", value: "10", label: "membership tiers" },
      { icon: "links", value: "1,000", label: "links a month" },
      { icon: "ai", value: "300", label: "AI copy runs a month" },
    ],
  },
  {
    id: "business",
    name: "Business",
    tagline: "For businesses and big creators: no thin.ly fee, the API and priority support.",
    monthly: 99,
    yearly: 984,
    highlights: [
      { icon: "fee", value: SUPPORT_FEES.business, label: "fee on supports" },
      { icon: "members", value: "Unlimited", label: "membership tiers" },
      { icon: "links", value: "3,000", label: "links a month" },
      { icon: "ai", value: "1,000", label: "AI copy runs a month" },
    ],
  },
];

export type CompareRow = { label: string; hint?: string; premiumBadge?: boolean; values: Record<PlanId, Cell> };
export type CompareGroup = { group: string; rows: CompareRow[] };

const all = (value: Cell): Record<PlanId, Cell> => ({ free: value, creator: value, influencer: value, business: value });
const paid = { free: false, creator: true, influencer: true, business: true };

export const COMPARE: CompareGroup[] = [
  {
    group: "Your page",
    rows: [
      {
        label: "thin.ly fee on supports and memberships",
        hint: "Stripe's processing fee is separate",
        values: SUPPORT_FEES,
      },
      { label: "Membership tiers", values: { free: "1", creator: "3", influencer: "10", business: "Unlimited" } },
      {
        label: "Scheduled posts",
        values: { free: "10 at a time", creator: "Unlimited", influencer: "Unlimited", business: "Unlimited" },
      },
      {
        label: "Premium profile badge",
        hint: "A blue check marks Premium, not identity verification. The gold check is reserved for verified organizations.",
        premiumBadge: true,
        values: paid,
      },
    ],
  },
  {
    group: "Links & QR codes",
    rows: [
      { label: "Short links a month", values: { free: "50", creator: "300", influencer: "1,000", business: "3,000" } },
      { label: "QR codes a month", values: { free: "50", creator: "300", influencer: "1,000", business: "3,000" } },
      {
        label: "Your own domain for links",
        hint: "Like go.yourbrand.com",
        values: { free: false, creator: "1", influencer: "3", business: "10" },
      },
      { label: "Google Safe Browsing check on every link", values: all(true) },
    ],
  },
  {
    group: "Campaigns & AI",
    rows: [
      {
        label: "Campaigns",
        hint: "Each one you launch with a goal and a budget",
        values: { free: "3", creator: "10", influencer: "30", business: "100" },
      },
      { label: "Link groups", hint: "Folders for your links. They don't count as campaigns", values: all("Unlimited") },
      { label: "Guided campaigns: plan, launch kits and budget pacing", values: all(true) },
      {
        label: "AI copy runs a month",
        hint: "Campaign copy, debriefs and post captions",
        values: { free: "30", creator: "100", influencer: "300", business: "1,000" },
      },
      { label: "Retargeting pixels", values: { free: "1", creator: "3", influencer: "10", business: "50" } },
    ],
  },
  {
    group: "Data",
    rows: [
      {
        label: "Click & scan history",
        values: { free: "7 days", creator: "30 days", influencer: "90 days", business: "6 months" },
      },
      { label: "City and device for each click & scan", values: paid },
      { label: "Post-click analytics: what people do after they click", values: paid },
    ],
  },
  {
    group: "Developers & support",
    rows: [
      { label: "API keys for the API and MCP server", values: { free: "1", creator: "3", influencer: "10", business: "50" } },
      { label: "Priority support", values: { free: false, creator: false, influencer: false, business: true } },
    ],
  },
];

export const FAQ: { q: string; a: string }[] = [
  {
    q: "How do supporters pay me?",
    a: "With a card, Apple Pay or Google Pay, straight into your own Stripe account. thin.ly takes the fee shown for your plan, and Stripe's processing fee is separate.",
  },
  {
    q: "What counts as an AI copy run?",
    a: "Each piece of writing the AI does for you: a campaign's copy and strategy, a campaign debrief, or a caption for a post. Alt text for your photos is free and doesn't count. Runs start fresh each month.",
  },
  {
    q: "What counts as a campaign?",
    a: "Each campaign you launch with a goal and a budget counts toward your plan until you delete it. Link groups, which just keep your links together, don't count, and you can make as many as you like.",
  },
  {
    q: "Can I change plans later?",
    a: "Yes. An upgrade starts right away. Moving to a smaller plan switches straight away too, and the unused time is credited to your next invoice.",
  },
  {
    q: "How does yearly billing work?",
    a: "You pay once a year, and the yearly price works out to $7, $24 or $82 a month: a little more than two months free compared with paying monthly.",
  },
];
