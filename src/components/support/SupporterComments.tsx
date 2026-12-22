// The supporters wall on a creator's public page, laid out like YouTube
// comments: a count with "Sort by", a prompt to add your own message, each
// supporter with what they gave and what they said, and the creator's reply
// threaded underneath. Older supporters load a page at a time.

import { fetchSupporterWall } from "@/apis/support";
import { ApiError } from "@/apis/copilot";
import { cx } from "@/components/copilot/classes";
import type { PublicSupport, WallEntry, WallSort } from "@/types/support";
import { Menu, MenuButton, MenuItem, MenuItems } from "@headlessui/react";
import { Check, ChevronDown, ListFilter } from "lucide-react";
import { useRef, useState } from "react";
import {
  ClampedText,
  CommentThread,
  LetterAvatar,
  OwnerReply,
  type Owner,
  RepliesToggle,
  SupportChip,
} from "./comments";
import { fullDate, timeAgo } from "@/utils/timeAgo";
import { revealSection } from "@/components/profile/layout";

const SORTS: { key: WallSort; label: string; hint: string }[] = [
  { key: "newest", label: "Newest first", hint: "The latest support at the top" },
  { key: "top", label: "Top supporters", hint: "The biggest support at the top" },
];

/** Focus the support card's message box, so the prompt leads somewhere real.
 * On phones the card is in the closed sheet: ask the page to open it there. */
function focusSupportMessage() {
  const box = document.getElementById("support-message") as HTMLTextAreaElement | null;
  if (!box || box.offsetParent === null) {
    revealSection("support", "support-message");
    return;
  }
  box.scrollIntoView({ behavior: "smooth", block: "center" });
  box.focus({ preventScroll: true });
}

/** Supporters shown at first in the page's support column. */
const COMPACT_SHOWN = 5;

function entryKey(entry: WallEntry, index: number): string {
  return entry.key ?? `${entry.paid_at}-${entry.name}-${index}`;
}

export default function SupporterComments({
  handle,
  support,
  owner,
  compact = false,
  hidePrompt = false,
}: {
  handle: string;
  support: PublicSupport;
  owner: Owner;
  /** In the page's support column: a card, smaller pictures. */
  compact?: boolean;
  /** No "Add a message" prompt (the creator's own page). */
  hidePrompt?: boolean;
}) {
  const avatarSize = compact ? 32 : 40;
  const firstTotal = support.recent_total ?? support.recent.length;
  const [sort, setSort] = useState<WallSort>("newest");
  const [entries, setEntries] = useState<WallEntry[]>(support.recent);
  const [total, setTotal] = useState(firstTotal);
  const [nextPage, setNextPage] = useState<number | null>(firstTotal > support.recent.length ? 2 : null);
  const [loading, setLoading] = useState<"sort" | "more" | null>(null);
  const [error, setError] = useState<string | null>(null);
  // In the support column, the latest few first: the column stays short.
  const [expanded, setExpanded] = useState(!compact);
  // Answers that arrive after the visitor changed the order are dropped.
  const request = useRef(0);

  if (support.recent.length === 0) return null;
  const shown = expanded ? entries : entries.slice(0, COMPACT_SHOWN);
  const hiddenLoaded = entries.length - shown.length;

  const load = async (nextSort: WallSort, page: number) => {
    const ticket = ++request.current;
    setLoading(page === 1 ? "sort" : "more");
    setError(null);
    try {
      const result = await fetchSupporterWall(handle, nextSort, page);
      if (ticket !== request.current) return;
      setEntries((current) => {
        if (page === 1) return result.supporters;
        const seen = new Set(current.map(entryKey));
        return [...current, ...result.supporters.filter((entry, index) => !seen.has(entryKey(entry, current.length + index)))];
      });
      setTotal(result.total);
      setNextPage(result.next_page);
    } catch (err) {
      if (ticket === request.current) setError(err instanceof ApiError ? err.message : "Couldn't load more supporters.");
    } finally {
      if (ticket === request.current) setLoading(null);
    }
  };

  const changeSort = (next: WallSort) => {
    if (next === sort) return;
    setSort(next);
    load(next, 1);
  };

  return (
    <section
      aria-labelledby="supporters-heading"
      className={cx(
        "tly-ui w-full font-sans text-ink",
        compact ? "rounded-[22px] bg-white p-5 shadow-bento ring-1 ring-black/5" : "mx-auto mt-12 max-w-[760px]",
      )}
    >
      {/* ── 13 supporters   ≡ Sort by ── */}
      <div className={cx("flex flex-wrap items-center gap-y-2", compact ? "justify-between gap-x-4" : "gap-x-8")}>
        <h2 id="supporters-heading" className="font-display text-[20px] font-bold tracking-[-0.01em]">
          {total.toLocaleString()} {total === 1 ? "contribution" : "contributions"}
        </h2>
        <Menu>
          <MenuButton className="-ml-2 inline-flex items-center gap-2 rounded-full px-2 py-1 text-[14px] font-medium text-ink transition hover:bg-black/5 focus:outline-none data-[focus]:outline data-[focus]:outline-2 data-[focus]:outline-violetBrand">
            <ListFilter className="h-5 w-5" aria-hidden="true" />
            Sort by
            <span className="sr-only">, now {SORTS.find((option) => option.key === sort)?.label}</span>
          </MenuButton>
          <MenuItems
            anchor="bottom start"
            className="tly-ui z-50 mt-1 w-60 rounded-xl bg-white py-2 font-sans text-ink shadow-[0_8px_30px_rgba(0,0,0,0.14)] ring-1 ring-black/5 focus:outline-none"
          >
            {SORTS.map((option) => (
              <MenuItem key={option.key}>
                <button
                  type="button"
                  onClick={() => changeSort(option.key)}
                  className="flex w-full items-start gap-3 px-4 py-2.5 text-left data-[focus]:bg-zinc-100"
                >
                  <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center">
                    {sort === option.key && <Check className="h-4 w-4" aria-label="Selected" />}
                  </span>
                  <span>
                    <span className="block text-[14px] font-medium">{option.label}</span>
                    <span className="block text-[12px] text-ink-3">{option.hint}</span>
                  </span>
                </button>
              </MenuItem>
            ))}
          </MenuItems>
        </Menu>
      </div>

      {/* ── Add a message ── */}
      {!hidePrompt && (
        <div className={cx("flex items-center gap-3 sm:gap-4", compact ? "mt-4" : "mt-6")}>
          <LetterAvatar name="You" anonymous size={avatarSize} />
          <button
            type="button"
            onClick={focusSupportMessage}
            className="flex-1 border-b border-zinc-300 pb-1.5 text-left text-[14px] text-ink-3 transition hover:border-ink hover:text-ink-2 focus:outline-none focus-visible:border-violetBrand"
          >
            Add a message with your support…
          </button>
        </div>
      )}

      {/* ── The wall ── */}
      <ul
        className={cx(
          "transition-opacity",
          compact ? "mt-5 space-y-4" : "mt-8 space-y-6",
          loading === "sort" && "pointer-events-none opacity-50",
        )}
        aria-busy={loading !== null}
      >
        {shown.map((entry, index) => {
          const anonymous = entry.name === "Someone";
          return (
            <CommentThread
              key={entryKey(entry, index)}
              avatar={<LetterAvatar name={entry.name} anonymous={anonymous} size={avatarSize} />}
              replies={entry.reply ? <OwnerReply owner={owner} text={entry.reply} at={entry.replied_at} /> : null}
              toggle={(open, onToggle) => <RepliesToggle owner={owner} open={open} onToggle={onToggle} />}
            >
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="text-[13px] font-semibold">{entry.name}</span>
                <time dateTime={entry.paid_at} title={fullDate(entry.paid_at)} className="text-[12px] text-ink-3">
                  {timeAgo(entry.paid_at)}
                </time>
                <SupportChip emoji={support.unit_emoji} quantity={entry.quantity} unit={support.unit_name} />
              </div>
              {entry.message && <ClampedText text={entry.message} className="mt-1" />}
            </CommentThread>
          );
        })}
      </ul>

      {error && (
        <p className="mt-4 text-[13px] text-coral-d" role="alert">
          {error}
        </p>
      )}

      {(hiddenLoaded > 0 || nextPage !== null) && (
        <button
          type="button"
          onClick={() => (hiddenLoaded > 0 ? setExpanded(true) : nextPage !== null && load(sort, nextPage))}
          disabled={loading !== null}
          className="mt-6 inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[14px] font-semibold text-violetBrand transition hover:bg-lilac-2 disabled:opacity-60"
        >
          <ChevronDown className="h-4 w-4" aria-hidden="true" />
          {loading === "more" ? "Loading…" : "Show more"}
        </button>
      )}
    </section>
  );
}
