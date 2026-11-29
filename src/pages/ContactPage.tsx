// Contact, in the home page's style (owner, 2026-11-28): quick answers for
// what people can do themselves, then the inbox that fits, the response
// times, and what helps when you write. The inboxes and response times are
// the owner's own; the quick answers point at screens that exist.

import { buttonClass, cx } from "@/components/copilot/classes";
import { CopyButton } from "@/components/copilot/ui";
import Footer from "@/components/Footer";
import LandingNav from "@/components/landing/LandingNav";
import SectionHead from "@/components/landing/SectionHead";
import { useSwitches } from "@/components/landing/switches";
import { ABOUT_ROUTE, BILLING_ROUTE, FAN_HOME_ROUTE, FORGOT_PASSWORD_ROUTE } from "@/routes";
import {
  ArrowRight,
  Clock,
  CreditCard,
  Flag,
  HeartHandshake,
  KeyRound,
  LifeBuoy,
  Mail,
  Megaphone,
  Scale,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { Link } from "react-router-dom";

type Inbox = { icon: typeof Mail; tone: string; title: string; body: string; email: string };

const INBOXES: Inbox[] = [
  {
    icon: LifeBuoy,
    tone: "bg-mint-3",
    title: "Product support",
    body: "Signing in, links, payments and billing, numbers that don't look right: anything inside thin.ly.",
    email: "support@thin.ly",
  },
  {
    icon: ShieldAlert,
    tone: "bg-coral-2/70",
    title: "Abuse and safety",
    body: "A short link or page that points somewhere harmful, fraudulent or against our rules. Reviewed daily.",
    email: "abuse@thin.ly",
  },
  {
    icon: ShieldCheck,
    tone: "bg-sky-2",
    title: "Privacy and data",
    body: "Data export, deletion, GDPR, CCPA and other privacy requests, or how we handle personal data.",
    email: "privacy@thin.ly",
  },
  {
    icon: Scale,
    tone: "bg-sun-2",
    title: "Legal",
    body: "Takedown notices, subpoenas, intellectual property and licensing.",
    email: "legal@thin.ly",
  },
  {
    icon: Megaphone,
    tone: "bg-lilac-2",
    title: "Press",
    body: "Story leads, interviews, and our logo and brand assets.",
    email: "press@thin.ly",
  },
  {
    icon: HeartHandshake,
    tone: "bg-peach-2",
    title: "Partnerships",
    body: "Partnerships, integrations, and questions before you choose a plan.",
    email: "hello@thin.ly",
  },
];

const ContactPage = () => {
  const on = useSwitches();

  const answers = [
    {
      icon: KeyRound,
      question: "Forgot your password?",
      answer: "Ask for a link to set a new one, and we'll email it to you.",
      action: { to: FORGOT_PASSWORD_ROUTE, label: "Get a reset link" },
    },
    on.support && {
      icon: HeartHandshake,
      question: "Change or cancel a membership you pay for?",
      answer: "Open Following & saved, then Manage on the membership: your card, invoices and cancelling are there.",
      action: { to: FAN_HOME_ROUTE, label: "Your memberships" },
    },
    {
      icon: CreditCard,
      question: "Your plan, card or invoices?",
      answer: "Plan & billing has your plan, the card on file and every invoice.",
      action: { to: BILLING_ROUTE, label: "Plan & billing" },
    },
    {
      icon: Flag,
      question: "Something wrong on a page?",
      answer: "Use Report in the ⋯ menu on the page or the comment. You can block the person there too.",
      action: null,
    },
  ].filter(Boolean) as {
    icon: typeof Mail;
    question: string;
    answer: string;
    action: { to: string; label: string } | null;
  }[];

  return (
    <div className="tly-ui min-h-svh bg-canvas font-sans text-ink dark:bg-zinc-950 dark:text-zinc-100">
      <LandingNav />

      <main>
        {/* ── Hero ───────────────────────────────────────────────────────── */}
        <section className="relative overflow-hidden px-5 pb-10 pt-14 sm:pt-20">
          <div className="pointer-events-none absolute left-1/2 top-[-220px] h-[520px] w-[900px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(124,58,237,0.14),transparent)]" />
          <div className="relative mx-auto max-w-3xl text-center">
            <div className="font-mono text-[11px] uppercase tracking-[0.1em] text-violetBrand dark:text-violetBrand-2">Contact</div>
            <h1 className="mt-4 font-display text-[40px] font-bold leading-[1.04] tracking-[-0.04em] sm:text-[58px]">
              Talk to{" "}
              <span className="bg-gradient-to-r from-violetBrand to-violetBrand-2 bg-clip-text text-transparent">a person</span>.
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-[17px] leading-relaxed text-ink-2 sm:text-[18px] dark:text-zinc-300">
              Email is the fastest way to reach us. We read every message and reply from the address you wrote to, not a no-reply
              queue. Pick the inbox that fits, and the right person sees it first.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <a href="mailto:support@thin.ly" className={buttonClass("primary", "lg")}>
                <Mail className="h-4 w-4" aria-hidden="true" /> Email support
              </a>
              <a href="#answers" className={buttonClass("soft", "lg")}>
                Quick answers
              </a>
            </div>
          </div>
        </section>

        {/* ── Quick answers ──────────────────────────────────────────────── */}
        <section id="answers" className="scroll-mt-20 px-5 py-12">
          <div className="mx-auto max-w-[1140px]">
            <SectionHead eyebrow="Quick answers" title="Faster than an email" lead="A few things you can sort out yourself, right now." />
            <ul className={cx("mt-8 grid gap-3.5 sm:grid-cols-2", answers.length === 4 ? "xl:grid-cols-4" : "xl:grid-cols-3")}>
              {answers.map((item) => (
                <li key={item.question} className="flex flex-col rounded-bento bg-canvas-2 p-6 shadow-bento-sm dark:bg-zinc-900">
                  <item.icon className="h-5 w-5 text-violetBrand dark:text-violetBrand-2" aria-hidden="true" />
                  <h3 className="mt-3 font-display text-[18px] font-bold leading-snug tracking-[-0.015em]">{item.question}</h3>
                  <p className="mt-1.5 flex-1 text-[13.5px] leading-relaxed text-ink-3 dark:text-zinc-400">{item.answer}</p>
                  {item.action && (
                    <Link
                      to={item.action.to}
                      className="mt-4 inline-flex items-center gap-1.5 text-[14px] font-semibold text-violetBrand underline-offset-4 hover:underline dark:text-violetBrand-2"
                    >
                      {item.action.label} <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ── Inboxes ────────────────────────────────────────────────────── */}
        <section id="email" className="scroll-mt-20 px-5 py-12">
          <div className="mx-auto max-w-[1140px]">
            <SectionHead eyebrow="Email us" title="The inbox that fits" lead="Each one goes straight to the people who handle it." />
            <ul className="mt-8 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {INBOXES.map((inbox) => (
                <li key={inbox.email} className="flex flex-col rounded-bento bg-canvas-2 p-6 shadow-bento-sm dark:bg-zinc-900">
                  <span className={cx("flex h-11 w-11 items-center justify-center rounded-2xl text-ink", inbox.tone)}>
                    <inbox.icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h3 className="mt-4 font-display text-[19px] font-bold tracking-[-0.015em]">{inbox.title}</h3>
                  <p className="mt-1.5 flex-1 text-[13.5px] leading-relaxed text-ink-3 dark:text-zinc-400">{inbox.body}</p>
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                    <a
                      href={`mailto:${inbox.email}`}
                      className="font-mono text-[14px] font-semibold text-violetBrand underline-offset-4 hover:underline dark:text-violetBrand-2"
                    >
                      {inbox.email}
                    </a>
                    <CopyButton text={inbox.email} label="Copy" />
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ── Response times ─────────────────────────────────────────────── */}
        <section className="px-5 py-12">
          <div className="mx-auto max-w-[1140px] overflow-hidden rounded-[30px] bg-gradient-to-br from-ink to-[#1f1f28] px-7 py-12 text-canvas-2 sm:px-12">
            <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.1em] text-white/50">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" /> Response times
            </div>
            <h2 className="mt-3 max-w-2xl font-display text-[32px] font-bold leading-[1.08] tracking-[-0.03em] sm:text-[40px]">
              When you'll hear back.
            </h2>
            <ul className="mt-10 grid gap-8 md:grid-cols-3">
              {[
                {
                  title: "Within one business day",
                  body: "We aim to reply to every email within one business day, Monday to Friday. Most product questions are answered the same day.",
                },
                {
                  title: "Within hours for threats",
                  body: "Abuse reports about an active threat are looked at within a few hours, around the clock.",
                },
                {
                  title: "Longer cases, kept in the loop",
                  body: "Legal, privacy or technical investigations can take longer. If we need more than a day, we'll write to say it's in progress.",
                },
              ].map((item) => (
                <li key={item.title}>
                  <h3 className="font-display text-[19px] font-bold tracking-[-0.02em]">{item.title}</h3>
                  <p className="mt-2 text-[14px] leading-relaxed text-white/65">{item.body}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ── Before you write ───────────────────────────────────────────── */}
        <section className="px-5 pb-20 pt-12">
          <div className="mx-auto max-w-[1140px]">
            <SectionHead eyebrow="Before you write" title="What helps us help you" lead="Two things make the answer come faster." />
            <div className="mt-8 grid gap-3.5 md:grid-cols-2">
              <div className="rounded-bento bg-canvas-2 p-6 shadow-bento-sm dark:bg-zinc-900">
                <h3 className="font-display text-[18px] font-bold tracking-[-0.015em]">Say which link or page</h3>
                <p className="mt-1.5 text-[14px] leading-relaxed text-ink-3 dark:text-zinc-400">
                  Include the short link (like{" "}
                  <code className="rounded bg-ink/[0.06] px-1.5 py-0.5 font-mono text-[12.5px] dark:bg-white/10">thin.ly/aB3xY9q</code>) or
                  the @name, and roughly when it happened. It helps us find the right records much faster.
                </p>
              </div>
              <div className="rounded-bento bg-canvas-2 p-6 shadow-bento-sm dark:bg-zinc-900">
                <h3 className="font-display text-[18px] font-bold tracking-[-0.015em]">Have a look around first</h3>
                <p className="mt-1.5 text-[14px] leading-relaxed text-ink-3 dark:text-zinc-400">
                  The{" "}
                  <a href="/blog/" className="font-semibold text-violetBrand underline-offset-4 hover:underline dark:text-violetBrand-2">
                    blog
                  </a>{" "}
                  covers custom domains for short links, QR codes for print and more. New to thin.ly? The{" "}
                  <Link to={ABOUT_ROUTE} className="font-semibold text-violetBrand underline-offset-4 hover:underline dark:text-violetBrand-2">
                    About page
                  </Link>{" "}
                  is a good start.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default ContactPage;
