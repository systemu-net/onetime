import type { SupportCardInfo } from "@/types/support";
import { money } from "@/utils/money";
import { CircleCheck, Target } from "lucide-react";
import { goalProgress } from "./amounts";
import "./support.css";

export default function FundingGoal({ goal, currency }: { goal: NonNullable<SupportCardInfo["goal"]>; currency: string }) {
  const { reached, percentage } = goalProgress(goal);
  const Icon = reached ? CircleCheck : Target;
  const title = goal.title || "Funding goal";
  return (
    <span className="tly-goal">
      <span className="tly-goal-title">
        <Icon size={16} aria-hidden />
        {title}
      </span>
      <span className="tly-goal-track" role="progressbar" aria-label={title} aria-valuenow={percentage}>
        <span style={{ width: `${percentage}%` }} />
      </span>
      <span className="tly-goal-figures">
        <span>
          <b>{money(goal.raised_cents, currency)}</b> of {money(goal.amount_cents, currency)}
        </span>
        <b>{reached ? "Goal reached" : `${percentage}% funded`}</b>
      </span>
    </span>
  );
}
