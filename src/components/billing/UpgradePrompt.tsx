// The window that opens when a customer runs into a plan limit anywhere in the
// app: what they used up, when it frees up on its own, and the plan that
// covers it — monthly, or yearly with two months free.

import { Btn, BtnLink, Modal } from "@/components/copilot/ui";
import { PLANS_ROUTE } from "@/routes";
import { money } from "@/utils/money";
import { PLAN_LIMIT_EVENT, type PlanLimit } from "@/utils/planLimit";
import { useEffect, useState } from "react";

export default function UpgradePrompt() {
  const [limit, setLimit] = useState<PlanLimit | null>(null);

  useEffect(() => {
    const show = (event: Event) => setLimit((event as CustomEvent<PlanLimit>).detail);
    window.addEventListener(PLAN_LIMIT_EVENT, show);
    return () => window.removeEventListener(PLAN_LIMIT_EVENT, show);
  }, []);

  const suggestion = limit?.suggestion;

  return (
    <Modal
      open={limit !== null}
      onClose={() => setLimit(null)}
      title="You've reached your plan's limit"
      footer={
        <>
          <Btn variant="ghost" onClick={() => setLimit(null)}>
            Not now
          </Btn>
          <BtnLink to={PLANS_ROUTE} variant="brand">
            {suggestion ? `Get ${suggestion.label}` : "See plans"}
          </BtnLink>
        </>
      }
    >
      <p className="text-[14.5px] leading-relaxed text-ink-2 dark:text-zinc-300">{limit?.error}</p>
      {suggestion && (
        <div className="mt-4 rounded-2xl border border-dashline bg-canvas p-4 dark:border-zinc-800 dark:bg-zinc-950">
          <div className="font-display text-[17px] font-bold tracking-[-0.01em]">{suggestion.label}</div>
          <div className="mt-0.5 text-[13.5px] text-ink-3 dark:text-zinc-400">{suggestion.allowance}</div>
          <div className="mt-2 text-[14px]">
            <strong>{money(suggestion.month_cents)}</strong> a month, or <strong>{money(suggestion.year_cents)}</strong> a year
            <span className="text-ink-3 dark:text-zinc-400"> — two months free, saves {money(suggestion.year_savings_cents)}</span>
          </div>
        </div>
      )}
      <p className="mt-3 text-[12.5px] text-ink-4 dark:text-zinc-500">Everything you've already made keeps working either way.</p>
    </Modal>
  );
}
