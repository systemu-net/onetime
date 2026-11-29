import { getCampaignType } from "@/apis/campaigns";
import type { Campaign } from "@/types/campaigns";
import { Pin, PinOff, Trash2 } from "lucide-react";
import React, { memo, useCallback, useState, type CSSProperties } from "react";
import { CampaignStateBadge } from "./CampaignStateBadge";

const TYPE_ICONS: Record<string, string> = {
  launch: "🚀",
  sale: "⚡",
  event: "🎯",
  content: "💡",
  retargeting: "🎬",
  affiliate: "💎",
};

// ── CampaignCard ──────────────────────────────────────────────────────────────
// Scalar props so React.memo can skip re-renders when nothing changed.

interface CampaignCardProps {
  campaign: Campaign;
  isSelected: boolean;
  isPinned: boolean;
  showDivider: boolean;
  onSelect: (campaign: Campaign) => void;
  onPauseToggle: (campaign: Campaign) => void;
  onTogglePin: (id: number) => void;
  onDelete: (campaignId: number) => Promise<void>;
}

const CampaignCard = memo(function CampaignCard({
  campaign,
  isSelected,
  isPinned,
  showDivider,
  onSelect,
  onPauseToggle,
  onTogglePin,
  onDelete,
}: CampaignCardProps) {
  const [isDeleting, setIsDeleting] = useState(false);

  const accent = campaign.accentColor || "#7c3aed";
  const icon = TYPE_ICONS[getCampaignType(campaign.name)] ?? "🚀";
  const iconBg = `${accent}26`;
  const iconBorder = `${accent}40`;
  const { linksCount, totalClicks } = campaign;
  const createdOn = new Date(campaign.createdAt).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  const handleDelete = useCallback(
    async (e: React.MouseEvent) => {
      e.stopPropagation();
      if (
        !window.confirm(
          `Delete the group "${campaign.name}"? The links in it are kept. This can't be undone.`,
        )
      )
        return;
      setIsDeleting(true);
      try {
        await onDelete(campaign.id);
      } finally {
        setIsDeleting(false);
      }
    },
    [campaign.id, campaign.name, onDelete],
  );

  const handleSelect = useCallback(
    () => onSelect(campaign),
    [campaign, onSelect],
  );
  const handlePauseToggle = useCallback(
    () => onPauseToggle(campaign),
    [campaign, onPauseToggle],
  );
  const handlePin = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      onTogglePin(campaign.id);
    },
    [campaign.id, onTogglePin],
  );

  return (
    <React.Fragment>
      <article
        className={`cc-campaign-card${isSelected ? " cc-campaign-card--selected" : ""}${isPinned ? " cc-campaign-card--pinned" : ""}`}
        style={{ "--cc-accent": accent } as CSSProperties}
        onClick={handleSelect}
      >
        {/* Header */}
        <div className="cc-header">
          <div
            className="cc-icon"
            style={{ background: iconBg, border: `1px solid ${iconBorder}` }}
          >
            {icon}
          </div>

          <div className="cc-meta">
            <div className="cc-name">{campaign.name}</div>
            <div className="cc-desc">
              {campaign.description || "No description yet"}
            </div>
            <div className="cc-quick-metrics">
              <div className="cc-quick-metric">
                <strong>{linksCount.toLocaleString()}</strong>
                <span>{linksCount === 1 ? "link" : "links"}</span>
              </div>
              <div className="cc-quick-metric">
                <strong>{totalClicks.toLocaleString()}</strong>
                <span>{totalClicks === 1 ? "click" : "clicks"}</span>
              </div>
            </div>
            <div className="cc-badges">
              <CampaignStateBadge state={campaign.state} />
              {campaign.isDefault && (
                <span
                  className="cc-pin-inline-badge"
                  title="This is your default group. New links go here automatically."
                  style={{
                    background: "#ede9fe",
                    color: "#6d28d9",
                    borderColor: "#c4b5fd",
                  }}
                >
                  ⚑ Default
                </span>
              )}
              {isPinned && (
                <span className="cc-pin-inline-badge">
                  <Pin size={9} strokeWidth={2.5} />
                  Pinned
                </span>
              )}
            </div>
          </div>

          <button
            title={isPinned ? "Unpin group" : "Pin to top"}
            aria-label={isPinned ? "Unpin group" : "Pin group to top"}
            onClick={handlePin}
            className={`cc-pin-btn${isPinned ? " cc-pin-btn--active" : ""}`}
          >
            {isPinned ? (
              <PinOff size={14} strokeWidth={2} />
            ) : (
              <Pin size={14} strokeWidth={2} />
            )}
          </button>
        </div>

        {/* Footer */}
        <div className="cc-footer" onClick={(e) => e.stopPropagation()}>
          <span className="cc-footer-date">Created {createdOn}</span>
          <div className="cc-footer-right">
            <button className="cc-btn cc-btn-ghost" onClick={handleSelect}>
              Manage →
            </button>
            <button
              className={`cc-btn ${campaign.state === "paused" ? "cc-btn-green" : "cc-btn-amber"}`}
              onClick={handlePauseToggle}
            >
              {campaign.state === "paused" ? "▶ Resume" : "⏸ Pause"}
            </button>
            {!campaign.isDefault && (
              <button
                className="cc-btn cc-btn-danger"
                title="Delete group"
                aria-label="Delete group"
                disabled={isDeleting}
                onClick={handleDelete}
              >
                <Trash2 size={13} strokeWidth={2} />
              </button>
            )}
          </div>
        </div>
      </article>

      {showDivider && (
        <div className="cc-pin-divider">
          <span>Other groups</span>
        </div>
      )}
    </React.Fragment>
  );
});

// ── CampaignsList ─────────────────────────────────────────────────────────────

interface CampaignsListProps {
  campaigns: Campaign[];
  selectedId: number | null;
  pinnedIds: Set<number>;
  onSelect: (campaign: Campaign) => void;
  onPauseToggle: (campaign: Campaign) => void;
  onTogglePin: (id: number) => void;
  onDelete: (campaignId: number) => Promise<void>;
}

export function CampaignsList({
  campaigns,
  selectedId,
  pinnedIds,
  onSelect,
  onPauseToggle,
  onTogglePin,
  onDelete,
}: CampaignsListProps) {
  const pinnedCount = campaigns.filter((c) => pinnedIds.has(c.id)).length;

  if (campaigns.length === 0) {
    return (
      <div className="cc-empty">
        <div className="cc-empty-icon">◈</div>
        <p>No groups match your search or filter.</p>
      </div>
    );
  }

  return (
    <div className="cc-campaigns-grid">
      {campaigns.map((campaign, index) => (
        <CampaignCard
          key={campaign.id}
          campaign={campaign}
          isSelected={selectedId === campaign.id}
          isPinned={pinnedIds.has(campaign.id)}
          showDivider={
            index === pinnedCount - 1 &&
            pinnedCount > 0 &&
            pinnedCount < campaigns.length
          }
          onSelect={onSelect}
          onPauseToggle={onPauseToggle}
          onTogglePin={onTogglePin}
          onDelete={onDelete}
        />
      ))}
    </div>
  );
}
