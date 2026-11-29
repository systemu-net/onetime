import { LINKS_ROUTE } from "@/routes";
import type { Campaign } from "@/types/campaigns";
import { useNavigate } from "react-router-dom";

interface CampaignsInsightsPanelProps {
  campaigns: Campaign[];
}

// Side panel on Link groups: the most-clicked links across every group, each
// one opening in Links.
export function CampaignsInsightsPanel({
  campaigns,
}: CampaignsInsightsPanelProps) {
  const navigate = useNavigate();

  // Flatten links across all groups, most clicks first; links nobody has
  // clicked yet don't belong in a "most-clicked" list.
  const topLinks = campaigns
    .flatMap((campaign) =>
      campaign.links.map((link) => ({
        ...link,
        campaignName: campaign.name,
        campaignColor: campaign.accentColor || "#7c3aed",
      })),
    )
    .filter((link) => link.clicksCount > 0)
    .sort((a, b) => b.clicksCount - a.clicksCount)
    .slice(0, 6);

  const topLinksPeak = topLinks.reduce((m, l) => Math.max(m, l.clicksCount), 1);

  return (
    <div className="cc-right-panel">
      <div className="cc-panel-card">
        <div className="cc-panel-head">
          <span className="cc-panel-head-title">Most-clicked links</span>
        </div>
        <div className="cc-panel-body">
          {topLinks.length === 0 ? (
            <p style={{ fontSize: 12, color: "#a3a3b2" }}>No clicks yet.</p>
          ) : (
            topLinks.map((link, i) => (
              <button
                key={link.id}
                type="button"
                className="cc-mini-link cc-mini-link-button"
                onClick={() =>
                  navigate(
                    `${LINKS_ROUTE}?lookup=${encodeURIComponent(link.lookupCode)}`,
                  )
                }
                aria-label={`Open details for ${link.title || link.lookupCode}`}
                title="Open in Links"
              >
                <div className="cc-mini-link-rank">{i + 1}</div>
                <div
                  className="cc-mini-link-dot"
                  style={{ background: link.campaignColor }}
                />
                <div className="cc-mini-link-info">
                  <div className="cc-mini-link-name">
                    {link.title || link.lookupCode}
                  </div>
                  <div className="cc-mini-link-campaign">
                    {link.campaignName}
                  </div>
                </div>
                <div style={{ textAlign: "right", flexShrink: 0 }}>
                  <div className="cc-mini-link-clicks">
                    {link.clicksCount.toLocaleString()}
                  </div>
                  <div className="cc-mini-link-bar">
                    <div
                      className="cc-mini-link-fill"
                      style={{
                        width: `${(link.clicksCount / topLinksPeak) * 100}%`,
                      }}
                    />
                  </div>
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
