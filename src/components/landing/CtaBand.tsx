// The closing call to action on the public pages, in the home page's style:
// make your page, or see pricing. It replaced the old "Boost your links
// today" band (2026-11-28). Carries its own `tly-ui font-sans`, like the
// header, for pages that don't use the new styles themselves.
import { buttonClass } from "@/components/copilot/classes";
import { PLANS_ROUTE, REGISTER_ROUTE } from "@/routes";
import { Link } from "react-router-dom";

export default function CtaBand({ showPricing = true }: { showPricing?: boolean }) {
  return (
    <section className="tly-ui px-5 py-16 font-sans">
      <div className="mx-auto max-w-[1240px] rounded-[30px] bg-lilac px-7 py-14 text-center text-ink sm:px-12">
        <h2 className="mx-auto max-w-2xl font-display text-[34px] font-bold leading-[1.06] tracking-[-0.03em] sm:text-[44px]">
          Your page is waiting.
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-[16px] leading-relaxed text-ink-2">
          Free to start, and ready the moment you sign up.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link to={REGISTER_ROUTE} className={buttonClass("primary", "lg")}>
            Make my page, free
          </Link>
          {showPricing && (
            <Link to={PLANS_ROUTE} className={buttonClass("soft", "lg", "!border-ink/20 !bg-white/50 !text-ink")}>
              See pricing
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
