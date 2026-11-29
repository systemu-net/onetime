// Links: every link you've shared, what it did this week, and the controls
// you use every day.
//
// Built around the jobs people come here for, each with as few clicks as it
// can take:
// - make a link and copy it: paste, Enter (no dialog);
// - copy any link: one click on its row;
// - see what's working: people this week on every row, the best link on top;
// - see what needs a look: one tile, one click;
// - pause or resume: one visible click;
// - change where a link goes, or get its QR code: two clicks.
//
// People only, everywhere: bots and link previews are left out, as on Home.

import { useNotification } from "@/Notifications";
import { fetchCampaigns } from "@/apis/campaigns";
import {
  assignLinkToCampaign,
  createGovernedLink,
  deleteGovernedLink,
  fetchGovernanceLinkByCode,
  fetchGovernanceLinks,
  transitionLink,
} from "@/apis/governance";
import { cx, inputClass } from "@/components/copilot/classes";
import { Btn, Modal, Skeleton } from "@/components/copilot/ui";
import { Pagination } from "@/components/elements/Pagination";
import { GovernanceDrawer } from "@/components/governance/GovernanceDrawer";
import { NewGovernedLinkModal } from "@/components/governance/NewGovernedLinkModal";
import MainLayout from "@/components/layouts/MainLayout";
import { LinkRow } from "@/components/links/LinkRow";
import { DomainNudge } from "@/components/links/DomainNudge";
import { QuickShorten, type MadeLink } from "@/components/links/QuickShorten";
import { WeekStrip } from "@/components/links/WeekStrip";
import { CAMPAIGN_NEW_ROUTE, LINK_GROUPS_ROUTE, LINKS_ROUTE } from "@/routes";
import type { Campaign } from "@/types/campaigns";
import { GOV_SORT_OPTIONS } from "@/types/governance";
import type { CreateGovernedLinkPayload, GovernanceLink, LinkFilter, LinksSummary } from "@/types/governance";
import type { LinkStats, PaginationMeta } from "@/types/pagination";
import type { OpenFocus } from "@/utils/linkStatus";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useCookies } from "react-cookie";
import { Link, useLocation } from "react-router-dom";

const EMPTY_PAGE: PaginationMeta = { count: 0, page: 1, limit: 25, pages: 1, next: null, prev: null };
const EMPTY_STATS: LinkStats = { total: 0, active: 0, paused: 0, expired: 0, draft: 0, totalClicks: 0, attention: 0 };
const FILTERS: LinkFilter[] = ["all", "active", "paused", "draft", "expired", "attention"];

function readParams() {
  const params = new URLSearchParams(window.location.search);
  const state = params.get("state") as LinkFilter | null;
  const campaign = Number(params.get("campaign"));
  return {
    filter: state && FILTERS.includes(state) ? state : ("all" as LinkFilter),
    campaignId: Number.isFinite(campaign) && campaign > 0 ? campaign : null,
  };
}

/** Keep the address bar in step with what's on screen, so a refresh or a shared URL lands in the same place. */
function writeParams(change: Record<string, string | null>) {
  const params = new URLSearchParams(window.location.search);
  for (const [key, value] of Object.entries(change)) {
    if (value === null || value === "") params.delete(key);
    else params.set(key, value);
  }
  const qs = params.toString();
  window.history.replaceState(null, "", LINKS_ROUTE + (qs ? `?${qs}` : ""));
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export default function LinksPage() {
  const [cookies] = useCookies(["token"]);
  const token = cookies.token as string;
  const { addNotification } = useNotification();
  const location = useLocation();

  const [links, setLinks] = useState<GovernanceLink[] | null>(null);
  const [pagination, setPagination] = useState<PaginationMeta>(EMPTY_PAGE);
  const [stats, setStats] = useState<LinkStats>(EMPTY_STATS);
  const [summary, setSummary] = useState<LinksSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [sort, setSort] = useState("created_at:desc");
  const [filter, setFilter] = useState<LinkFilter>(() => readParams().filter);
  const [campaignId, setCampaignId] = useState<number | null>(() => readParams().campaignId);
  const [page, setPage] = useState(1);

  const [open, setOpen] = useState<{ link: GovernanceLink; focus: OpenFocus } | null>(null);
  const [flashId, setFlashId] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirmDelete, setConfirmDelete] = useState<GovernanceLink[] | null>(null);
  const [working, setWorking] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  // The customer's live own domains (go.yourbrand.com), for "make it on…" choices.
  const [liveDomains, setLiveDomains] = useState<{ id: number; hostname: string; default: boolean }[]>([]);

  const searchRef = useRef<HTMLInputElement>(null);
  const shortenRef = useRef<HTMLInputElement>(null);
  const lastOpened = useRef<string | null>(null);

  const toast = useCallback(
    (message: string, type: "success" | "info" | "error" | "warning" = "info") => addNotification(message, type),
    [addNotification],
  );

  // ── Loading ────────────────────────────────────────────────────────────────

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const [sortBy, order] = sort.split(":");
      const result = await fetchGovernanceLinks(token, {
        page,
        search: debouncedSearch || undefined,
        state: filter,
        sortBy,
        order,
        campaignId,
      });
      setLinks(result.links);
      setPagination(result.pagination);
      setStats(result.stats);
      setSummary(result.summary);
      setFailed(false);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, [token, page, debouncedSearch, filter, sort, campaignId]);

  useEffect(() => {
    void load();
  }, [load]);

  // Campaigns, for "Move to campaign" and the side panel.
  useEffect(() => {
    if (!token) return;
    fetchCampaigns(token)
      .then(setCampaigns)
      .catch(() => setCampaigns([]));
  }, [token]);

  // Keep the selection to links that are still on screen.
  useEffect(() => {
    if (!links) return;
    setSelected((current) => new Set([...current].filter((id) => links.some((l) => l.id === id))));
  }, [links]);

  // ── Opening a link (row, menu, ?lookup= from Home or a campaign) ───────────

  const openLink = useCallback((link: GovernanceLink, focus?: OpenFocus) => {
    setOpen({ link, focus });
    lastOpened.current = link.id;
    writeParams({ lookup: link.lookup_code });
  }, []);

  const openByCode = useCallback(
    async (code: string, focus?: OpenFocus) => {
      const onPage = links?.find((l) => l.lookup_code === code);
      if (onPage) return openLink(onPage, focus);
      const fetched = await fetchGovernanceLinkByCode(token, code);
      if (fetched) openLink(fetched, focus);
      else toast("That link wasn't found on this account.", "warning");
    },
    [links, openLink, token, toast],
  );

  useEffect(() => {
    if (!token) return;
    const query = new URLSearchParams(location.search);
    const code = query.get("lookup");
    // Home's share step opens its link on the QR code (?focus=qr).
    const focus = query.get("focus") === "qr" ? "qr" : undefined;
    if (focus) writeParams({ focus: null });
    if (code && open?.link.lookup_code !== code) void openByCode(code, focus);
    // Only when the address changes (a link from Home or a campaign), not on every list reload.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.search, token]);

  const closeLink = useCallback(() => {
    setOpen(null);
    writeParams({ lookup: null });
    const id = lastOpened.current;
    if (!id) return;
    setFlashId(id);
    requestAnimationFrame(() => document.querySelector(`[data-link-id="${id}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" }));
  }, []);

  useEffect(() => {
    if (!flashId) return;
    const timer = setTimeout(() => setFlashId(null), 1100);
    return () => clearTimeout(timer);
  }, [flashId]);

  // "/" jumps to search, as on most tools people already use — also from the
  // Shorten box while it's empty (no web address starts with "/").
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.metaKey || event.ctrlKey) return;
      const target = event.target as HTMLElement;
      const emptyShortenBox = target === shortenRef.current && !shortenRef.current?.value;
      if (!emptyShortenBox && target.closest("input, textarea, select, [contenteditable=true]")) return;
      event.preventDefault();
      searchRef.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  // ── Changing links ─────────────────────────────────────────────────────────

  const patchLink = useCallback((id: string, patch: Partial<GovernanceLink>) => {
    setLinks((current) => current?.map((l) => (l.id === id ? { ...l, ...patch } : l)) ?? current);
    setOpen((current) => (current?.link.id === id ? { ...current, link: { ...current.link, ...patch } } : current));
  }, []);

  const togglePause = useCallback(
    async (link: GovernanceLink) => {
      const next = link.state === "paused" ? "active" : "paused";
      try {
        await transitionLink(token, link.lookup_code, next, next === "paused" ? "Paused from the Links page" : "Resumed from the Links page");
        patchLink(link.id, { state: next });
        const name = link.title || link.short.replace(/^https?:\/\//, "");
        toast(
          next === "paused"
            ? `Paused “${name}”. ${link.pausedRedirectUrl ? "People go to your backup page" : "People see “link not found”"} until you resume it.`
            : `“${name}” is live again.`,
          next === "paused" ? "info" : "success",
        );
        void load();
      } catch (error) {
        toast((error as Error).message, "error");
      }
    },
    [token, patchLink, toast, load],
  );

  const afterCreate = useCallback(
    (made: MadeLink) => {
      // The new link is the newest: show it on top, unless a filter or search hides it.
      setFilter("all");
      setCampaignId(null);
      setSearch("");
      setDebouncedSearch("");
      setSort("created_at:desc");
      setPage(1);
      writeParams({ state: null, campaign: null });
      setFlashId(made.code);
      void load();
    },
    [load],
  );

  const createWithOptions = useCallback(
    async (payload: CreateGovernedLinkPayload) => {
      setCreating(true);
      try {
        const link = await createGovernedLink(token, payload);
        setMoreOpen(false);
        let copied = false;
        try {
          await navigator.clipboard.writeText(link.short);
          copied = true;
        } catch {
          /* the row has a Copy button */
        }
        toast(copied ? `Made and copied ${link.short.replace(/^https?:\/\//, "")}` : "Link made.", "success");
        afterCreate({ code: link.lookup_code, shortUrl: link.short, destination: link.dest });
      } catch (error) {
        toast((error as Error).message, "error");
      } finally {
        setCreating(false);
      }
    },
    [token, toast, afterCreate],
  );

  const selectedLinks = useMemo(() => (links ?? []).filter((l) => selected.has(l.id)), [links, selected]);

  const runBulk = useCallback(
    async (label: string, action: (link: GovernanceLink) => Promise<unknown>, targets = selectedLinks) => {
      if (targets.length === 0) {
        toast("None of the selected links can be changed that way.", "info");
        return;
      }
      setWorking(true);
      try {
        const results = await Promise.allSettled(targets.map(action));
        const failedCount = results.filter((r) => r.status === "rejected").length;
        const done = targets.length - failedCount;
        if (done > 0) toast(`${label} ${plural(done, "link")}.`, failedCount ? "warning" : "success");
        if (failedCount > 0) toast(`${plural(failedCount, "link")} couldn't be changed. Try again.`, "error");
        setSelected(new Set());
        await load();
      } finally {
        setWorking(false);
      }
    },
    [selectedLinks, toast, load],
  );

  const deleteLinks = useCallback(async () => {
    if (!confirmDelete) return;
    const targets = confirmDelete;
    await runBulk("Deleted", (link) => deleteGovernedLink(token, link.lookup_code), targets);
    if (open && targets.some((l) => l.id === open.link.id)) setOpen(null);
    setConfirmDelete(null);
  }, [confirmDelete, runBulk, token, open]);

  // ── Filters ────────────────────────────────────────────────────────────────

  const chooseFilter = (next: LinkFilter) => {
    setFilter(next);
    setPage(1);
    writeParams({ state: next === "all" ? null : next });
  };

  const chooseCampaign = (value: string) => {
    const id = value ? Number(value) : null;
    setCampaignId(id);
    setPage(1);
    writeParams({ campaign: id ? String(id) : null });
  };

  const counts: Record<LinkFilter, number> = {
    all: stats.total,
    active: stats.active,
    paused: stats.paused,
    draft: stats.draft,
    expired: stats.expired,
    archived: 0,
    attention: stats.attention,
  };
  const FILTER_LABEL: Record<LinkFilter, string> = {
    all: "All",
    active: "Live",
    paused: "Paused",
    draft: "Drafts",
    expired: "Ended",
    archived: "Archived",
    attention: "Needs a look",
  };
  const filtersShown = FILTERS.filter((f) => f === "all" || f === filter || counts[f] > 0);
  const narrowed = filter !== "all" || campaignId !== null || debouncedSearch !== "";
  const allSelected = (links?.length ?? 0) > 0 && links!.every((l) => selected.has(l.id));

  const clearFilters = () => {
    setSearch("");
    setDebouncedSearch("");
    setCampaignId(null);
    chooseFilter("all");
    writeParams({ campaign: null });
  };

  return (
    <MainLayout>
      <div className="tly-ui min-h-full bg-canvas font-sans text-ink dark:bg-zinc-950 dark:text-zinc-100">
        <div className="mx-auto w-full max-w-[1280px] px-4 pb-16 pt-2 sm:px-7">
          {/* 1 — what this page is for */}
          <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-0">
              <h1 className="font-display text-[32px] font-bold leading-[1.05] tracking-[-0.03em] sm:text-[38px]">Links</h1>
              <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-ink-2 dark:text-zinc-300">
                Every link you've shared, how many people it brought this week, and the controls you need — without
                leaving the page.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                to={LINK_GROUPS_ROUTE}
                className="rounded-full px-3 py-2 text-[13px] font-medium text-ink-2 underline-offset-2 hover:underline dark:text-zinc-300"
              >
                Link groups
              </Link>
              <Link
                to={CAMPAIGN_NEW_ROUTE}
                className="rounded-full bg-ink px-4 py-2 text-[13px] font-medium text-canvas-2 transition hover:bg-ink-2 dark:bg-zinc-100 dark:text-zinc-900"
              >
                Plan a campaign
              </Link>
            </div>
          </header>

          {/* 2 — make a link without leaving */}
          <QuickShorten
            token={token}
            inputRef={shortenRef}
            showMadeToday={false}
            footer={
              <DomainNudge
                token={token}
                onOverview={(overview) => setLiveDomains(overview.domains.filter((d) => d.status === "live"))}
              />
            }
            onCreated={afterCreate}
            onOpenSettings={(code) => void openByCode(code)}
            aside={
              <button
                type="button"
                onClick={() => setMoreOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12.5px] font-medium text-white/70 transition hover:bg-white/10 hover:text-white"
              >
                <SlidersHorizontal className="size-3.5" aria-hidden="true" /> Name, schedule or limit
              </button>
            }
          />

          {/* 3 — the week in four answers */}
          <div className="mt-5">
            <WeekStrip
              summary={summary}
              attentionActive={filter === "attention"}
              onOpenLink={(code) => void openByCode(code)}
              onShowAttention={() => chooseFilter(filter === "attention" ? "all" : "attention")}
            />
          </div>

          {/* 4 — the links */}
          <section aria-labelledby="links-heading" className="mt-6 rounded-bento bg-canvas-2 shadow-bento-sm dark:bg-zinc-900">
            <h2 id="links-heading" className="sr-only">
              Your links
            </h2>

            {/* Filters: chips with counts, campaign, sort, search */}
            <div className="flex flex-col gap-3 border-b border-dashline px-4 py-4 dark:border-zinc-800 sm:px-5 xl:flex-row xl:items-center">
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Show">
                {filtersShown.map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => chooseFilter(f)}
                    aria-pressed={filter === f}
                    className={cx(
                      "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-medium transition",
                      filter === f
                        ? "bg-ink text-canvas-2 dark:bg-zinc-100 dark:text-zinc-900"
                        : f === "attention"
                          ? "bg-sun-2 text-sun-d hover:bg-sun dark:bg-sun-d/25 dark:text-sun"
                          : "bg-ink/[0.05] text-ink-2 hover:bg-ink/[0.09] dark:bg-white/10 dark:text-zinc-300",
                    )}
                  >
                    {FILTER_LABEL[f]}
                    <span className={cx("tabular-nums", filter === f ? "opacity-70" : "opacity-60")}>{counts[f]}</span>
                  </button>
                ))}
              </div>

              <div className="flex flex-1 flex-wrap items-center gap-2 xl:justify-end">
                {(summary?.campaigns.length ?? 0) > 0 && (
                  <select
                    aria-label="Show one campaign"
                    value={campaignId ?? ""}
                    onChange={(e) => chooseCampaign(e.target.value)}
                    className={cx(inputClass, "!w-auto max-w-[220px] !rounded-full !py-1.5 text-[13px]")}
                  >
                    <option value="">All campaigns</option>
                    {summary!.campaigns.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.links})
                      </option>
                    ))}
                  </select>
                )}
                <select
                  aria-label="Sort"
                  value={sort}
                  onChange={(e) => {
                    setSort(e.target.value);
                    setPage(1);
                  }}
                  className={cx(inputClass, "!w-auto !rounded-full !py-1.5 text-[13px]")}
                >
                  {GOV_SORT_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
                <label className="relative min-w-[200px] flex-1 xl:max-w-[280px]">
                  <span className="sr-only">Search links</span>
                  <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-4" aria-hidden="true" />
                  <input
                    ref={searchRef}
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    onKeyDown={(e) => e.key === "Escape" && setSearch("")}
                    placeholder="Find a link, a page or a code"
                    className={cx(inputClass, "!rounded-full !py-1.5 pl-9 pr-9 text-[13px]")}
                  />
                  <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded border border-dashline px-1.5 font-mono text-[10.5px] text-ink-4 sm:block dark:border-zinc-700">
                    /
                  </kbd>
                </label>
              </div>
            </div>

            {/* Column heads, or what to do with the selected links */}
            {selected.size > 0 ? (
              <div className="flex flex-wrap items-center gap-2 border-b border-dashline bg-lilac-2/50 px-4 py-2.5 dark:border-zinc-800 dark:bg-violetBrand/10 sm:px-5">
                <span className="mr-1 text-[13px] font-semibold">{plural(selected.size, "link")} selected</span>
                <Btn
                  size="sm"
                  variant="soft"
                  disabled={working}
                  onClick={() =>
                    void runBulk("Paused", (l) => transitionLink(token, l.lookup_code, "paused", "Paused from the Links page"), selectedLinks.filter((l) => l.state === "active"))
                  }
                >
                  Pause
                </Btn>
                <Btn
                  size="sm"
                  variant="soft"
                  disabled={working}
                  onClick={() =>
                    void runBulk("Resumed", (l) => transitionLink(token, l.lookup_code, "active", "Resumed from the Links page"), selectedLinks.filter((l) => l.state === "paused"))
                  }
                >
                  Resume
                </Btn>
                {campaigns.some((c) => !c.isDefault) && (
                  <select
                    aria-label="Move to campaign"
                    value=""
                    disabled={working}
                    onChange={(e) => {
                      const value = e.target.value;
                      if (!value) return;
                      const id = value === "none" ? null : Number(value);
                      const name = id === null ? "no campaign" : (campaigns.find((c) => c.id === id)?.name ?? "the campaign");
                      void runBulk(`Moved to ${name}:`, (l) => assignLinkToCampaign(token, l.lookup_code, id));
                    }}
                    className={cx(inputClass, "!w-auto !rounded-full !py-1 text-[12.5px]")}
                  >
                    <option value="">Move to campaign…</option>
                    {campaigns.filter((c) => !c.isDefault).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                    <option value="none">No campaign</option>
                  </select>
                )}
                <Btn size="sm" variant="danger" disabled={working} onClick={() => setConfirmDelete(selectedLinks)}>
                  Delete
                </Btn>
                <button
                  type="button"
                  onClick={() => setSelected(new Set())}
                  className="ml-auto inline-flex items-center gap-1 rounded-full px-2 py-1 text-[12.5px] text-ink-3 hover:text-ink dark:text-zinc-400"
                >
                  <X className="size-3.5" aria-hidden="true" /> Clear
                </button>
              </div>
            ) : (
              links &&
              links.length > 0 && (
                <div className="hidden items-center gap-5 border-b border-dashline px-5 py-2.5 text-[12px] font-medium text-ink-3 md:flex dark:border-zinc-800 dark:text-zinc-400">
                  <div className="flex flex-1 items-center gap-3">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      onChange={() => setSelected(allSelected ? new Set() : new Set(links.map((l) => l.id)))}
                      aria-label="Select every link on this page"
                      className="size-4 cursor-pointer rounded border-ink/25 text-violetBrand accent-violetBrand focus:ring-violetBrand dark:border-white/25 dark:bg-zinc-900 dark:[color-scheme:dark]"
                    />
                    <span>
                      {narrowed
                        ? `${plural(pagination.count, "link")} shown`
                        : plural(stats.total, "link")}
                      {loading && <span className="ml-2 text-ink-4">updating…</span>}
                    </span>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="w-[168px]">People this week</span>
                    <span className="w-[104px]">Status</span>
                    <span className="w-[68px]" />
                  </div>
                </div>
              )
            )}

            {links === null ? (
              failed ? (
                <div className="px-6 py-10 text-center">
                  <p className="text-[14.5px] text-ink-2 dark:text-zinc-300">Couldn't load your links.</p>
                  <Btn size="sm" variant="soft" className="mt-3" onClick={() => void load()}>
                    Try again
                  </Btn>
                </div>
              ) : (
                <div className="space-y-3 p-5">
                  {[0, 1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-[72px] w-full" />
                  ))}
                </div>
              )
            ) : links.length === 0 ? (
              stats.total === 0 ? (
                <div className="px-6 py-12 text-center">
                  <p className="font-display text-[20px] font-bold">Your links will live here</p>
                  <p className="mx-auto mt-2 max-w-md text-[14px] leading-relaxed text-ink-3 dark:text-zinc-400">
                    Paste a long link in the box above — it's shortened and copied in one go. Or plan a campaign and
                    thin.ly makes a tracked link for every channel.
                  </p>
                  <div className="mt-4 flex justify-center gap-2">
                    <Btn size="sm" variant="brand" onClick={() => shortenRef.current?.focus()}>
                      Make my first link
                    </Btn>
                    <Link to={CAMPAIGN_NEW_ROUTE} className="rounded-full px-3 py-1.5 text-[12.5px] font-medium text-ink-2 underline-offset-2 hover:underline">
                      Plan a campaign
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="px-6 py-10 text-center">
                  <p className="text-[14.5px] text-ink-2 dark:text-zinc-300">
                    {filter === "attention" ? "Nothing needs a look right now." : "No links match."}
                  </p>
                  {narrowed && (
                    <Btn size="sm" variant="soft" className="mt-3" onClick={clearFilters}>
                      Show all links
                    </Btn>
                  )}
                </div>
              )
            ) : (
              <ul className={cx("divide-y divide-dashline dark:divide-zinc-800", loading && "opacity-70 transition-opacity")}>
                {links.map((link) => (
                  <LinkRow
                    key={link.id}
                    link={link}
                    selected={selected.has(link.id)}
                    flashing={flashId === link.id}
                    onToggleSelect={() =>
                      setSelected((current) => {
                        const next = new Set(current);
                        if (next.has(link.id)) next.delete(link.id);
                        else next.add(link.id);
                        return next;
                      })
                    }
                    onOpen={(focus) => openLink(link, focus)}
                    onTogglePause={() => togglePause(link)}
                    onDelete={() => setConfirmDelete([link])}
                    onShowCampaign={(id) => chooseCampaign(String(id))}
                  />
                ))}
              </ul>
            )}

            {links && links.length > 0 && (
              <div className="border-t border-dashline px-4 dark:border-zinc-800 sm:px-5">
                <Pagination meta={pagination} onChange={setPage} />
              </div>
            )}
          </section>

          <p className="mt-3 px-1 text-[12px] text-ink-4 dark:text-zinc-500">
            People only — bots and link previews are left out. Changes to a link apply on its next click.
          </p>
        </div>
      </div>

      {open && (
        <GovernanceDrawer
          key={open.link.id}
          link={open.link}
          focus={open.focus}
          onClose={closeLink}
          onUpdate={patchLink}
          onDelete={() => {
            setOpen(null);
            void load();
          }}
          onToast={toast}
        />
      )}

      <NewGovernedLinkModal
        isOpen={moreOpen}
        isSubmitting={creating}
        onClose={() => setMoreOpen(false)}
        onSubmit={createWithOptions}
        domains={liveDomains}
      />

      <Modal
        open={confirmDelete !== null}
        onClose={() => setConfirmDelete(null)}
        title={confirmDelete?.length === 1 ? "Delete this link?" : `Delete ${plural(confirmDelete?.length ?? 0, "link")}?`}
        footer={
          <>
            <Btn variant="ghost" onClick={() => setConfirmDelete(null)}>
              Keep
            </Btn>
            <Btn variant="danger" loading={working} onClick={() => void deleteLinks()}>
              Delete
            </Btn>
          </>
        }
      >
        <p className="text-[14px] leading-relaxed text-ink-2 dark:text-zinc-300">
          {confirmDelete?.length === 1
            ? `${confirmDelete[0].short.replace(/^https?:\/\//, "")} will stop working for everyone who has it, and its history goes with it.`
            : "These links will stop working for everyone who has them, and their history goes with them."}{" "}
          This can't be undone — pausing keeps the history and can be undone any time.
        </p>
      </Modal>
    </MainLayout>
  );
}
