import {
    createCampaign,
    deleteCampaign,
    fetchCampaign,
    fetchCampaigns,
    pauseCampaign,
    resumeCampaign,
    updateCampaign,
} from "@/apis/campaigns";
import { CampaignDrawer } from "@/components/campaigns/CampaignDrawer";
import { CampaignsInsightsPanel } from "@/components/campaigns/CampaignsInsightsPanel";
import { CampaignsList } from "@/components/campaigns/CampaignsList";
import { CampaignsStatsGrid } from "@/components/campaigns/CampaignsStatsGrid";
import { NewCampaignModal } from "@/components/campaigns/NewCampaignModal";
import MainLayout from "@/components/layouts/MainLayout";
import { useNotification } from "@/Notifications";
import { CAMPAIGNS_HUB_ROUTE } from "@/routes";
import type {
    Campaign,
    CampaignCreatePayload,
    CampaignState,
    CampaignUpdatePayload,
} from "@/types/campaigns";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useCookies } from "react-cookie";
import { Link } from "react-router-dom";

import "@/components/campaigns/campaigns.css";
import "@/components/governance/governance.css";

const STATE_FILTERS: ("all" | CampaignState)[] = [
  "all",
  "active",
  "paused",
  "archived",
  "expired",
];

export default function CampaignsPage() {
  const [cookies] = useCookies(["token"]);
  const token = cookies.token as string;
  const { addNotification } = useNotification();

  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Campaign | null>(null);
  const [search, setSearch] = useState("");
  const [stateFilter, setStateFilter] = useState<"all" | CampaignState>("all");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [pinnedIds, setPinnedIds] = useState<Set<number>>(() => {
    try {
      const stored = localStorage.getItem("campaigns:pinned");
      return new Set(stored ? (JSON.parse(stored) as number[]) : []);
    } catch {
      return new Set();
    }
  });

  const notify = useCallback(
    (
      message: string,
      type: "success" | "info" | "error" | "warning" = "info",
    ) => {
      addNotification(message, type);
    },
    [addNotification],
  );

  const loadCampaigns = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const items = await fetchCampaigns(token);
      // Guided campaigns (a goal and a budget) live on the Campaigns pages.
      setCampaigns(items.filter((item) => !item.guided));
    } catch (error) {
      notify(
        `Could not load your link groups: ${(error as Error).message}`,
        "error",
      );
    } finally {
      setLoading(false);
    }
  }, [token, notify]);

  useEffect(() => {
    loadCampaigns();
  }, [loadCampaigns]);

  useEffect(() => {
    if (!selected || !token) return;
    fetchCampaign(token, selected.id)
      .then((fullCampaign) => {
        setCampaigns((current) =>
          current.map((c) =>
            c.id === fullCampaign.id ? { ...c, ...fullCampaign } : c,
          ),
        );
        setSelected((current) =>
          current && current.id === fullCampaign.id ? fullCampaign : current,
        );
      })
      .catch(() => {
        /* keep drawer usable on refresh failure */
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected?.id, token]);

  const handleTogglePin = useCallback((id: number) => {
    setPinnedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      try {
        localStorage.setItem("campaigns:pinned", JSON.stringify([...next]));
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  // Client-side filter + pinned-first sort
  const filteredCampaigns = useMemo(() => {
    const query = search.trim().toLowerCase();
    const pinned: Campaign[] = [];
    const rest: Campaign[] = [];
    for (const campaign of campaigns) {
      if (stateFilter !== "all" && campaign.state !== stateFilter) continue;
      if (query.length > 0) {
        const inName = campaign.name.toLowerCase().includes(query);
        const inDesc = campaign.description.toLowerCase().includes(query);
        if (!inName && !inDesc) continue;
      }
      (pinnedIds.has(campaign.id) ? pinned : rest).push(campaign);
    }
    return [...pinned, ...rest];
  }, [campaigns, search, stateFilter, pinnedIds]);

  const governedLinks = useMemo(
    () => campaigns.reduce((sum, c) => sum + c.linksCount, 0),
    [campaigns],
  );
  const totalClicks = useMemo(
    () => campaigns.reduce((sum, c) => sum + c.totalClicks, 0),
    [campaigns],
  );

  const handlePauseToggle = useCallback(
    async (campaign: Campaign) => {
      if (!token) return;
      try {
        if (campaign.state === "paused") {
          await resumeCampaign(token, campaign.id, "Resumed from Link groups");
          setCampaigns((current) =>
            current.map((item) =>
              item.id === campaign.id ? { ...item, state: "active" } : item,
            ),
          );
          setSelected((current) =>
            current && current.id === campaign.id
              ? { ...current, state: "active" }
              : current,
          );
          notify(`Group "${campaign.name}" resumed.`, "success");
        } else {
          await pauseCampaign(token, campaign.id, "Paused from Link groups");
          setCampaigns((current) =>
            current.map((item) =>
              item.id === campaign.id ? { ...item, state: "paused" } : item,
            ),
          );
          setSelected((current) =>
            current && current.id === campaign.id
              ? { ...current, state: "paused" }
              : current,
          );
          notify(`Group "${campaign.name}" paused.`, "info");
        }
      } catch (error) {
        notify((error as Error).message, "error");
      }
    },
    [token, notify],
  );

  const handleCreate = useCallback(
    async (payload: CampaignCreatePayload) => {
      if (!token) return;
      try {
        const created = await createCampaign(token, payload);
        setCampaigns((current) => [created, ...current]);
        notify("Group created.", "success");
      } catch (error) {
        notify(
          `Could not create the group: ${(error as Error).message}`,
          "error",
        );
        throw error;
      }
    },
    [token, notify],
  );

  const handleSaveFromDrawer = useCallback(
    async (campaignId: number, payload: CampaignUpdatePayload) => {
      if (!token) return;
      const updated = await updateCampaign(token, campaignId, payload);
      setCampaigns((current) =>
        current.map((c) => (c.id === campaignId ? { ...c, ...updated } : c)),
      );
      setSelected((current) =>
        current && current.id === campaignId
          ? { ...current, ...updated }
          : current,
      );
      notify("Group updated.", "success");
    },
    [token, notify],
  );

  const handleDeleteCampaign = useCallback(
    async (campaignId: number) => {
      if (!token) return;
      try {
        await deleteCampaign(token, campaignId);
        setCampaigns((current) => current.filter((c) => c.id !== campaignId));
        setSelected((current) => (current?.id === campaignId ? null : current));
        notify("Group deleted.", "success");
      } catch (err) {
        notify(
          err instanceof Error ? err.message : "Could not delete the group.",
          "error",
        );
      }
    },
    [token, notify],
  );

  return (
    <MainLayout>
      <div className="px-4 sm:px-6 lg:px-8 pb-10 min-w-0 overflow-x-clip">
        {/* Page header */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div className="min-w-0">
            <h1
              style={{
                fontFamily: "'Syne', sans-serif",
                fontWeight: 700,
                fontSize: 18,
                letterSpacing: "-0.3px",
              }}
              className="text-neutral-900 dark:text-white"
            >
              Link groups
            </h1>
            {/* The link's `inline` class undoes the global a/span
                inline-block rule, so it wraps with the sentence. */}
            <p className="mt-0.5 max-w-xl text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">
              Plain collections of links, with no goal or budget. To spend money
              and see what it brings back,{" "}
              <Link
                to={CAMPAIGNS_HUB_ROUTE}
                className="inline font-medium text-violet-600 hover:underline dark:text-violet-400"
              >
                launch a campaign
              </Link>
              .
            </p>
            {!loading && (
              <CampaignsStatsGrid
                totalCampaigns={campaigns.length}
                governedLinks={governedLinks}
                totalClicks={totalClicks}
              />
            )}
          </div>
          <div className="flex gap-2.5 items-center flex-wrap ml-auto">
            <button
              onClick={() => setIsModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-[13px] font-medium rounded-lg bg-violet-600 hover:bg-violet-500 text-white transition-colors whitespace-nowrap"
              style={{
                background: "linear-gradient(135deg, #7c3aed 0%, #a855f7 100%)",
                boxShadow: "0 0 20px rgba(124,58,237,0.3)",
              }}
            >
              + New group
            </button>
          </div>
        </div>

        {loading && (
          <div className="flex items-center justify-center py-16 text-sm text-neutral-400">
            <span className="animate-pulse">Loading link groups…</span>
          </div>
        )}

        {!loading && (
          <div className="cc-two-col">
            <div>
              {/* Toolbar: search + status filter */}
              <div className="cc-toolbar-stack">
                <div className="cc-toolbar-row">
                  <div className="cc-search-wrap shrink-0">
                    <span className="cc-search-icon">⌕</span>
                    <input
                      className="cc-search-input"
                      placeholder="Search groups…"
                      aria-label="Search link groups"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                  </div>
                  <div className="cc-filter-scroll">
                    {STATE_FILTERS.map((s) => (
                      <button
                        key={s}
                        className={`cc-filter-chip shrink-0${stateFilter === s ? " cc-chip-on" : ""}`}
                        onClick={() => setStateFilter(s)}
                      >
                        {s.charAt(0).toUpperCase() + s.slice(1)}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <CampaignsList
                campaigns={filteredCampaigns}
                selectedId={selected?.id ?? null}
                pinnedIds={pinnedIds}
                onSelect={setSelected}
                onPauseToggle={handlePauseToggle}
                onTogglePin={handleTogglePin}
                onDelete={handleDeleteCampaign}
              />
            </div>

            <CampaignsInsightsPanel campaigns={campaigns} />
          </div>
        )}
      </div>

      {selected && (
        <CampaignDrawer
          campaign={selected}
          onClose={() => setSelected(null)}
          onSave={handleSaveFromDrawer}
          onDelete={handleDeleteCampaign}
          onToast={notify}
        />
      )}

      <NewCampaignModal
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onCreate={handleCreate}
      />
    </MainLayout>
  );
}
