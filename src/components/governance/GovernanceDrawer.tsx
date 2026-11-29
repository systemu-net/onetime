// A link's side panel on the Links page. The top answers "what is it and how
// do I share it": the short link with Copy and Open, and its status. The
// Controls tab puts the everyday changes first: where it goes, its QR code,
// pause or resume. Rules, Schedule, Clicks and History are one tap away.
//
// `focus` opens straight onto a job: "destination" starts with the address
// field ready (paste, Enter); "qr" points at the QR code.

import { fetchCampaigns } from "@/apis/campaigns";
import { fetchDomains } from "@/apis/customDomains";
import { createQrCode } from "@/apis/qr_codes";
import {
  assignLinkToCampaign,
  createRoutingRule,
  deleteGovernedLink,
  deleteRoutingRule,
  fetchAuditLog,
  fetchRoutingRules,
  setLinkDomain,
  transitionLink,
  updateDestination,
  updateFallbackUrls,
  updateLinkName,
} from "@/apis/governance";
import { buttonClass, cx, inputClass } from "@/components/copilot/classes";
import { Btn, CopyButton, Meter, Modal, Pill } from "@/components/copilot/ui";
import { linkStatus, type OpenFocus } from "@/utils/linkStatus";
import type { Campaign } from "@/types/campaigns";
import type { AuditLogEntry, CreateRoutingRulePayload, GovernanceLink, LinkState, RoutingRule } from "@/types/governance";
import { STATE_CONFIG } from "@/types/governance";
import { NOT_A_WEB_ADDRESS, normalizeWebAddress } from "@/utils/webAddress";
import { ExternalLink, PenLine, X } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { useCookies } from "react-cookie";
import { AddRuleModal } from "./AddRuleModal";
import { AuditLogPanel } from "./AuditLogPanel";
import "./governance.css";
import { GovernanceLinkAnalyticsPanel } from "./GovernanceLinkAnalyticsPanel";
import { RoutingRulesPanel } from "./RoutingRulesPanel";
import { SchedulePanel } from "./SchedulePanel";

type DrawerTab = "governance" | "analytics" | "routing" | "schedule" | "audit";

const TABS: { id: DrawerTab; label: string }[] = [
  { id: "governance", label: "Controls" },
  { id: "analytics", label: "Clicks" },
  { id: "routing", label: "Rules" },
  { id: "schedule", label: "Schedule" },
  { id: "audit", label: "History" },
];

/** The states someone picks between; Archived only shows when a link already is. */
const STATE_CHOICES: LinkState[] = ["active", "paused", "draft", "expired"];

interface GovernanceDrawerProps {
  link: GovernanceLink;
  focus?: OpenFocus;
  onClose: () => void;
  onUpdate: (id: string, patch: Partial<GovernanceLink>) => void;
  onDelete: (id: string) => void;
  onToast: (msg: string, type?: "success" | "info" | "error" | "warning") => void;
}

export function GovernanceDrawer({ link, focus, onClose, onUpdate, onDelete, onToast }: GovernanceDrawerProps) {
  const [cookies] = useCookies(["token"]);
  const token = cookies.token as string;

  const [tab, setTab] = useState<DrawerTab>("governance");
  const [localLink, setLocalLink] = useState<GovernanceLink>(link);
  // QR data may arrive after the panel opened; take it without clobbering edits.
  useEffect(() => {
    setLocalLink((l) => (l.qrImageUrl === link.qrImageUrl || !link.qrImageUrl ? l : { ...l, qrImageUrl: link.qrImageUrl }));
  }, [link.qrImageUrl]);
  const [qrBusy, setQrBusy] = useState(false);
  const [nameDraft, setNameDraft] = useState(link.title ?? "");
  const [dest, setDest] = useState(link.dest);
  const [pausedFallbackUrl, setPausedFallbackUrl] = useState(link.pausedRedirectUrl ?? "");
  const [expiredFallbackUrl, setExpiredFallbackUrl] = useState(link.expiredRedirectUrl ?? "");
  const [editingName, setEditingName] = useState(false);
  const [editingDest, setEditingDest] = useState(focus === "destination");
  const [saving, setSaving] = useState(false);
  const [auditEvents, setAuditEvents] = useState<AuditLogEntry[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);
  const [rules, setRules] = useState<RoutingRule[]>([]);
  const [rulesLoading, setRulesLoading] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [assigningCampaign, setAssigningCampaign] = useState(false);
  const [addRuleOpen, setAddRuleOpen] = useState(false);
  const [addRuleSubmitting, setAddRuleSubmitting] = useState(false);
  const [liveDomains, setLiveDomains] = useState<{ id: number; hostname: string }[]>([]);
  const [switchingDomain, setSwitchingDomain] = useState(false);
  const qrRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!token) return;
    fetchDomains(token)
      .then((overview) => setLiveDomains(overview.domains.filter((d) => d.status === "live")))
      .catch(() => setLiveDomains([]));
  }, [token]);

  // Which address people are given; the link keeps working on both.
  const handleDomain = async (value: string) => {
    setSwitchingDomain(true);
    try {
      const updated = await setLinkDomain(token, link.lookup_code, value === "" ? null : Number(value));
      const patch = { short: updated.short, domain: updated.domain, customDomainId: updated.customDomainId };
      setLocalLink((l) => ({ ...l, ...patch }));
      onUpdate(link.id, patch);
      onToast(
        `Now shared as ${updated.short.replace(/^https?:\/\//, "")} — ${updated.domain ? "the thin.ly address keeps working too" : "your domain's address keeps working too"}.`,
        "success",
      );
    } catch (err) {
      onToast((err as Error).message, "error");
    } finally {
      setSwitchingDomain(false);
    }
  };

  const shortText = localLink.short.replace(/^https?:\/\//, "");
  const status = linkStatus(localLink);

  useEffect(() => {
    if (!token) return;
    fetchCampaigns(token)
      .then((list) => {
        setCampaigns(list);
        if (localLink.linkCampaignId != null && localLink.campaign == null) {
          const found = list.find((c) => c.id === localLink.linkCampaignId);
          if (found) setLocalLink((l) => ({ ...l, campaign: found.name, linkCampaignColor: found.accentColor ?? null }));
        }
      })
      .catch(() => {
        /* the campaign picker just stays empty */
      });
  }, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  // Opened from "QR code": bring the QR card into view.
  useEffect(() => {
    if (focus === "qr") requestAnimationFrame(() => qrRef.current?.scrollIntoView({ block: "center" }));
  }, [focus]);

  // Escape closes the panel — unless it's cancelling an edit in a field, or
  // closing a dialog opened from the panel.
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || isDeleteModalOpen || addRuleOpen) return;
      if ((e.target as HTMLElement).closest("input, textarea, select")) return;
      onClose();
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [onClose, isDeleteModalOpen, addRuleOpen]);

  useEffect(() => {
    if (tab !== "audit") return;
    setAuditLoading(true);
    fetchAuditLog(token, link.lookup_code)
      .then(setAuditEvents)
      .catch((err: Error) => onToast(`Couldn't load the history: ${err.message}`, "error"))
      .finally(() => setAuditLoading(false));
  }, [tab, link.lookup_code, token]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (tab !== "routing") return;
    setRulesLoading(true);
    fetchRoutingRules(token, link.lookup_code)
      .then(setRules)
      .catch((err: Error) => onToast(`Couldn't load the rules: ${err.message}`, "error"))
      .finally(() => setRulesLoading(false));
  }, [tab, link.lookup_code, token]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Changes ────────────────────────────────────────────────────────────────

  const handleAssignCampaign = async (campaignId: number | null) => {
    setAssigningCampaign(true);
    try {
      await assignLinkToCampaign(token, link.lookup_code, campaignId);
      const found = campaignId == null ? null : (campaigns.find((c) => c.id === campaignId) ?? null);
      const patch = {
        campaign: found?.name ?? null,
        linkCampaignId: campaignId,
        linkCampaignColor: found?.accentColor ?? null,
        campaignInfo: found ? { id: found.id, name: found.name, color: found.accentColor ?? "#7c3aed", guided: false } : null,
      };
      setLocalLink((l) => ({ ...l, ...patch }));
      onUpdate(link.id, patch);
      onToast(campaignId == null ? "Taken out of its campaign" : `Moved to “${found?.name}”`, "success");
    } catch (err) {
      onToast((err as Error).message, "error");
    } finally {
      setAssigningCampaign(false);
    }
  };

  const handleStateChange = async (newState: LinkState) => {
    if (newState === localLink.state) return;
    setSaving(true);
    try {
      await transitionLink(token, link.lookup_code, newState);
      setLocalLink((l) => ({ ...l, state: newState }));
      onUpdate(link.id, { state: newState });
      onToast(`Now ${STATE_CONFIG[newState].label.toLowerCase()} — from the next click.`, "success");
    } catch (err) {
      onToast((err as Error).message, "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDestSave = async () => {
    const next = normalizeWebAddress(dest);
    if (!next) {
      onToast(NOT_A_WEB_ADDRESS, "error");
      return;
    }
    if (next === localLink.dest) {
      setEditingDest(false);
      return;
    }
    setSaving(true);
    try {
      await updateDestination(token, link.lookup_code, next);
      setLocalLink((l) => ({ ...l, dest: next }));
      setDest(next);
      onUpdate(link.id, { dest: next });
      setEditingDest(false);
      onToast("Changed. Everyone with the short link goes to the new page from their next click.", "success");
    } catch (err) {
      onToast((err as Error).message, "error");
    } finally {
      setSaving(false);
    }
  };

  const handleNameSave = async () => {
    const nextName = nameDraft.trim();
    if (!nextName) {
      onToast("Give the link a name, or press Esc to keep it as it is.", "warning");
      return;
    }
    setSaving(true);
    try {
      await updateLinkName(token, link.lookup_code, nextName);
      setLocalLink((current) => ({ ...current, name: nextName, title: nextName }));
      onUpdate(link.id, { name: nextName, title: nextName });
      setEditingName(false);
      onToast("Renamed", "success");
    } catch (err) {
      onToast((err as Error).message, "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteRule = async (ruleId: number) => {
    try {
      await deleteRoutingRule(token, link.lookup_code, ruleId);
      setRules((rs) => rs.filter((r) => r.id !== ruleId));
      onToast("Rule removed", "success");
    } catch (err) {
      onToast((err as Error).message, "error");
    }
  };

  const handleAddRule = async (payload: CreateRoutingRulePayload) => {
    setAddRuleSubmitting(true);
    try {
      const newRule = await createRoutingRule(token, link.lookup_code, payload);
      setRules((rs) => [...rs, newRule]);
      setAddRuleOpen(false);
      onToast("Rule added", "success");
    } catch (err) {
      onToast((err as Error).message, "error");
    } finally {
      setAddRuleSubmitting(false);
    }
  };

  const handleSaveFallbacks = async () => {
    const paused = pausedFallbackUrl.trim() ? normalizeWebAddress(pausedFallbackUrl) : "";
    const expired = expiredFallbackUrl.trim() ? normalizeWebAddress(expiredFallbackUrl) : "";
    if (paused === null || expired === null) {
      onToast(NOT_A_WEB_ADDRESS, "error");
      return;
    }
    setSaving(true);
    try {
      await updateFallbackUrls(token, link.lookup_code, paused, expired);
      const patch = { pausedRedirectUrl: paused || null, expiredRedirectUrl: expired || null };
      setPausedFallbackUrl(paused);
      setExpiredFallbackUrl(expired);
      setLocalLink((l) => ({ ...l, ...patch }));
      onUpdate(link.id, patch);
      onToast("Backup pages saved", "success");
    } catch (err) {
      onToast((err as Error).message, "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteLink = async () => {
    setIsDeleting(true);
    try {
      await deleteGovernedLink(token, localLink.lookup_code);
      onDelete(localLink.id);
      setIsDeleteModalOpen(false);
      onToast(`Deleted ${shortText}`, "success");
      onClose();
    } catch (err) {
      onToast((err as Error).message, "error");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleGenerateQr = async () => {
    setQrBusy(true);
    try {
      const res = await createQrCode(token, { qr_code: { lookup_code: localLink.lookup_code, title: localLink.name } });
      const imageUrl = res?.qr_code?.image_url;
      if (!imageUrl) throw new Error("the QR code came back empty");
      setLocalLink((l) => ({ ...l, qrImageUrl: imageUrl }));
      onUpdate(localLink.id, { qrImageUrl: imageUrl });
      onToast("QR code ready", "success");
    } catch (err) {
      onToast(`Couldn't make the QR code: ${(err as Error).message}`, "error");
    } finally {
      setQrBusy(false);
    }
  };

  const capShare = localLink.cap ? Math.min(1, localLink.clicks / localLink.cap) : 0;
  const stateChoices = localLink.state === "archived" ? [...STATE_CHOICES, "archived" as const] : STATE_CHOICES;

  return (
    <>
      <Modal
        open={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        title="Delete this link?"
        footer={
          <>
            <Btn variant="ghost" onClick={() => setIsDeleteModalOpen(false)}>
              Keep
            </Btn>
            <Btn variant="danger" loading={isDeleting} onClick={() => void handleDeleteLink()}>
              Delete
            </Btn>
          </>
        }
      >
        <p className="text-[14px] leading-relaxed text-ink-2 dark:text-zinc-300">
          {shortText} will stop working for everyone who has it, and its history goes with it. This can't be undone —
          pausing keeps everything and can be undone any time.
        </p>
      </Modal>

      <AddRuleModal
        isOpen={addRuleOpen}
        isSubmitting={addRuleSubmitting}
        existingRuleCount={rules.length}
        onClose={() => setAddRuleOpen(false)}
        onSubmit={handleAddRule}
      />

      <div className="gov-drawer-overlay fixed inset-0 z-40" onClick={onClose} />

      <div
        role="dialog"
        aria-modal="true"
        aria-label={localLink.title || shortText}
        className="tly-ui gov-drawer-enter fixed bottom-0 right-0 top-0 z-50 flex h-[100dvh] w-full max-w-[640px] transform-gpu flex-col bg-canvas font-sans text-ink shadow-2xl will-change-transform dark:bg-zinc-950 dark:text-zinc-100"
      >
        {/* What it is, and how to share it */}
        <header className="shrink-0 border-b border-dashline px-5 pb-0 pt-5 dark:border-zinc-800 sm:px-6">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              {editingName ? (
                <form
                  className="flex flex-wrap items-center gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleNameSave();
                  }}
                >
                  <input
                    className={cx(inputClass, "!w-auto min-w-0 flex-1 font-display text-[18px] font-bold")}
                    value={nameDraft}
                    onChange={(e) => setNameDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") {
                        setEditingName(false);
                        setNameDraft(localLink.title ?? "");
                      }
                    }}
                    placeholder="Name it, e.g. Spring menu — Instagram"
                    aria-label="Link name"
                    autoFocus
                  />
                  <Btn type="submit" size="sm" loading={saving}>
                    Save
                  </Btn>
                </form>
              ) : (
                <div className="flex min-w-0 items-center gap-1.5">
                  <h2 className="truncate font-display text-[22px] font-bold leading-tight tracking-[-0.02em]">
                    {localLink.title || shortText}
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingName(true);
                      setNameDraft(localLink.title ?? "");
                    }}
                    className="shrink-0 rounded-full p-1.5 text-ink-3 transition hover:bg-ink/[0.06] hover:text-ink dark:text-zinc-400 dark:hover:bg-white/10"
                    aria-label={localLink.title ? "Rename" : "Give it a name"}
                    title={localLink.title ? "Rename" : "Give it a name"}
                  >
                    <PenLine className="size-4" aria-hidden="true" />
                  </button>
                </div>
              )}

              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span className="font-mono text-[14.5px] font-semibold text-violetBrand dark:text-lilac">{shortText}</span>
                <CopyButton text={localLink.short} label="Copy" variant="brand" size="sm" />
                <a href={localLink.short} target="_blank" rel="noreferrer" className={buttonClass("soft", "sm")}>
                  <ExternalLink className="size-3.5" aria-hidden="true" /> Open
                </a>
                <Pill tone={status.tone} dot>
                  {status.label}
                  {status.note ? ` · ${status.note}` : ""}
                </Pill>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="-mr-2 shrink-0 rounded-full p-2 text-ink-3 transition hover:bg-ink/[0.06] hover:text-ink dark:hover:bg-white/10 dark:hover:text-white"
            >
              <span className="sr-only">Close</span>
              <X className="size-5" aria-hidden="true" />
            </button>
          </div>

          <div className="-mb-px mt-4 flex gap-1 overflow-x-auto" role="tablist" aria-label="Link sections">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}
                className={cx(
                  "shrink-0 border-b-2 px-3 pb-2.5 pt-1 text-[13.5px] font-medium transition",
                  tab === t.id
                    ? "border-ink text-ink dark:border-zinc-100 dark:text-zinc-100"
                    : "border-transparent text-ink-3 hover:text-ink dark:text-zinc-400 dark:hover:text-zinc-100",
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
        </header>

        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain p-4 sm:p-6">
          {tab === "governance" && (
            <>
              <Card
                title="Where it goes"
                hint={editingDest ? "Paste the new page and press Enter. People with the short link go there from their next click." : undefined}
                action={
                  !editingDest && (
                    <Btn size="sm" variant="soft" onClick={() => setEditingDest(true)}>
                      Change
                    </Btn>
                  )
                }
              >
                {editingDest ? (
                  <form
                    className="flex flex-col gap-2 sm:flex-row"
                    onSubmit={(e) => {
                      e.preventDefault();
                      void handleDestSave();
                    }}
                  >
                    <input
                      className={cx(inputClass, "flex-1 font-mono text-[13px]")}
                      value={dest}
                      onChange={(e) => setDest(e.target.value)}
                      onFocus={(e) => e.currentTarget.select()}
                      onKeyDown={(e) => {
                        if (e.key === "Escape") {
                          setEditingDest(false);
                          setDest(localLink.dest);
                        }
                      }}
                      aria-label="New page address"
                      placeholder="example.com/new-page"
                      autoFocus
                    />
                    <div className="flex gap-2">
                      <Btn type="submit" loading={saving}>
                        Save
                      </Btn>
                      <Btn
                        variant="ghost"
                        onClick={() => {
                          setEditingDest(false);
                          setDest(localLink.dest);
                        }}
                      >
                        Cancel
                      </Btn>
                    </div>
                  </form>
                ) : (
                  <a
                    href={localLink.dest}
                    target="_blank"
                    rel="noreferrer"
                    className="break-all font-mono text-[13px] leading-relaxed text-ink-2 underline-offset-2 hover:text-ink hover:underline dark:text-zinc-300"
                  >
                    {localLink.dest} ↗
                  </a>
                )}
              </Card>

              {liveDomains.length > 0 && (
                <Card title="Domain" hint="The address people get. Both keep working — switch any time.">
                  <select
                    disabled={switchingDomain}
                    value={localLink.customDomainId != null && liveDomains.some((d) => d.id === localLink.customDomainId) ? localLink.customDomainId : ""}
                    onChange={(e) => void handleDomain(e.target.value)}
                    className={cx(inputClass, "font-mono text-[13.5px]")}
                    aria-label="Domain"
                  >
                    {liveDomains.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.hostname}/{localLink.lookup_code}
                      </option>
                    ))}
                    <option value="">thin.ly/{localLink.lookup_code}</option>
                  </select>
                </Card>
              )}

              <Card title="QR code" refEl={qrRef} highlight={focus === "qr"}>
                {localLink.qrImageUrl ? (
                  <div className="flex flex-wrap items-center gap-4">
                    <img
                      src={localLink.qrImageUrl}
                      alt={`QR code for ${shortText}`}
                      className="size-28 rounded-xl bg-white p-1.5 ring-1 ring-ink/10"
                      style={{ imageRendering: "crisp-edges" }}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] leading-relaxed text-ink-2 dark:text-zinc-300">
                        Print it on a flyer, a menu or a shop window. Scans count as clicks on this link.
                      </p>
                      <a href={localLink.qrImageUrl} target="_blank" rel="noreferrer" className={cx(buttonClass("soft", "sm"), "mt-2")}>
                        <ExternalLink className="size-3.5" aria-hidden="true" /> Open full size
                      </a>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-[13px] text-ink-3 dark:text-zinc-400">No QR code yet — make one for posters, menus and packaging.</p>
                    <Btn size="sm" onClick={() => void handleGenerateQr()} loading={qrBusy}>
                      Make a QR code
                    </Btn>
                  </div>
                )}
              </Card>

              <Card title="Status" hint="Changes apply on the next click — nothing to republish.">
                <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Status">
                  {stateChoices.map((s) => (
                    <button
                      key={s}
                      type="button"
                      role="radio"
                      aria-checked={localLink.state === s}
                      disabled={saving}
                      onClick={() => void handleStateChange(s)}
                      className={cx(
                        "rounded-full px-3.5 py-1.5 text-[13px] font-medium transition disabled:opacity-60",
                        localLink.state === s
                          ? "bg-ink text-canvas-2 dark:bg-zinc-100 dark:text-zinc-900"
                          : "bg-ink/[0.05] text-ink-2 hover:bg-ink/[0.09] dark:bg-white/10 dark:text-zinc-300",
                      )}
                    >
                      {STATE_CONFIG[s].label}
                    </button>
                  ))}
                </div>
              </Card>

              <Card title="Campaign" hint="Links in a campaign are reported, paused and resumed together.">
                <select
                  disabled={assigningCampaign}
                  value={campaigns.some((c) => c.id === localLink.linkCampaignId && !c.isDefault) ? (localLink.linkCampaignId ?? "") : ""}
                  onChange={(e) => void handleAssignCampaign(e.target.value === "" ? null : Number(e.target.value))}
                  className={cx(inputClass, "text-[13.5px]")}
                  aria-label="Campaign"
                >
                  <option value="">No campaign</option>
                  {campaigns.filter((c) => !c.isDefault).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </Card>

              <Card title="Backup pages" hint="Where people go while the link is paused or after it ends — instead of “link not found”.">
                <form
                  className="flex flex-col gap-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleSaveFallbacks();
                  }}
                >
                  <label className="block">
                    <span className="mb-1 block text-[12.5px] font-medium text-ink-2 dark:text-zinc-300">While paused</span>
                    <input
                      className={cx(inputClass, "font-mono text-[13px]")}
                      value={pausedFallbackUrl}
                      onChange={(e) => setPausedFallbackUrl(e.target.value)}
                      placeholder="example.com/back-soon"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-[12.5px] font-medium text-ink-2 dark:text-zinc-300">After it ends</span>
                    <input
                      className={cx(inputClass, "font-mono text-[13px]")}
                      value={expiredFallbackUrl}
                      onChange={(e) => setExpiredFallbackUrl(e.target.value)}
                      placeholder="example.com/whats-new"
                    />
                  </label>
                  <Btn type="submit" size="sm" variant="soft" loading={saving} className="self-start">
                    Save backup pages
                  </Btn>
                </form>
              </Card>

              {localLink.cap && (
                <Card title="Click limit">
                  <div className="flex items-baseline justify-between text-[13px]">
                    <span className="font-display text-[22px] font-bold">{localLink.clicks.toLocaleString("en-US")}</span>
                    <span className="text-ink-3 dark:text-zinc-400">of {localLink.cap.toLocaleString("en-US")} clicks</span>
                  </div>
                  <Meter className="mt-2" value={capShare} tone={capShare >= 0.85 ? "coral" : capShare >= 0.6 ? "sun" : "mint"} label="Click limit used" />
                  <p className="mt-2 text-[12.5px] text-ink-3 dark:text-zinc-400">Change the limit in Schedule.</p>
                </Card>
              )}

              <div className="flex justify-end pt-1">
                <Btn variant="danger" size="sm" onClick={() => setIsDeleteModalOpen(true)}>
                  Delete this link
                </Btn>
              </div>
            </>
          )}

          {tab === "routing" && (
            <RoutingRulesPanel rules={rules} loading={rulesLoading} onDeleteRule={handleDeleteRule} onAddRule={() => setAddRuleOpen(true)} />
          )}

          {tab === "schedule" && (
            <SchedulePanel
              link={localLink}
              onUpdateLink={(patch) => {
                setLocalLink((l) => ({ ...l, ...patch }));
                onUpdate(link.id, patch);
              }}
              onToast={onToast}
            />
          )}

          {tab === "audit" && (
            <AuditLogPanel events={auditEvents} loading={auditLoading} onExport={() => onToast("History exported to CSV", "success")} />
          )}

          {/* Clicks: always mounted so its period and data survive tab switches */}
          <div style={{ display: tab === "analytics" ? "block" : "none" }}>
            <GovernanceLinkAnalyticsPanel lookupCode={link.lookup_code} token={token} onToast={onToast} />
          </div>
        </div>
      </div>
    </>
  );
}

function Card({
  title,
  hint,
  action,
  children,
  refEl,
  highlight = false,
}: {
  title: string;
  hint?: string;
  action?: ReactNode;
  children: ReactNode;
  refEl?: React.Ref<HTMLElement>;
  highlight?: boolean;
}) {
  return (
    <section
      ref={refEl}
      className={cx(
        "rounded-2xl bg-canvas-2 p-4 shadow-bento-sm dark:bg-zinc-900 sm:p-5",
        highlight && "ring-2 ring-violetBrand",
      )}
    >
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-display text-[16px] font-bold tracking-[-0.01em]">{title}</h3>
          {hint && <p className="mt-0.5 text-[12.5px] leading-relaxed text-ink-3 dark:text-zinc-400">{hint}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
