// Where the Support card goes, before it's taking payments: only the page's
// owner sees this, with the way to set it up. Visitors see nothing here.
import { EARNINGS_ROUTE } from "@/routes";
import { ArrowRight } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";

export default function SupportPlaceholder({
  emoji = "☕",
  title = "Let people support you",
  body,
  action,
}: {
  emoji?: string;
  title?: string;
  body?: ReactNode;
  /** Replaces "Set up payments". */
  action?: ReactNode;
}) {
  return (
    <section id="support" data-owner className="tly-ui w-full scroll-mt-24 font-sans text-ink">
      <div className="rounded-[22px] border border-dashed border-ink/20 bg-white/70 p-6">
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-coral-2 text-[22px]" aria-hidden="true">
          {emoji}
        </span>
        <h2 className="mt-3 font-display text-[20px] font-bold tracking-[-0.02em]">{title}</h2>
        <p className="mt-1.5 text-[13.5px] leading-relaxed text-ink-3">
          {body ?? "A Support card goes here: visitors chip in with a tap, paid straight into your own Stripe account."}
        </p>
        <div className="mt-4">
          {action ?? (
            <Link
              to={EARNINGS_ROUTE}
              className="inline-flex items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-[13.5px] font-semibold text-white hover:bg-ink-2"
            >
              Set up payments <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          )}
        </div>
        <p className="mt-3 text-[12px] text-ink-4">Only you see this. Visitors see nothing here until it's set up.</p>
      </div>
    </section>
  );
}
