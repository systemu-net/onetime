// The one quiet summary line under the Link groups title, e.g.
// "2 groups · 14 links · 303 clicks". It replaced a grid of stat cards, two of
// which could never show anything; the component kept its name.

interface CampaignsStatsGridProps {
  totalCampaigns: number;
  governedLinks: number;
  totalClicks: number;
}

function plural(n: number, noun: string) {
  return `${n.toLocaleString()} ${n === 1 ? noun : `${noun}s`}`;
}

export function CampaignsStatsGrid({
  totalCampaigns,
  governedLinks,
  totalClicks,
}: CampaignsStatsGridProps) {
  return (
    <p className="mt-1.5 text-xs tabular-nums text-neutral-500 dark:text-neutral-400">
      {[
        plural(totalCampaigns, "group"),
        plural(governedLinks, "link"),
        plural(totalClicks, "click"),
      ].join(" · ")}
    </p>
  );
}
