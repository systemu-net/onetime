// The features page: everything thin.ly does today, grouped by job, in the
// home page's style (owner, 2026-11-28). Only what works is listed — each
// item was checked against the code — and what this server hasn't switched
// on for every new creator (payments, posts, memberships; landing/switches.ts)
// or has no listing for (the browser extension) is left out, not promised.
// Items that need a paid plan say so.

import { fetchCatalog } from "@/apis/copilot";
import { cx } from "@/components/copilot/classes";
import SectionHead from "@/components/landing/SectionHead";
import { type Switches, useSwitches } from "@/components/landing/switches";
import { SUPPORT_FEES } from "@/components/pricing/plans";
import { PLANS_ROUTE } from "@/routes";
import {
  BarChart3,
  Bot,
  Camera,
  ChartLine,
  Check,
  CircleUserRound,
  Coffee,
  Crown,
  Gauge,
  Heart,
  Images,
  Link2,
  ListChecks,
  Lock,
  Megaphone,
  MessageCircle,
  MousePointerClick,
  Puzzle,
  QrCode,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Split,
  Target,
  Terminal,
  Users,
  Wallet,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

type Line = string | { text: string; paid: true };
type Card = { icon: typeof Check; tone: string; title: string; lines: (Line | false)[] };
type Section = { id: string; nav: string; eyebrow: string; title: string; lead: string; cards: (Card | false)[] };

const paid = (text: string): Line => ({ text, paid: true });

function sections(on: Switches, extensionUrl: string | null): Section[] {
  const all: (Section | false)[] = [
    {
      id: "page",
      nav: "Your page",
      eyebrow: "Your page",
      title: "A page that's yours",
      lead: "One address for everything you do, made and changed right where people see it.",
      cards: [
        {
          icon: CircleUserRound,
          tone: "bg-lilac-2",
          title: "Your @name page",
          lines: [
            "A photo, a cover and a few lines about you",
            "Your website, location and social links",
            "Your own colour across the page",
            "Edit right on the page, then check it with Preview",
            "Keep it private until you're ready",
            paid("A blue Premium badge (not identity verification)"),
          ],
        },
        on.posts && {
          icon: Images,
          tone: "bg-peach-2",
          title: "Posts",
          lines: [
            "Photos with captions, one or several to a post",
            "Pin your best posts to the top",
            "Schedule posts for later and see them on a calendar",
            "Highlights: sets of posts above your tabs",
            on.members && "Members-only posts",
            "A QR code and a share picture for every post",
            "AI captions when you want one, and free alt text for your photos",
          ],
        },
        {
          icon: Users,
          tone: "bg-mint-3",
          title: "Your people",
          lines: [
            on.posts ? "Follows, likes, comments with replies, and saves" : "A follow button on your page",
            "A follower count you can hide",
            `A bell for new followers${on.posts ? ", likes, comments and replies" : ""}`,
            on.posts && "An email when someone comments, at most one an hour",
            on.posts && "A Following feed and a Saved list for the people who follow you",
          ],
        },
      ],
    },
    on.support && {
      id: "earn",
      nav: "Earn",
      eyebrow: "Earn",
      title: "Every way to get paid",
      lead: `Money goes straight into your own Stripe account. thin.ly's fee is ${SUPPORT_FEES.free} on Free and drops to ${SUPPORT_FEES.business} on Business; Stripe's processing fee is separate.`,
      cards: [
        {
          icon: Coffee,
          tone: "bg-peach-2",
          title: "Tips",
          lines: [
            "Your own unit and emoji: a coffee, a slice, a song",
            "Suggested amounts, or any amount people choose",
            "A goal with a progress bar",
            "Messages from supporters, and your replies",
            "A wall of recent supporters, or none if you'd rather",
            "Card, Apple Pay or Google Pay, with no account needed",
          ],
        },
        on.members && {
          icon: Crown,
          tone: "bg-lilac-2",
          title: "Memberships",
          lines: [
            "Tiers with their own perks, monthly or yearly",
            "A welcome note for new members",
            on.posts && "Members-only posts, and an email to members when you post",
            "Monthly support without tiers, for people who just want to give",
            "Members change their card or cancel on their own",
          ],
        },
        on.posts && {
          icon: Heart,
          tone: "bg-coral-2/70",
          title: "Support on a post",
          lines: ["A support button on every post", "See which posts earn, and how much"],
        },
        {
          icon: Wallet,
          tone: "bg-mint-3",
          title: "Earnings",
          lines: [
            "Every support and payment in one place",
            `Where each supporter came from: ${on.posts ? "a post, " : ""}a link, a QR code or a campaign`,
            `A fee that drops as your plan grows: ${[SUPPORT_FEES.free, SUPPORT_FEES.creator, SUPPORT_FEES.influencer, SUPPORT_FEES.business].join(", ")}`,
          ],
        },
      ],
    },
    {
      id: "share",
      nav: "Share",
      eyebrow: "Share and get found",
      title: "Bring people to your page",
      lead: "Short links and QR codes for every place you show up, and search that helps new people find you.",
      cards: [
        {
          icon: Link2,
          tone: "bg-sky-2",
          title: "Short links",
          lines: [
            "Short links for anything, with a title you choose",
            "Search all your links",
            "Link groups to keep them together, as many as you like",
            paid("Your own domain for links, like go.yourbrand.com"),
          ],
        },
        {
          icon: QrCode,
          tone: "bg-sun-2",
          title: "QR codes",
          lines: [
            "A QR code for any link, with every scan counted",
            on.posts ? "A ready-made QR code for your page and for every post" : "A ready-made QR code for your page",
          ],
        },
        {
          icon: Search,
          tone: "bg-lilac-2",
          title: "Discovery",
          lines: [
            "People can find you by name or @handle",
            on.posts && "#tags in your captions get their own pages",
            on.posts && "@names in captions link to their pages",
          ],
        },
      ],
    },
    {
      id: "controls",
      nav: "Link controls",
      eyebrow: "Link controls",
      title: "Links that do what you say",
      lead: "Change a link after it's printed, and decide what happens when.",
      cards: [
        {
          icon: SlidersHorizontal,
          tone: "bg-peach-2",
          title: "Controls",
          lines: [
            "Pause and resume a link, or every link at once",
            "Change where a link goes, with a history of every change",
            "Start and end dates",
            "Stop after a set number of clicks",
            "Somewhere else to send people while a link is paused or over",
          ],
        },
        {
          icon: Split,
          tone: "bg-mint-3",
          title: "Routing rules",
          lines: [
            "Send visitors to different places by country",
            "…or by device, time of day, or the site they came from",
            "Split traffic between two pages for an A/B test",
          ],
        },
      ],
    },
    {
      id: "grow",
      nav: "Campaigns",
      eyebrow: "Campaigns",
      title: "Spend on ads and see what it brought back",
      lead: "Tell thin.ly your goal and what you can spend. It plans, equips and judges the campaign; you run the ads.",
      cards: [
        {
          icon: Megaphone,
          tone: "bg-lilac-2",
          title: "A plan for your budget",
          lines: [
            "Picks the channels for your audience and splits the money",
            "From $300 up, holds back a reserve for whatever works best",
            "Reads your page to fill in the brief",
          ],
        },
        {
          icon: ListChecks,
          tone: "bg-peach-2",
          title: "Launch kits",
          lines: [
            "A tracked link for every placement",
            "Ad copy written by AI to each platform's limits",
            "Targeting to start with, and the setup steps in order",
          ],
        },
        {
          icon: Gauge,
          tone: "bg-mint-3",
          title: "Results",
          lines: [
            "Real visitors, with bots left out",
            "Cost per visitor and per conversion",
            "Budget pacing, and a working, watch or cut verdict per channel",
            "An AI debrief when it's done",
          ],
        },
        {
          icon: Target,
          tone: "bg-sky-2",
          title: "Conversions and pixels",
          lines: [
            `A snippet for your site, or a call from your server, ties ${on.support ? "signups, sales and supports" : "signups and sales"} to the link that brought them`,
            "Retargeting pixels for Meta, Google, LinkedIn, TikTok and X",
            "Consent settings for visitors in the EU, UK and Switzerland",
          ],
        },
      ],
    },
    {
      id: "numbers",
      nav: "Numbers",
      eyebrow: "Numbers",
      title: "Numbers you can trust",
      lead: "Every count is people: bots, link scanners and chat-app preview fetchers never get in.",
      cards: [
        {
          icon: ChartLine,
          tone: "bg-sky-2",
          title: "Clicks and scans",
          lines: [
            "Every click and scan, with country and the site it came from",
            paid("City and device for each click and scan"),
            "History kept for 7 days on Free, up to 6 months on Business",
          ],
        },
        on.posts && {
          icon: MousePointerClick,
          tone: "bg-peach-2",
          title: "Post numbers",
          lines: [`Views, link clicks${on.support ? ", supporters and money" : ""} for every post`],
        },
        {
          icon: BarChart3,
          tone: "bg-mint-3",
          title: "Statistics",
          lines: ["Today's plan, your numbers at a glance and your best links, in one screen"],
        },
      ],
    },
    {
      id: "safety",
      nav: "Safety",
      eyebrow: "Safety",
      title: "Safe by default",
      lead: "For you, your visitors and the people who pay you.",
      cards: [
        {
          icon: ShieldCheck,
          tone: "bg-mint-3",
          title: "Safe links",
          lines: [
            "Every link checked against Google Safe Browsing",
            "A warning page instead of a link that turns unsafe",
            "An email to you when that happens",
          ],
        },
        {
          icon: Camera,
          tone: "bg-lilac-2",
          title: "Safe photos",
          lines: ["Photos are checked automatically before they appear", "Anything unclear waits for a person to look"],
        },
        on.posts && {
          icon: MessageCircle,
          tone: "bg-peach-2",
          title: "Your comments, your rules",
          lines: [
            "Hold comments with words you choose for your review",
            "Hold common offensive words too",
            "Remove any comment, and block people",
            "Report anything that breaks the rules",
          ],
        },
        {
          icon: Lock,
          tone: "bg-sky-2",
          title: "Privacy",
          lines: [
            "A private page until you're ready",
            "A follower count you can hide",
            on.support && "Supporters can keep their support private",
            "Click data is never sold",
          ],
        },
      ],
    },
    {
      id: "developers",
      nav: "Developers",
      eyebrow: "For developers and AI agents",
      title: "Use it from your own tools",
      lead: "The same thin.ly, over an API and an MCP server, with keys you control.",
      cards: [
        {
          icon: Terminal,
          tone: "bg-sky-2",
          title: "REST API",
          lines: [
            "Links, QR codes, campaigns and reports over JSON",
            "Read-only keys for reporting",
            "1 API key on Free, up to 50 on Business",
          ],
        },
        {
          icon: Bot,
          tone: "bg-lilac-2",
          title: "MCP server",
          lines: [
            `Let Claude or another agent shorten links, plan and launch campaigns and read reports${on.posts ? ", and schedule posts" : ""}`,
            "A read-only key can look but not change",
          ],
        },
        Boolean(extensionUrl) && {
          icon: Puzzle,
          tone: "bg-peach-2",
          title: "Browser extension",
          lines: ["Shorten the page you're on, straight into a campaign"],
        },
      ],
    },
  ];
  return all.filter((section): section is Section => Boolean(section));
}

const GRID: Record<number, string> = {
  1: "max-w-xl",
  2: "lg:grid-cols-2",
  3: "lg:grid-cols-3",
  4: "lg:grid-cols-2 xl:grid-cols-4",
};

export default function Features() {
  const on = useSwitches();
  const [extensionUrl, setExtensionUrl] = useState<string | null>(null);

  // The extension is only mentioned once there is a store listing to install it from.
  useEffect(() => {
    fetchCatalog()
      .then((catalog) => setExtensionUrl(catalog.features?.extension_url || null))
      .catch(() => setExtensionUrl(null));
  }, []);

  const list = sections(on, extensionUrl);

  return (
    <main>
      {/* ── Hero ─────────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden px-5 pb-10 pt-14 sm:pt-20">
        <div className="pointer-events-none absolute left-1/2 top-[-220px] h-[520px] w-[900px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(124,58,237,0.14),transparent)]" />
        <div className="relative mx-auto max-w-3xl text-center">
          <div className="font-mono text-[11px] uppercase tracking-[0.1em] text-violetBrand dark:text-violetBrand-2">Features</div>
          <h1 className="mt-4 font-display text-[40px] font-bold leading-[1.04] tracking-[-0.04em] sm:text-[58px]">
            Everything{" "}
            <span className="bg-gradient-to-r from-violetBrand to-violetBrand-2 bg-clip-text text-transparent">your page</span> can
            do.
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-[17px] leading-relaxed text-ink-2 sm:text-[18px] dark:text-zinc-300">
            Everything here works today. A few things need a paid plan; they say so, and{" "}
            <Link to={PLANS_ROUTE} className="font-semibold text-violetBrand underline-offset-4 hover:underline dark:text-violetBrand-2">
              the plans page
            </Link>{" "}
            has the details.
          </p>
        </div>
        <nav aria-label="Feature groups" className="relative mx-auto mt-8 flex max-w-4xl flex-wrap justify-center gap-2">
          {list.map((section) => (
            <a
              key={section.id}
              href={`#${section.id}`}
              className="rounded-full border border-dashline bg-canvas-2 px-3.5 py-1.5 text-[13px] font-medium text-ink-2 transition hover:border-ink/40 hover:text-ink dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:text-white"
            >
              {section.nav}
            </a>
          ))}
        </nav>
      </section>

      {/* ── The groups ───────────────────────────────────────────────────── */}
      {list.map((section) => {
        const cards = section.cards.filter((card): card is Card => Boolean(card));
        return (
          <section key={section.id} id={section.id} className="scroll-mt-20 px-5 py-12">
            <div className="mx-auto max-w-[1240px]">
              <SectionHead eyebrow={section.eyebrow} title={section.title} lead={section.lead} />
              <ul className={cx("mt-8 grid gap-3.5 sm:grid-cols-2", GRID[cards.length] ?? GRID[3])}>
                {cards.map((card) => (
                  <li key={card.title} className="rounded-bento bg-canvas-2 p-6 shadow-bento-sm dark:bg-zinc-900">
                    <span className={cx("flex h-11 w-11 items-center justify-center rounded-2xl text-ink", card.tone)}>
                      <card.icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <h3 className="mt-4 font-display text-[19px] font-bold tracking-[-0.015em]">{card.title}</h3>
                    <ul className="mt-3 space-y-2">
                      {card.lines
                        .filter((line): line is Line => Boolean(line))
                        .map((line) => {
                          const text = typeof line === "string" ? line : line.text;
                          return (
                            <li key={text} className="flex gap-2 text-[13.5px] leading-relaxed text-ink-2 dark:text-zinc-300">
                              <Check className="mt-1 h-3.5 w-3.5 shrink-0 text-mint-d dark:text-mint" aria-hidden="true" />
                              <span>
                                {text}
                                {typeof line !== "string" && (
                                  <span className="ml-1.5 inline-block rounded-full bg-lilac-2 px-2 py-px align-[1px] text-[10.5px] font-semibold text-lilac-d dark:bg-violetBrand/20 dark:text-lilac">
                                    Paid plans
                                  </span>
                                )}
                              </span>
                            </li>
                          );
                        })}
                    </ul>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        );
      })}
    </main>
  );
}
