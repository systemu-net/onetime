// Support and Members side by side under Earnings (CREATOR_PAGES.md, phase 3),
// for creators who have memberships switched on.
import { cx } from "@/components/copilot/classes";
import { EARNINGS_ROUTE, MEMBERS_ROUTE } from "@/routes";
import { getCachedUser } from "@/utils/userCache";
import { Link } from "react-router-dom";

const TABS = [
  { key: "support", label: "Support", to: EARNINGS_ROUTE },
  { key: "members", label: "Members", to: MEMBERS_ROUTE },
] as const;

export default function EarningsTabs({ current }: { current: "support" | "members" }) {
  if (!getCachedUser()?.members_enabled) return null;
  return (
    <nav aria-label="Earnings" className="mb-4 flex gap-1.5">
      {TABS.map((tab) => (
        <Link
          key={tab.key}
          to={tab.to}
          aria-current={current === tab.key ? "page" : undefined}
          className={cx(
            "rounded-full px-3.5 py-1.5 text-[13px] font-medium transition",
            current === tab.key
              ? "bg-ink text-canvas-2 dark:bg-zinc-100 dark:text-zinc-900"
              : "bg-black/[0.04] text-ink-2 hover:bg-black/[0.08] dark:bg-white/5 dark:text-zinc-300",
          )}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
