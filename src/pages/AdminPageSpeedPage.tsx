// Page speed for thin.ly staff (CREATOR_PAGES.md §12): how fast creator pages
// are for the people who visit them, against the targets — LCP ≤ 1.8 s,
// INP ≤ 200 ms and CLS ≤ 0.05, at p75, on phones.
import { fetchVitalsReport, type VitalMetric, type VitalResult, type VitalsReport } from "@/apis/vitals";
import { cx } from "@/components/copilot/classes";
import { ErrorNote, Pill, Skeleton } from "@/components/copilot/ui";
import { useFanSession } from "@/components/fans/useFanSession";
import MainLayout from "@/components/layouts/MainLayout";
import { Monitor, Smartphone } from "lucide-react";
import { useEffect, useState } from "react";

const WINDOWS = [7, 28, 90];
const PAGES: { key: VitalResult["page"]; label: string }[] = [
  { key: "all", label: "All pages" },
  { key: "profile", label: "Creator pages" },
  { key: "post", label: "Posts" },
];

function formatValue(metric: VitalMetric, value: number | null): string {
  if (value === null) return "—";
  if (metric.unit === "score") return value.toFixed(2);
  return value >= 1000 ? `${(value / 1000).toFixed(1)} s` : `${value} ms`;
}

function Verdict({ verdict }: { verdict: VitalResult["verdict"] }) {
  if (verdict === "pass") return <Pill tone="good">Meets target</Pill>;
  if (verdict === "fail") return <Pill tone="bad">Misses target</Pill>;
  if (verdict === "too_few") return <Pill>Too few visits</Pill>;
  return null;
}

function Cell({ metric, result }: { metric: VitalMetric; result: VitalResult | undefined }) {
  if (!result || result.samples === 0) return <td className="px-4 py-3 text-ink-4">No visits yet</td>;
  return (
    <td className="px-4 py-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-display text-[20px] font-bold tabular-nums">{formatValue(metric, result.p75)}</span>
        <Verdict verdict={result.verdict} />
      </div>
      <div className="mt-0.5 text-[12px] text-ink-3 dark:text-zinc-400">{result.samples.toLocaleString()} visits</div>
    </td>
  );
}

export default function AdminPageSpeedPage() {
  const { token } = useFanSession();
  const [days, setDays] = useState(28);
  const [page, setPage] = useState<VitalResult["page"]>("all");
  const [report, setReport] = useState<VitalsReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    setReport(null);
    fetchVitalsReport(token, days)
      .then(setReport)
      .catch((err) => setError(err instanceof Error ? err.message : "Page speed couldn't be loaded."));
  }, [token, days]);

  const pick = (metric: VitalMetric, device: VitalResult["device"]) => metric.results.find((r) => r.device === device && r.page === page);

  return (
    <MainLayout>
      <div className="tly-ui mx-auto max-w-4xl space-y-6 px-4 py-8 font-sans text-ink sm:px-6 dark:text-zinc-100">
        <header>
          <h1 className="font-display text-[28px] font-bold tracking-[-0.02em]">Page speed</h1>
          <p className="mt-1 max-w-2xl text-[14px] text-ink-3 dark:text-zinc-400">
            How fast creator pages are for the people who visit them, measured in their browsers. Each number is the 75th
            percentile: three visits in four were at least this fast. The targets are for phones.
          </p>
        </header>

        <div className="flex flex-wrap items-center gap-2">
          {WINDOWS.map((window) => (
            <button
              key={window}
              type="button"
              onClick={() => setDays(window)}
              aria-pressed={days === window}
              className={cx(
                "rounded-full px-3.5 py-1.5 text-[13px] font-medium transition",
                days === window ? "bg-ink text-canvas-2 dark:bg-white dark:text-ink" : "bg-canvas-2 text-ink-2 hover:bg-ink/[0.06] dark:bg-zinc-900 dark:text-zinc-300",
              )}
            >
              Last {window} days
            </button>
          ))}
          <span className="mx-1 h-5 w-px bg-dashline dark:bg-zinc-800" aria-hidden="true" />
          {PAGES.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setPage(item.key)}
              aria-pressed={page === item.key}
              className={cx(
                "rounded-full px-3.5 py-1.5 text-[13px] font-medium transition",
                page === item.key ? "bg-ink text-canvas-2 dark:bg-white dark:text-ink" : "bg-canvas-2 text-ink-2 hover:bg-ink/[0.06] dark:bg-zinc-900 dark:text-zinc-300",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>

        {error && <ErrorNote message={error} />}

        {!report ? (
          <Skeleton className="h-72 rounded-bento" />
        ) : (
          <div className="overflow-x-auto rounded-bento bg-canvas-2 ring-1 ring-black/5 dark:bg-zinc-900 dark:ring-white/10">
            <table className="w-full min-w-[560px] text-left text-[14px]">
              <thead className="border-b border-dashline text-[12px] text-ink-3 dark:border-zinc-800 dark:text-zinc-400">
                <tr>
                  <th className="px-4 py-3 font-medium">Measure</th>
                  <th className="px-4 py-3 font-medium">
                    <span className="inline-flex items-center gap-1.5">
                      <Smartphone className="h-3.5 w-3.5" aria-hidden="true" /> Phones
                    </span>
                  </th>
                  <th className="px-4 py-3 font-medium">
                    <span className="inline-flex items-center gap-1.5">
                      <Monitor className="h-3.5 w-3.5" aria-hidden="true" /> Desktop
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-dashline dark:divide-zinc-800">
                {report.metrics.map((metric) => (
                  <tr key={metric.name} className={metric.target === null ? "opacity-80" : undefined}>
                    <th scope="row" className="px-4 py-3 align-top font-normal">
                      <div className="font-medium">{metric.label}</div>
                      <div className="text-[12px] text-ink-3 dark:text-zinc-400">
                        {metric.name}
                        {metric.target !== null ? ` · target ${formatValue(metric, metric.target)}` : " · for context"}
                      </div>
                    </th>
                    <Cell metric={metric} result={pick(metric, "phone")} />
                    <Cell metric={metric} result={pick(metric, "desktop")} />
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <p className="text-[12.5px] text-ink-3 dark:text-zinc-400">
          Each value is read to within one step (0.1 s for load times, 25 ms for taps, 0.01 for layout shift) and rounded up, so a
          page shown as meeting a target does. A verdict needs at least {report?.min_samples ?? 50} visits. Creators viewing their
          own page aren't counted.
        </p>
      </div>
    </MainLayout>
  );
}
