// About thin.ly, told around the personal page (owner, 2026-11-28): one page
// for the people who love what you do, and the ways they can pay you. It
// started as a link shortener; the links and QR codes are still here, as the
// way people find a page. Like the home page, it promises only what this
// server has switched on (landing/switches.ts).

import { buttonClass, cx } from "@/components/copilot/classes";
import Footer from "@/components/Footer";
import CtaBand from "@/components/landing/CtaBand";
import LandingNav from "@/components/landing/LandingNav";
import SectionHead, { Eyebrow } from "@/components/landing/SectionHead";
import { type Switches, useSwitches } from "@/components/landing/switches";
import { SUPPORT_FEES } from "@/components/pricing/plans";
import { CONTACT_ROUTE, FEATURES_ROUTE, PLANS_ROUTE, PRIVACY_ROUTE, REGISTER_ROUTE, TERMS_ROUTE } from "@/routes";
import {
  ArrowRight,
  Coffee,
  Crown,
  Gauge,
  HandCoins,
  Heart,
  Link2,
  Megaphone,
  PenLine,
  ShieldCheck,
  Sparkles,
  Store,
  Wallet,
} from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";

type Item = { icon: typeof Sparkles; title: string; body: string; tone: string };

/** What a thin.ly page holds, leaving out what this server hasn't switched on. */
function pageParts(on: Switches): Item[] {
  const parts: (Item | false)[] = [
    {
      tone: "bg-lilac-2",
      icon: PenLine,
      title: "Your @name page",
      body: "A photo, a cover, a few lines about you and your links, at thin.ly/@yourname. You change it right on the page, the way visitors see it.",
    },
    on.posts && {
      tone: "bg-peach-2",
      icon: Heart,
      title: "Posts people come back for",
      body: "Photos and captions your regulars follow, like, comment on and save.",
    },
    on.support && {
      tone: "bg-mint-3",
      icon: Coffee,
      title: "Tips in a tap",
      body: "Supporters pay with a card, Apple Pay or Google Pay, with no account needed. They can leave a message, and you can answer it.",
    },
    on.support &&
      on.members && {
        tone: "bg-sun-2",
        icon: Crown,
        title: "Memberships",
        body: "Tiers with their own perks and members-only posts, billed every month or every year.",
      },
    {
      tone: "bg-sky-2",
      icon: Link2,
      title: "Links and QR codes",
      body: "Short links and QR codes that bring people to your page, with every click and scan counted and the bots left out.",
    },
    on.support && {
      tone: "bg-coral-2/70",
      icon: Gauge,
      title: "Know what earns",
      body: `Every supporter comes with a source: the ${on.posts ? "post, " : ""}link, QR code or campaign that brought them.`,
    },
  ];
  return parts.filter((part): part is Item => Boolean(part));
}

function promises(on: Switches): { icon: typeof Sparkles; title: string; body: ReactNode }[] {
  const link = "text-white underline underline-offset-2 hover:text-mint";
  return [
    ...(on.support
      ? [
          {
            icon: Wallet,
            title: "Your money is yours",
            body: "Support is paid straight into your own Stripe account. thin.ly never holds it.",
          },
          {
            icon: HandCoins,
            title: "A fee that goes down",
            body: `${SUPPORT_FEES.free} on Free, down to ${SUPPORT_FEES.business} on Business. Stripe's processing fee is separate.`,
          },
        ]
      : []),
    {
      icon: Gauge,
      title: "Numbers you can trust",
      body: "Bots, link scanners and the preview fetchers of chat apps are left out of your counts.",
    },
    {
      icon: ShieldCheck,
      title: "Safe links, data not for sale",
      body: (
        <>
          Every link is checked against Google Safe Browsing. Click data is collected for your analytics and never sold. Read
          the{" "}
          <Link to={PRIVACY_ROUTE} className={link}>
            Privacy Policy
          </Link>{" "}
          and the{" "}
          <Link to={TERMS_ROUTE} className={link}>
            Terms of Service
          </Link>
          .
        </>
      ),
    },
  ];
}

const AboutPage = () => {
  const on = useSwitches();
  const parts = pageParts(on);
  const trust = promises(on);

  return (
    <div className="tly-ui min-h-svh bg-canvas font-sans text-ink dark:bg-zinc-950 dark:text-zinc-100">
      <LandingNav />

      <main>
        {/* ── Why we're here ─────────────────────────────────────────────── */}
        <section className="relative overflow-hidden px-5 pb-12 pt-14 sm:pt-20">
          <div className="pointer-events-none absolute left-1/2 top-[-220px] h-[520px] w-[900px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(124,58,237,0.14),transparent)]" />
          <div className="relative mx-auto max-w-3xl text-center">
            <Eyebrow>About thin.ly</Eyebrow>
            <h1 className="mt-4 font-display text-[40px] font-bold leading-[1.04] tracking-[-0.04em] sm:text-[58px]">
              {on.support ? "We help people get paid by the people who " : "One page for everyone, and the people who "}
              <span className="bg-gradient-to-r from-violetBrand to-violetBrand-2 bg-clip-text text-transparent">love what they do.</span>
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-[18px] leading-relaxed text-ink-2 dark:text-zinc-300">
              thin.ly is a personal page for creators and for businesses with regulars: your links
              {on.posts ? ", posts" : ""} and photos in one place
              {on.support ? `, with ${on.members ? "tips and memberships" : "tips"} paid straight into your own Stripe` : ""}.
            </p>
            <p className="mx-auto mt-4 max-w-2xl text-[16.5px] leading-relaxed text-ink-3 dark:text-zinc-400">
              It started as a link shortener. The short links and QR codes are still here: they're how people find your page,
              and how you know which ones worked.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link to={REGISTER_ROUTE} className={buttonClass("primary", "lg")}>
                Make my page, free <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link to={FEATURES_ROUTE} className={buttonClass("soft", "lg")}>
                Every feature
              </Link>
            </div>
          </div>
        </section>

        {/* ── What we believe ────────────────────────────────────────────── */}
        <section className="px-5 py-12">
          <div className="mx-auto grid max-w-[1100px] gap-4 md:grid-cols-3">
            {[
              {
                tone: "bg-lilac",
                title: "Your people, not an audience to rent",
                body: "Followers come and go with an algorithm. The people who already love what you do are the ones worth building for.",
              },
              {
                tone: "bg-peach",
                title: on.support ? "Thanks you can pay for" : "One place to find you",
                body: on.support
                  ? `${["A coffee", on.members && "a membership", on.posts && "a thank-you for one great post"].filter(Boolean).join(", ")}. Supporting someone should take one tap, not an account and a form.`
                  : "One link for every bio, one QR code for the counter, and everything you do on the other side of it.",
              },
              {
                tone: "bg-mint",
                title: "One page, not ten tools",
                body: `Your page, your links, your ${on.support ? "supporters" : "followers"} and your numbers live together, so nothing needs wiring up and nothing gets lost.`,
              },
            ].map((belief) => (
              <div key={belief.title} className={cx("rounded-bento p-7 text-ink shadow-bento-sm", belief.tone)}>
                <h2 className="font-display text-[22px] font-bold leading-tight tracking-[-0.02em]">{belief.title}</h2>
                <p className="mt-2.5 text-[14.5px] leading-relaxed text-ink-2">{belief.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ── What's on a page ───────────────────────────────────────────── */}
        <section className="px-5 py-12">
          <div className="mx-auto max-w-[1100px]">
            <SectionHead
              eyebrow="What you get"
              title="What's on a thin.ly page"
              lead="Free to start. Turn on what fits and leave the rest."
            />
            <ul
              className={cx(
                "mt-10 grid gap-3.5 sm:grid-cols-2",
                // Even rows: two or four cards sit two by two, the rest three across.
                parts.length === 2 || parts.length === 4 ? "lg:grid-cols-2" : "lg:grid-cols-3",
              )}
            >
              {parts.map((part) => (
                <li key={part.title} className="rounded-bento bg-canvas-2 p-6 shadow-bento-sm dark:bg-zinc-900">
                  <span className={cx("flex h-11 w-11 items-center justify-center rounded-2xl text-ink", part.tone)}>
                    <part.icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h3 className="mt-4 font-display text-[18px] font-bold tracking-[-0.015em]">{part.title}</h3>
                  <p className="mt-1.5 text-[13.5px] leading-relaxed text-ink-3 dark:text-zinc-400">{part.body}</p>
                </li>
              ))}
            </ul>
            <p className="mt-6 flex items-start gap-2.5 text-[14.5px] leading-relaxed text-ink-2 dark:text-zinc-300">
              <Megaphone className="mt-0.5 h-4 w-4 shrink-0 text-violetBrand dark:text-violetBrand-2" aria-hidden="true" />
              <span>
                When you're ready to spend on ads, thin.ly plans the campaign, sends people to your page and shows what each
                dollar brought back.
              </span>
            </p>
          </div>
        </section>

        {/* ── Who it's for ───────────────────────────────────────────────── */}
        <section className="px-5 py-12">
          <div className="mx-auto max-w-[1100px]">
            <SectionHead
              eyebrow="Who it's for"
              title="Anyone with people who'd back them"
              lead="If someone has ever asked how they can support you, thin.ly is for you."
            />
            <div className="mt-10 grid gap-4 md:grid-cols-2">
              <div className="rounded-bento bg-canvas-2 p-7 shadow-bento-sm dark:bg-zinc-900">
                <Sparkles className="h-6 w-6 text-violetBrand dark:text-violetBrand-2" aria-hidden="true" />
                <h3 className="mt-3 font-display text-[22px] font-bold tracking-[-0.02em]">Creators</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-ink-2 dark:text-zinc-300">
                  Artists, writers, musicians, streamers, coaches and makers: one page for everything you make, and a way for the
                  people who enjoy it to keep you making it.
                </p>
              </div>
              <div className="rounded-bento bg-canvas-2 p-7 shadow-bento-sm dark:bg-zinc-900">
                <Store className="h-6 w-6 text-violetBrand dark:text-violetBrand-2" aria-hidden="true" />
                <h3 className="mt-3 font-display text-[22px] font-bold tracking-[-0.02em]">Businesses with regulars</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-ink-2 dark:text-zinc-300">
                  Cafés, bakeries, studios, salons and market stalls: a page your regulars can follow, and a QR code on the counter
                  {on.support ? " for the ones who want to say thanks" : " that brings them to it"}.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ── What we promise ────────────────────────────────────────────── */}
        <section className="px-5 py-12">
          <div className="mx-auto max-w-[1100px] overflow-hidden rounded-[30px] bg-gradient-to-br from-ink to-[#1f1f28] px-7 py-12 text-canvas-2 sm:px-12">
            <div className="font-mono text-[11px] uppercase tracking-[0.1em] text-white/50">What we promise</div>
            <h2 className="mt-3 max-w-2xl font-display text-[32px] font-bold leading-[1.08] tracking-[-0.03em] sm:text-[40px]">
              Built to be trusted with your people{on.support ? " and your money" : ""}.
            </h2>
            <ul className={cx("mt-10 grid gap-8 sm:grid-cols-2", trust.length === 4 && "lg:grid-cols-4")}>
              {trust.map((item) => (
                <li key={item.title}>
                  <item.icon className="h-6 w-6 text-mint" aria-hidden="true" />
                  <h3 className="mt-3 font-display text-[19px] font-bold tracking-[-0.02em]">{item.title}</h3>
                  <p className="mt-2 text-[14px] leading-relaxed text-white/65">{item.body}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ── Where to go next ───────────────────────────────────────────── */}
        <section className="px-5 py-12">
          <div className="mx-auto max-w-[1100px]">
            <SectionHead eyebrow="Where to go next" title="Have a look around" lead="Or skip straight to making your page." />
            <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { to: REGISTER_ROUTE, title: "Make your page", body: "Free, and ready the moment you sign up." },
                { to: PLANS_ROUTE, title: "See pricing", body: "What each plan includes, and the fee on each." },
                { to: FEATURES_ROUTE, title: "Every feature", body: "Everything a page can do, in one list." },
                { to: CONTACT_ROUTE, title: "Talk to us", body: "Questions, ideas or trouble? Send us a note." },
              ].map((next) => (
                <li key={next.title}>
                  <Link
                    to={next.to}
                    className="group flex h-full flex-col rounded-bento bg-canvas-2 p-5 shadow-bento-sm transition hover:-translate-y-0.5 hover:shadow-bento dark:bg-zinc-900"
                  >
                    <span className="flex items-center justify-between gap-2 font-display text-[17px] font-bold tracking-[-0.015em]">
                      {next.title}
                      <ArrowRight className="h-4 w-4 text-ink-4 transition group-hover:translate-x-0.5 group-hover:text-ink dark:group-hover:text-white" aria-hidden="true" />
                    </span>
                    <span className="mt-1 text-[13.5px] leading-relaxed text-ink-3 dark:text-zinc-400">{next.body}</span>
                  </Link>
                </li>
              ))}
            </ul>
            <p className="mt-6 text-[14px] text-ink-3 dark:text-zinc-400">
              Or read the{" "}
              <a href="/blog/" className="font-semibold text-violetBrand underline-offset-4 hover:underline dark:text-violetBrand-2">
                blog
              </a>
              .
            </p>
          </div>
        </section>
      </main>

      <CtaBand />
      <Footer />
    </div>
  );
};

export default AboutPage;
