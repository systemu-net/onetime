// The top of the Links page: the week in four answers, each one a door.
// - How many people came? (against last week, said honestly)
// - Which link brought them? (opens it)
// - Does anything need a look? (filters the list to those links)
// - What did it bring in? (or how to start counting)

import { cx } from "@/components/copilot/classes";
import { Skeleton } from "@/components/copilot/ui";
import { CAMPAIGN_NEW_ROUTE } from "@/routes";
import type { LinksSummary } from "@/types/governance";
import { ArrowDownRight, ArrowRight, ArrowUpRight, CheckCircle2, Minus } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";

const REASON_WORDS: Record<string, [string, string]> = {
  ends_soon: ["ends this week", "end this week"],
  dead_end: ["dead end", "dead ends"],
  near_cap: ["near its limit", "near their limits"],
  unsafe: ["flagged", "flagged"],
};

const money = (cents: number, currency: string) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: cents % 100 === 0 ? 0 : 2 }).format(cents / 100);

export function WeekStrip({
  summary,
  attentionActive,
  onOpenLink,
  onShowAttention,
}: {
  summary: LinksSummary | null;
  attentionActive: boolean;
  onOpenLink: (lookupCode: string) => void;
  onShowAttention: () => void;
}) {
  if (!summary) {
    return (
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-[112px] rounded-bento" />
        ))}
      </div>
    );
  }

  const Arrow = summary.change?.direction === "up" ? ArrowUpRight : summary.change?.direction === "down" ? ArrowDownRight : Minus;
  const reasons = Object.entries(summary.attention.reasons)
    .filter(([, n]) => (n ?? 0) > 0)
    .map(([key, n]) => `${n} ${(REASON_WORDS[key] ?? [key, key])[n === 1 ? 0 : 1]}`);

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Tile label="People this week">
        <Value>{summary.peopleWeek.toLocaleString("en-US")}</Value>
        {summary.change ? (
          <div
            className={cx(
              "mt-0.5 inline-flex items-center gap-0.5 text-[12px] font-medium",
              summary.change.direction === "up" && "text-mint-d dark:text-mint",
              summary.change.direction === "down" && "text-coral-d dark:text-coral",
              summary.change.direction === "flat" && "text-ink-3",
            )}
          >
            <Arrow className="size-3.5" aria-hidden="true" /> {summary.change.text}
          </div>
        ) : (
          <Hint>People only — bots left out</Hint>
        )}
      </Tile>

      {summary.bestLink ? (
        <Tile label="Best link this week" onClick={() => onOpenLink(summary.bestLink!.lookupCode)}>
          <div className="mt-1 truncate font-display text-[17px] font-bold leading-tight tracking-[-0.01em]" title={summary.bestLink.title}>
            {summary.bestLink.title}
          </div>
          <Hint>
            {summary.bestLink.peopleWeek.toLocaleString("en-US")} {summary.bestLink.peopleWeek === 1 ? "person" : "people"} · open it
          </Hint>
        </Tile>
      ) : (
        <Tile label="Best link this week">
          <div className="mt-1 font-display text-[17px] font-bold leading-tight text-ink-3 dark:text-zinc-400">No clicks yet</div>
          <Hint>Share a link — the one people use shows up here</Hint>
        </Tile>
      )}

      {summary.attention.count > 0 ? (
        <Tile
          label="Needs a look"
          tone="warn"
          active={attentionActive}
          onClick={onShowAttention}
        >
          <Value>{summary.attention.count}</Value>
          <Hint className="text-sun-d dark:text-sun">{reasons.join(" · ") || "Show them"}</Hint>
        </Tile>
      ) : (
        <Tile label="Needs a look">
          <div className="mt-1 inline-flex items-center gap-1.5 font-display text-[17px] font-bold text-mint-d dark:text-mint">
            <CheckCircle2 className="size-4" aria-hidden="true" /> All clear
          </div>
          <Hint>Nothing ends soon, nothing is a dead end</Hint>
        </Tile>
      )}

      {summary.tracking ? (
        <Tile label="Brought in this week">
          <Value>{money(summary.resultsWeek.valueCents, summary.resultsWeek.currency)}</Value>
          <Hint>
            {summary.resultsWeek.count} {summary.resultsWeek.count === 1 ? "result" : "results"} from your links
          </Hint>
        </Tile>
      ) : (
        <Tile label="Brought in this week">
          <div className="mt-1 font-display text-[17px] font-bold leading-tight text-ink-3 dark:text-zinc-400">Not counted yet</div>
          <Link
            to={CAMPAIGN_NEW_ROUTE}
            className="mt-1 inline-flex items-center gap-1 text-[12px] font-medium text-violetBrand hover:underline dark:text-lilac"
          >
            Plan a campaign to count sales <ArrowRight className="size-3" aria-hidden="true" />
          </Link>
        </Tile>
      )}
    </div>
  );
}

function Tile({
  label,
  children,
  onClick,
  tone = "plain",
  active = false,
}: {
  label: string;
  children: ReactNode;
  onClick?: () => void;
  tone?: "plain" | "warn";
  active?: boolean;
}) {
  const className = cx(
    "min-w-0 rounded-bento p-4 text-left shadow-bento-sm transition sm:p-5",
    tone === "warn" ? "bg-sun-2 dark:bg-sun-d/20" : "bg-canvas-2 dark:bg-zinc-900",
    onClick && "hover:-translate-y-px hover:shadow-bento focus-visible:outline focus-visible:outline-2 focus-visible:outline-violetBrand",
    active && "ring-2 ring-ink dark:ring-zinc-100",
  );
  const body = (
    <>
      <div className="text-[12.5px] text-ink-3 dark:text-zinc-400">{label}</div>
      {children}
    </>
  );
  return onClick ? (
    <button type="button" onClick={onClick} aria-pressed={active || undefined} className={className}>
      {body}
    </button>
  ) : (
    <div className={className}>{body}</div>
  );
}

function Value({ children }: { children: ReactNode }) {
  return <div className="mt-0.5 truncate font-display text-[28px] font-bold leading-tight tracking-[-0.02em]">{children}</div>;
}

function Hint({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={cx("mt-0.5 text-[12px] leading-snug text-ink-3 dark:text-zinc-400 sm:truncate", className)}>{children}</div>;
}
