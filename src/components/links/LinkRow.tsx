// One link on the Links page. Everything someone does with a link many times a
// day is on the row itself, visible without hovering:
// - Copy, right next to the short link;
// - people this week, day by day, against last week;
// - its status, with one click to pause or resume.
// The menu holds the rest. Clicking the row opens the link's side panel.

import { cx } from "@/components/copilot/classes";
import { CopyButton, Pill } from "@/components/copilot/ui";
import type { GovernanceLink } from "@/types/governance";
import { linkStatus, type OpenFocus } from "@/utils/linkStatus";
import { displayAddress, hostOf } from "@/utils/webAddress";
import { Menu, MenuButton, MenuItem, MenuItems } from "@headlessui/react";
import { AlertTriangle, ArrowDownRight, ArrowUpRight, ExternalLink, Globe, Minus, MoreHorizontal, Pause, PenLine, Play, QrCode, Trash2 } from "lucide-react";
import { useState } from "react";

/**
 * A campaign link is named "<campaign> · <channel>". The row already shows the
 * campaign, so the channel becomes the name instead of repeating it.
 */
function rowTitle(link: GovernanceLink): { title: string; channelIsTitle: boolean } {
  const campaign = link.campaignInfo?.name;
  if (campaign && link.title?.startsWith(campaign)) {
    const rest = link.title.slice(campaign.length).replace(/^\s*[·—–:|-]\s*/, "").trim();
    if (rest) return { title: rest, channelIsTitle: true };
  }
  return { title: link.title || displayAddress(link.dest) || link.lookup_code, channelIsTitle: false };
}

const money = (cents: number, currency: string) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: cents % 100 === 0 ? 0 : 2 }).format(cents / 100);

export function LinkRow({
  link,
  selected,
  flashing,
  onToggleSelect,
  onOpen,
  onTogglePause,
  onDelete,
  onShowCampaign,
}: {
  link: GovernanceLink;
  selected: boolean;
  flashing: boolean;
  onToggleSelect: () => void;
  onOpen: (focus?: OpenFocus) => void;
  onTogglePause: () => Promise<void>;
  onDelete: () => void;
  /** Narrow the list to this link's campaign. */
  onShowCampaign?: (campaignId: number) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [iconFailed, setIconFailed] = useState(false);
  const status = linkStatus(link);
  const host = hostOf(link.dest);
  const { title, channelIsTitle } = rowTitle(link);
  const canToggle = link.state === "active" || link.state === "paused";

  const togglePause = async () => {
    setBusy(true);
    try {
      await onTogglePause();
    } finally {
      setBusy(false);
    }
  };

  // Clicks on the row open the side panel; its own buttons and links don't.
  const openFromRow = (event: React.MouseEvent) => {
    if ((event.target as HTMLElement).closest("button, a, input, [role=menu]")) return;
    onOpen();
  };

  return (
    <li
      data-link-id={link.id}
      onClick={openFromRow}
      className={cx(
        "group relative flex cursor-pointer flex-col gap-3 px-4 py-4 transition-colors sm:px-5 md:flex-row md:items-center md:gap-5",
        "hover:bg-ink/[0.025] dark:hover:bg-white/[0.03]",
        selected && "bg-lilac-2/60 hover:bg-lilac-2/70 dark:bg-violetBrand/15",
        flashing && "tly-row-flash",
      )}
    >
      {/* Who it is: name, the short link with Copy, where it goes, its campaign */}
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <input
          type="checkbox"
          checked={selected}
          onChange={onToggleSelect}
          aria-label={`Select ${title}`}
          className="mt-1 hidden size-4 shrink-0 cursor-pointer rounded border-ink/25 text-violetBrand accent-violetBrand focus:ring-violetBrand md:block dark:border-white/25 dark:bg-zinc-900 dark:[color-scheme:dark]"
        />
        <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-canvas ring-1 ring-ink/10 dark:bg-zinc-800 dark:ring-white/10">
          {host && !iconFailed ? (
            <img
              src={`https://www.google.com/s2/favicons?sz=64&domain_url=${host}`}
              alt=""
              width={20}
              height={20}
              loading="lazy"
              className="size-5"
              onError={() => setIconFailed(true)}
            />
          ) : (
            <Globe className="size-4 text-ink-3" aria-hidden="true" />
          )}
        </span>

        <div className="min-w-0 flex-1">
          <div className="truncate text-[15px] font-semibold text-ink dark:text-zinc-100" title={link.title ?? title}>
            {title}
          </div>
          <div className="mt-1 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-mono text-[13px] font-medium text-violetBrand dark:text-lilac">{link.short.replace(/^https?:\/\//, "")}</span>
            <CopyButton text={link.short} label="Copy" variant="soft" size="sm" className="!px-2.5 !py-1 text-[12px]" />
            <span className="min-w-0 basis-full truncate text-[12.5px] text-ink-3 dark:text-zinc-400 lg:basis-auto lg:flex-1" title={link.dest}>
              → {displayAddress(link.dest)}
            </span>
          </div>

          {(link.campaignInfo || link.results || link.attention.length > 0) && (
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {link.campaignInfo && (
                <button
                  type="button"
                  onClick={() => onShowCampaign?.(link.campaignInfo!.id)}
                  title="Show this campaign's links"
                  className="inline-flex max-w-full items-center gap-1.5 truncate rounded-full bg-ink/[0.05] px-2.5 py-0.5 text-[11.5px] font-medium text-ink-2 transition hover:bg-ink/[0.1] dark:bg-white/10 dark:text-zinc-300 dark:hover:bg-white/15"
                >
                  <span className="size-2 shrink-0 rounded-full" style={{ background: link.campaignInfo.color }} aria-hidden="true" />
                  <span className="truncate">
                    {link.campaignInfo.name}
                    {link.channel && !channelIsTitle && <span className="text-ink-3 dark:text-zinc-400"> · {link.channel.name}</span>}
                  </span>
                </button>
              )}
              {link.results && link.results.count > 0 && (
                <Pill tone="good">
                  {link.results.valueCents > 0 ? `${money(link.results.valueCents, link.results.currency)} · ` : ""}
                  {link.results.count} {link.results.count === 1 ? "result" : "results"}
                </Pill>
              )}
              {link.attention.map((reason) => (
                <Pill key={reason.key} tone={reason.key === "unsafe" ? "bad" : "warn"} className="!whitespace-normal">
                  <AlertTriangle className="size-3 shrink-0" aria-hidden="true" /> {reason.text}
                </Pill>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* How it's doing, and what state it's in */}
      <div className="flex items-center gap-3 md:gap-4">
        <WeekCell link={link} />
        <div className="shrink-0 md:w-[104px]">
          <Pill tone={status.tone} dot>
            {status.label}
          </Pill>
          {status.note && <div className="mt-1 pl-1 text-[11px] text-ink-4 dark:text-zinc-500">{status.note}</div>}
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-1 md:ml-0">
          {canToggle ? (
            <button
              type="button"
              onClick={togglePause}
              disabled={busy}
              title={link.state === "paused" ? "Resume — it works again on the next click" : "Pause — nobody reaches the page until you resume"}
              aria-label={link.state === "paused" ? `Resume ${title}` : `Pause ${title}`}
              className={cx(
                "inline-flex size-8 items-center justify-center rounded-full transition disabled:opacity-50",
                link.state === "paused"
                  ? "bg-mint-2 text-mint-d hover:bg-mint dark:bg-mint-d/25 dark:text-mint"
                  : "text-ink-3 hover:bg-ink/[0.06] hover:text-ink dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-white",
              )}
            >
              {link.state === "paused" ? <Play className="size-4" aria-hidden="true" /> : <Pause className="size-4" aria-hidden="true" />}
            </button>
          ) : (
            <span className="size-8" aria-hidden="true" />
          )}
          <Menu>
            <MenuButton
              aria-label={`More for ${title}`}
              className="inline-flex size-8 items-center justify-center rounded-full text-ink-3 transition hover:bg-ink/[0.06] hover:text-ink data-[open]:bg-ink/[0.06] dark:text-zinc-400 dark:hover:bg-white/10"
            >
              <MoreHorizontal className="size-4" aria-hidden="true" />
            </MenuButton>
            <MenuItems
              anchor="bottom end"
              className="tly-ui z-[70] w-56 rounded-2xl bg-canvas-2 p-1.5 text-[13.5px] text-ink shadow-bento ring-1 ring-ink/10 focus:outline-none dark:bg-zinc-900 dark:text-zinc-100 dark:ring-white/10 [--anchor-gap:6px]"
            >
              <MenuItem>
                <a href={link.short} target="_blank" rel="noreferrer" className={MENU_ITEM}>
                  <ExternalLink className="size-4 text-ink-3" aria-hidden="true" /> Open link
                </a>
              </MenuItem>
              <MenuItem>
                <button type="button" onClick={() => onOpen("destination")} className={MENU_ITEM}>
                  <PenLine className="size-4 text-ink-3" aria-hidden="true" /> Change where it goes
                </button>
              </MenuItem>
              <MenuItem>
                <button type="button" onClick={() => onOpen("qr")} className={MENU_ITEM}>
                  <QrCode className="size-4 text-ink-3" aria-hidden="true" /> QR code
                </button>
              </MenuItem>
              <div className="my-1 h-px bg-dashline dark:bg-zinc-800" />
              <MenuItem>
                <button type="button" onClick={onDelete} className={cx(MENU_ITEM, "text-coral-d dark:text-coral")}>
                  <Trash2 className="size-4" aria-hidden="true" /> Delete
                </button>
              </MenuItem>
            </MenuItems>
          </Menu>
        </div>
      </div>
    </li>
  );
}

const MENU_ITEM =
  "flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left data-[focus]:bg-ink/[0.06] dark:data-[focus]:bg-white/10";

/** People this week: seven days as bars (today last), the total, and against last week. */
function WeekCell({ link }: { link: GovernanceLink }) {
  const max = Math.max(1, ...link.dailyPeople);
  const Arrow = link.change?.direction === "up" ? ArrowUpRight : link.change?.direction === "down" ? ArrowDownRight : Minus;
  const days = link.dailyPeople.map((n, i) => `${i === 6 ? "today" : `${6 - i}d ago`}: ${n}`).join(", ");
  return (
    <div className="min-w-0 flex-1 md:w-[168px] md:flex-none md:shrink-0">
      <div className="flex items-end gap-2.5">
        <div className="flex h-6 items-end gap-[3px]" role="img" aria-label={`People per day, last 7 days — ${days}`}>
          {link.dailyPeople.map((n, i) => (
            <span
              key={i}
              className={cx("w-[5px] rounded-sm", i === 6 ? "bg-violetBrand" : "bg-violetBrand/35 dark:bg-violetBrand/50", n === 0 && "opacity-40")}
              style={{ height: `${n === 0 ? 2 : Math.max(5, (n / max) * 24)}px` }}
            />
          ))}
        </div>
        <div className="text-[14px] font-semibold leading-none tabular-nums text-ink dark:text-zinc-100">
          {link.peopleWeek.toLocaleString("en-US")}{" "}
          <span className="text-[12px] font-normal text-ink-3 dark:text-zinc-400">{link.peopleWeek === 1 ? "person" : "people"}</span>
        </div>
      </div>
      <div
        className={cx(
          "mt-1 flex items-center gap-0.5 text-[11.5px] leading-tight md:truncate",
          link.change?.direction === "up" && "text-mint-d dark:text-mint",
          link.change?.direction === "down" && "text-coral-d dark:text-coral",
          (!link.change || link.change.direction === "flat") && "text-ink-4 dark:text-zinc-500",
        )}
        title={link.change?.text ?? "No clicks this week or last"}
      >
        {link.change ? (
          <>
            <Arrow className="size-3 shrink-0" aria-hidden="true" /> {link.change.text}
          </>
        ) : (
          "none this week or last"
        )}
      </div>
    </div>
  );
}
