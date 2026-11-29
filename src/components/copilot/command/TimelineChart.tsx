import type { TimelinePoint } from "@/types/copilot";
import { count, shortDate } from "@/utils/money";
import { cx } from "../classes";

/**
 * Visitors per day as bars (real people solid, bots as a pale cap above), with
 * a dot over days that produced conversions. Plain elements, no chart library:
 * it is one small chart and this keeps the labels crisp at any width.
 *
 * `noun` names what the dots count: "supporters" on a Supporters campaign.
 */
export function TimelineChart({
  points,
  today,
  noun = "conversions",
}: {
  points: TimelinePoint[];
  today?: string;
  noun?: string;
}) {
  if (points.length === 0) {
    return <p className="py-10 text-center text-[13px] text-ink-3 dark:text-zinc-400">No activity yet.</p>;
  }

  const max = Math.max(1, ...points.map((p) => p.visitors + p.bots));
  const totalVisitors = points.reduce((sum, p) => sum + p.visitors, 0);
  const totalBots = points.reduce((sum, p) => sum + p.bots, 0);
  const totalConversions = points.reduce((sum, p) => sum + p.conversions, 0);
  const labelEvery = Math.max(1, Math.ceil(points.length / 6));

  return (
    <figure>
      <div
        className="flex h-[170px] items-stretch gap-1.5 border-b border-ink/10 dark:border-white/10"
        role="img"
        aria-label={`Daily activity: ${count(totalVisitors)} visitors, ${count(totalBots)} bot hits filtered, ${count(totalConversions)} ${noun} over ${points.length} days.`}
      >
        {points.map((point) => {
          const human = (point.visitors / max) * 100;
          const bots = (point.bots / max) * 100;
          const isToday = point.date === today;
          return (
            <div
              key={point.date}
              className="group relative flex min-w-0 flex-1 flex-col justify-end"
              title={
                `${shortDate(point.date)}: ${count(point.visitors)} visitors` +
                (point.bots ? `, ${count(point.bots)} bots filtered` : "") +
                (point.conversions ? `, ${count(point.conversions)} ${noun}` : "")
              }
            >
              {point.conversions > 0 && <span className="mx-auto mb-1 block h-1.5 w-1.5 shrink-0 rounded-full bg-mint-d" />}
              {point.bots > 0 && (
                <div className="w-full shrink-0 rounded-t-[3px] bg-ink/15 dark:bg-white/15" style={{ height: `${bots}%` }} />
              )}
              <div
                className={cx(
                  "w-full shrink-0 transition-colors",
                  point.bots > 0 ? "" : "rounded-t-[3px]",
                  isToday ? "bg-violetBrand" : "bg-violetBrand/65 group-hover:bg-violetBrand",
                )}
                style={{ height: `${point.visitors > 0 ? Math.max(human, 1.5) : 0}%` }}
              />
            </div>
          );
        })}
      </div>
      <div className="mt-1.5 flex gap-1.5 font-mono text-[10px] text-ink-3 dark:text-zinc-500" aria-hidden="true">
        {points.map((point, index) => (
          <div key={point.date} className="min-w-0 flex-1 overflow-visible whitespace-nowrap text-center">
            {index % labelEvery === 0 || index === points.length - 1 ? shortDate(point.date) : ""}
          </div>
        ))}
      </div>
      <figcaption className="mt-3 flex flex-wrap gap-x-4 gap-y-1 font-mono text-[11px] text-ink-3 dark:text-zinc-400">
        <span className="inline-flex items-center gap-1.5">
          <span className="block h-2 w-2 rounded-sm bg-violetBrand" aria-hidden="true" /> Real visitors
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="block h-2 w-2 rounded-sm bg-ink/20 dark:bg-white/20" aria-hidden="true" /> Bots (filtered out)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="block h-2 w-2 rounded-full bg-mint-d" aria-hidden="true" /> Day with {noun}
        </span>
      </figcaption>
    </figure>
  );
}
