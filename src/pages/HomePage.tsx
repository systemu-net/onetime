// The public home page.
//
// thin.ly's promise in one screen (owner, 2026-11-28): a personal page that
// pays you. Make it, share it everywhere, and get paid by the people who love
// what you do, whether you're a creator or a café. Campaigns are still here,
// as a way to grow the page rather than the headline.
//
// The page promises only what this server has switched on for every new
// creator (catalog.features): payments, posts and memberships
// (landing/switches.ts).

import { buttonClass, cx } from "@/components/copilot/classes";
import Footer from "@/components/Footer";
import ClaimHandleBox from "@/components/landing/ClaimHandleBox";
import LandingNav from "@/components/landing/LandingNav";
import PagePreview from "@/components/landing/PagePreview";
import SectionHead, { Eyebrow } from "@/components/landing/SectionHead";
import { type Switches, useSwitches } from "@/components/landing/switches";
import TitleSplash from "@/components/landing/TitleSplash";
import { PLANS, SUPPORT_FEES } from "@/components/pricing/plans";
import { PLANS_ROUTE, REGISTER_ROUTE } from "@/routes";
import {
  ArrowRight,
  BadgeCheck,
  Coffee,
  Crown,
  Gauge,
  HandCoins,
  Heart,
  ListChecks,
  PenLine,
  QrCode,
  Share2,
  ShieldCheck,
  Sparkles,
  Users,
  Wallet,
} from "lucide-react";
import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";

type Item = { icon: typeof Sparkles; title: string; body: string };
type Toned = Item & { tone: string };

/** ["a", "b", "c"] → "a, b and c", leaving out what's switched off. */
function listOf(items: (string | false)[], conjunction = "and"): string {
  const kept = items.filter((item): item is string => Boolean(item));
  if (kept.length <= 1) return kept.join("");
  return `${kept.slice(0, -1).join(", ")} ${conjunction} ${kept[kept.length - 1]}`;
}

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

function steps(on: Switches): Toned[] {
  const make: Toned = {
    tone: "bg-lilac",
    icon: PenLine,
    title: "Make your page",
    body: `${on.posts ? "Pick your @name, add a photo, your links and a first post." : "Pick your @name, add a photo and your links."} You edit right on the page, so what you see is what your visitors get.`,
  };
  const share: Toned = {
    tone: "bg-peach",
    icon: Share2,
    title: "Share it everywhere",
    body: `${on.posts ? "One short link for every bio, a QR code for the counter, flyers and merch, and posts that bring people back." : "One short link for every bio, and a QR code for the counter, flyers and merch."} Every click and scan is counted, and bots aren't.`,
  };
  const last: Toned = on.support
    ? {
        tone: "bg-mint",
        icon: HandCoins,
        title: "Get paid",
        body: `${capital(listOf(["tips in a tap", on.members && "monthly memberships with perks", on.posts && "support on a single post"]))}, paid straight into your own Stripe. You see which ${on.posts ? "post or link" : "link"} each supporter came from.`,
      }
    : {
        tone: "bg-mint",
        icon: Users,
        title: "Keep them close",
        body: `${capital(listOf(["followers", on.posts && "likes", on.posts && "comments", on.posts && "saved posts"]))} bring your regulars back, and the numbers show which ${on.posts ? "posts and links" : "links"} work.`,
      };
  return [make, share, last];
}

function waysToEarn(on: Switches): Toned[] {
  const ways: (Toned | false)[] = [
    {
      tone: "bg-peach-2",
      icon: Coffee,
      title: "Tips in a tap",
      body: "Supporters pick an amount and pay with a card, Apple Pay or Google Pay, no account needed. They can leave a message, and you can answer it.",
    },
    on.members && {
      tone: "bg-lilac-2",
      icon: Crown,
      title: "Memberships",
      body: "Tiers with their own perks and members-only posts, billed every month or every year.",
    },
    on.posts && {
      tone: "bg-coral-2/70",
      icon: Heart,
      title: "Support on a post",
      body: "Every post can take support of its own, so a great photo, recipe or song can pay for itself.",
    },
    {
      tone: "bg-sky-2",
      icon: QrCode,
      title: "At the counter, too",
      body: "Make a QR code for your page and put it on the counter, a busker's case or a market stall. Every scan is counted, and people pay the same way.",
    },
  ];
  return ways.filter((way): way is Toned => Boolean(way));
}

function promises(on: Switches): Item[] {
  const real: Item = {
    icon: ShieldCheck,
    title: "Real people only",
    body: "Bots, link scanners and the preview fetchers of chat apps are left out of your link and QR code counts.",
  };
  if (on.support) {
    return [
      { icon: Wallet, title: "Paid straight to you", body: "Money goes into your own Stripe account. thin.ly never holds it." },
      real,
      {
        icon: Coffee,
        title: "No account to tip",
        body: `Supporters pay with a card, Apple Pay or Google Pay.${on.members ? " Only memberships ask them to sign in." : ""}`,
      },
    ];
  }
  return [
    { icon: PenLine, title: "Edit right on the page", body: "No separate editor: change your page where your visitors see it." },
    real,
    { icon: BadgeCheck, title: "Your name, your page", body: "Pick your @name, and use your own domain for short links on a paid plan." },
  ];
}

const HomePage = () => {
  const on = useSwitches();
  const { hash } = useLocation();

  // "How it works" and "Grow" in the header lead here from other pages
  // (/home#how): bring that section into view once the page has drawn.
  useEffect(() => {
    if (!hash) return;
    const timer = window.setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView({ block: "start" }), 60);
    return () => window.clearTimeout(timer);
  }, [hash]);

  const pageThings = listOf(["your links", on.posts && "posts", "photos"]);
  const ways = waysToEarn(on);
  const sources: [string, number, string][] = [
    ["YouTube description", 72, "$340"],
    ["QR code at the counter", 54, "$255"],
    on.posts ? ["Post · “Sunday bake”", 31, "$145"] : ["Instagram bio", 31, "$145"],
    ["Direct", 12, "$55"],
  ];

  return (
    <div className="tly-ui min-h-svh bg-canvas font-sans text-ink dark:bg-zinc-950 dark:text-zinc-100">
      <TitleSplash />
      <LandingNav />

      <main>
        {/* ── Hero ───────────────────────────────────────────────────────── */}
        <section className="relative overflow-hidden px-5 pb-16 pt-12 sm:pt-16">
          <div className="pointer-events-none absolute left-1/2 top-[-220px] h-[520px] w-[900px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(124,58,237,0.16),transparent)]" />
          <div className="pointer-events-none absolute right-[-120px] top-[160px] h-[320px] w-[320px] rounded-full bg-[radial-gradient(closest-side,rgba(183,230,208,0.55),transparent)] dark:opacity-20" />

          <div className="relative mx-auto grid max-w-[1180px] items-center gap-12 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
            <div className="text-center lg:text-left">
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-dashline bg-canvas-2 px-3.5 py-1.5 font-mono text-[11.5px] text-ink-2 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
                <span className="h-1.5 w-1.5 animate-pulse-live rounded-full bg-mint-d" aria-hidden="true" />
                {on.support ? "A personal page that pays you" : "Your personal page"}
              </div>
              <h1 className="font-display text-[42px] font-bold leading-[1.02] tracking-[-0.04em] sm:text-[62px]">
                {on.support ? "Get paid by the people who " : "One page for the people who "}
                <span className="bg-gradient-to-r from-violetBrand to-violetBrand-2 bg-clip-text text-transparent">
                  love what you do.
                </span>
              </h1>
              <p className="mx-auto mt-6 max-w-xl text-[17px] leading-relaxed text-ink-2 sm:text-[19px] lg:mx-0 dark:text-zinc-300">
                {capital(pageThings)} on one page,{" "}
                {on.support
                  ? `with ${listOf(["tips", on.members && "memberships"])} paid in a tap, straight into your own Stripe.`
                  : `with ${listOf(["followers", on.posts && "likes", on.posts && "comments"])} that bring people back.`}{" "}
                For creators, cafés, studios and anyone with regulars.
              </p>
              <ClaimHandleBox />
              <div className="mt-8 flex flex-wrap items-center justify-center gap-3 lg:justify-start">
                <Link to={REGISTER_ROUTE} className={buttonClass("primary", "lg")}>
                  Make my page, free <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link to={PLANS_ROUTE} className={buttonClass("soft", "lg")}>
                  See pricing
                </Link>
              </div>
              <p className="mt-4 text-[13px] text-ink-3 dark:text-zinc-400">
                {on.support
                  ? `Free to start. The fee on supports is ${SUPPORT_FEES.free} and drops to ${SUPPORT_FEES.business} as your plan grows.`
                  : "Free to start. No card needed."}
              </p>
            </div>

            <PagePreview on={on} />
          </div>
        </section>

        {/* ── How it works ───────────────────────────────────────────────── */}
        <section id="how" className="scroll-mt-20 px-5 py-16">
          <div className="mx-auto max-w-[1240px]">
            <SectionHead
              eyebrow="How it works"
              title={on.support ? "From a blank page to your first supporter" : "From a blank page to your regulars"}
              lead="No website to build and nothing to install. Your page is ready the moment you sign up."
            />
            <ol className="mt-10 grid gap-4 md:grid-cols-3">
              {steps(on).map((step, index) => (
                <li key={step.title} className={cx("rounded-bento p-7 text-ink shadow-bento-sm", step.tone)}>
                  <div className="mb-5 flex items-center justify-between">
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/65">
                      <step.icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="font-display text-[44px] font-extrabold leading-none tracking-[-0.04em] text-ink/15">
                      0{index + 1}
                    </span>
                  </div>
                  <h3 className="font-display text-[22px] font-bold leading-tight tracking-[-0.02em]">{step.title}</h3>
                  <p className="mt-2.5 text-[14.5px] leading-relaxed text-ink-2">{step.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ── Ways to earn ───────────────────────────────────────────────── */}
        {on.support && (
          <section id="earn" className="scroll-mt-20 px-5 py-16">
            <div className="mx-auto max-w-[1240px]">
              <SectionHead
                eyebrow="Ways to earn"
                title="Every way your people want to pay you"
                lead="Turn on what fits: a café might only want tips at the counter, a creator might want everything."
              />
              <ul
                className={cx(
                  "mt-10 grid gap-3.5 sm:grid-cols-2",
                  ways.length === 4 ? "lg:grid-cols-4" : ways.length === 3 ? "lg:grid-cols-3" : "lg:grid-cols-2",
                )}
              >
                {ways.map((way) => (
                  <li key={way.title} className="rounded-bento bg-canvas-2 p-6 shadow-bento-sm dark:bg-zinc-900">
                    <span className={cx("flex h-11 w-11 items-center justify-center rounded-2xl text-ink", way.tone)}>
                      <way.icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <h3 className="mt-4 font-display text-[18px] font-bold tracking-[-0.015em]">{way.title}</h3>
                    <p className="mt-1.5 text-[13.5px] leading-relaxed text-ink-3 dark:text-zinc-400">{way.body}</p>
                  </li>
                ))}
              </ul>

              <div className="mt-6 grid items-center gap-8 rounded-[30px] bg-canvas-2 p-7 shadow-bento-sm sm:p-10 lg:grid-cols-2 dark:bg-zinc-900">
                <div>
                  <Eyebrow>Know what earns</Eyebrow>
                  <h3 className="mt-3 font-display text-[28px] font-bold leading-[1.1] tracking-[-0.03em] sm:text-[34px]">
                    See which {on.posts ? "post, link" : "link, QR code"} or campaign each supporter came from.
                  </h3>
                  <p className="mt-4 max-w-xl text-[15.5px] leading-relaxed text-ink-2 dark:text-zinc-300">
                    Visits to your page arrive through tracked links and QR codes, so your earnings come with their
                    source: the video description that works, the flyer that doesn't.
                  </p>
                </div>
                <div className="rounded-bento bg-coral-2 p-7 text-ink shadow-bento">
                  <div className="flex items-center justify-between">
                    <span className="font-display text-[20px] font-bold tracking-[-0.02em]">Where support came from</span>
                    <HandCoins className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <ul className="mt-5 space-y-3.5">
                    {sources.map(([label, width, amount]) => (
                      <li key={label}>
                        <div className="flex items-baseline justify-between gap-3 text-[14px]">
                          <span className="font-semibold">{label}</span>
                          <span className="font-display font-bold">{amount}</span>
                        </div>
                        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/60">
                          <div className="h-full rounded-full bg-ink" style={{ width: `${width}%` }} />
                        </div>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-5 font-mono text-[11px] text-ink-2/70">Illustration with sample figures.</p>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ── The fee ────────────────────────────────────────────────────── */}
        {on.support && (
          <section id="fees" className="scroll-mt-20 px-5 py-16">
            <div className="mx-auto max-w-[1240px]">
              <SectionHead
                eyebrow="The fee"
                title="A fee that drops as you grow"
                lead={`Start free with a ${SUPPORT_FEES.free} fee on ${on.members ? "supports and memberships" : "supports"}. Upgrade and it drops, down to ${SUPPORT_FEES.business} on Business. Stripe's processing fee is separate.`}
              />
              <ul className="mt-10 grid grid-cols-2 gap-3.5 lg:grid-cols-4">
                {PLANS.map((plan) => (
                  <li
                    key={plan.id}
                    className={cx(
                      "rounded-bento p-6 shadow-bento-sm",
                      plan.popular ? "bg-ink text-canvas-2 dark:bg-zinc-800" : "bg-canvas-2 dark:bg-zinc-900",
                    )}
                  >
                    <div className={cx("text-[13.5px] font-semibold", plan.popular ? "text-white/70" : "text-ink-3 dark:text-zinc-400")}>
                      {plan.name}
                    </div>
                    <div className="mt-1 font-display text-[40px] font-bold leading-none tracking-[-0.03em]">{SUPPORT_FEES[plan.id]}</div>
                    <div className={cx("mt-2 text-[13px]", plan.popular ? "text-white/70" : "text-ink-3 dark:text-zinc-400")}>
                      ${plan.monthly} a month
                    </div>
                  </li>
                ))}
              </ul>
              <Link
                to={PLANS_ROUTE}
                className="mt-5 inline-flex items-center gap-1.5 text-[14.5px] font-semibold text-violetBrand underline-offset-4 hover:underline dark:text-violetBrand-2"
              >
                Compare every plan <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </section>
        )}

        {/* ── Grow ───────────────────────────────────────────────────────── */}
        <section id="grow" className="scroll-mt-20 px-5 py-16">
          <div className="mx-auto grid max-w-[1240px] items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
            <div>
              <Eyebrow>When you're ready to grow</Eyebrow>
              <h2 className="mt-3 font-display text-[34px] font-bold leading-[1.08] tracking-[-0.03em] sm:text-[42px]">
                {on.support ? "Turn ad money into supporters, not just clicks." : "Turn ad money into visitors who stay."}
              </h2>
              <p className="mt-4 max-w-xl text-[16px] leading-relaxed text-ink-2 dark:text-zinc-300">
                Tell thin.ly what you can spend. It plans where the money should go, gives every placement a tracked
                link and ready-to-paste copy, sends people to your page, and shows what each dollar brought back.
              </p>
            </div>
            <ul className="grid gap-3 sm:grid-cols-3">
              {[
                { icon: Sparkles, title: "A plan for your budget", body: "Where the money should go, concentrated on a few channels." },
                { icon: ListChecks, title: "A kit for every channel", body: "A tracked link and copy to paste, sending people to your page." },
                {
                  icon: Gauge,
                  title: "What each dollar did",
                  body: on.support
                    ? "Real visitors, cost per visitor and the supporters it brought."
                    : "Real visitors, cost per visitor and what to do next.",
                },
              ].map((point) => (
                <li key={point.title} className="rounded-bento bg-canvas-2 p-5 shadow-bento-sm dark:bg-zinc-900">
                  <point.icon className="h-5 w-5 text-violetBrand dark:text-violetBrand-2" aria-hidden="true" />
                  <div className="mt-3 text-[15px] font-semibold leading-snug">{point.title}</div>
                  <div className="mt-1 text-[13px] leading-relaxed text-ink-3 dark:text-zinc-400">{point.body}</div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ── Promises ───────────────────────────────────────────────────── */}
        <section className="px-5 py-16">
          <div className="mx-auto max-w-[1240px] overflow-hidden rounded-[30px] bg-gradient-to-br from-ink to-[#1f1f28] px-7 py-12 text-canvas-2 sm:px-12">
            <div className="max-w-2xl">
              <div className="font-mono text-[11px] uppercase tracking-[0.1em] text-white/50">Built to be trusted</div>
              <h2 className="mt-3 font-display text-[34px] font-bold leading-[1.08] tracking-[-0.03em] sm:text-[42px]">
                {on.support ? "Your money, your people, real numbers." : "Your page, your people, real numbers."}
              </h2>
            </div>
            <ul className="mt-10 grid gap-8 md:grid-cols-3">
              {promises(on).map((promise) => (
                <li key={promise.title}>
                  <promise.icon className="h-6 w-6 text-mint" aria-hidden="true" />
                  <h3 className="mt-3 font-display text-[20px] font-bold tracking-[-0.02em]">{promise.title}</h3>
                  <p className="mt-2 text-[14.5px] leading-relaxed text-white/65">{promise.body}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ── CTA ────────────────────────────────────────────────────────── */}
        <section className="px-5 pb-20 pt-8">
          <div className="mx-auto max-w-[1240px] rounded-[30px] bg-lilac px-7 py-14 text-center text-ink sm:px-12">
            <h2 className="mx-auto max-w-2xl font-display text-[36px] font-bold leading-[1.06] tracking-[-0.03em] sm:text-[48px]">
              Your page is waiting.
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-[16px] leading-relaxed text-ink-2">
              {on.support
                ? `Free to start, with a ${SUPPORT_FEES.free} fee on supports that drops as your plan grows.`
                : `Free to start. Upgrade when you need more ${listOf(["links", on.members && "membership tiers", "AI-written copy"], "or")}.`}
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link to={REGISTER_ROUTE} className={buttonClass("primary", "lg")}>
                Make my page, free
              </Link>
              <Link to={PLANS_ROUTE} className={buttonClass("soft", "lg", "!border-ink/20 !bg-white/50 !text-ink")}>
                See pricing
              </Link>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default HomePage;
