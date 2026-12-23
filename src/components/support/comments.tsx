// YouTube-style comment pieces for supporter messages: letter avatars,
// "2 days ago", a message that folds after four lines, a Super Thanks-style
// chip for what was given, and the creator's reply as a thread under it.
//
// Used on a creator's public page (always light, like the rest of that page)
// and in their Earnings (follows the app's dark mode): `tone` picks which.

import { cx } from "@/components/copilot/classes";
import IdentityBadge from "@/components/profile/IdentityBadge";
import { ChevronDown, UserRound } from "lucide-react";
import { fullDate, timeAgo } from "@/utils/timeAgo";
import { type ReactNode, useLayoutEffect, useRef, useState } from "react";

/** "light" never changes with the app's dark mode; "auto" follows it. */
export type Tone = "light" | "auto";

// Default-avatar colours, all dark enough for a white letter.
const AVATAR_COLORS = [
  "#5f3dc4", "#c2255c", "#1971c2", "#2b8a3e", "#0b7285",
  "#795548", "#d9480f", "#364fc7", "#a61e4d", "#087f5b",
];

function colorFor(name: string): string {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + (char.codePointAt(0) ?? 0)) >>> 0;
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

function firstLetter(name: string): string {
  const [first] = Array.from(name.replace(/^@/, "").trim());
  return first ? first.toUpperCase() : "?";
}

export function LetterAvatar({
  name,
  src,
  size = 40,
  anonymous = false,
}: {
  name: string;
  src?: string | null;
  size?: number;
  anonymous?: boolean;
}) {
  const box = { width: size, height: size };
  if (src) {
    return <img src={src} alt="" aria-hidden="true" className="shrink-0 rounded-full object-cover" style={box} />;
  }
  if (anonymous) {
    return (
      <span aria-hidden="true" className="flex shrink-0 items-center justify-center rounded-full bg-zinc-200 text-zinc-500" style={box}>
        <UserRound style={{ width: size * 0.55, height: size * 0.55 }} />
      </span>
    );
  }
  return (
    <span
      aria-hidden="true"
      className="flex shrink-0 select-none items-center justify-center rounded-full font-sans font-medium text-white"
      style={{ ...box, backgroundColor: colorFor(name), fontSize: Math.round(size * 0.45) }}
    >
      {firstLetter(name)}
    </span>
  );
}

/** A message that folds after four lines, with "Read more" only when it actually overflows. */
export function ClampedText({ text, tone = "light", className }: { text: string; tone?: Tone; className?: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [open, setOpen] = useState(false);
  const [overflows, setOverflows] = useState(false);

  useLayoutEffect(() => {
    const node = ref.current;
    if (!node || open) return;
    const measure = () => setOverflows(node.scrollHeight > node.clientHeight + 1);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [text, open]);

  return (
    <div className={className}>
      <p
        ref={ref}
        className={cx(
          "whitespace-pre-line break-words text-[14px] leading-5 text-ink",
          tone === "auto" && "dark:text-zinc-100",
          !open && "line-clamp-4",
        )}
      >
        {text}
      </p>
      {(overflows || open) && (
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          className={cx(
            "mt-1 text-[13px] font-semibold text-ink-3 hover:text-ink",
            tone === "auto" && "dark:text-zinc-400 dark:hover:text-zinc-100",
          )}
        >
          {open ? "Show less" : "Read more"}
        </button>
      )}
    </div>
  );
}

/** What a supporter gave, in the spot YouTube gives a Super Thanks. */
export function SupportChip({
  emoji,
  quantity,
  unit,
  amount,
  tone = "light",
}: {
  emoji: string;
  quantity: number;
  unit: string;
  /** Shown to the creator only, e.g. "$15". */
  amount?: string;
  tone?: Tone;
}) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-sun-2 px-2 py-0.5 text-[12px] font-semibold text-ink",
        tone === "auto" && "dark:bg-amber-300/15 dark:text-amber-100",
      )}
    >
      <span aria-hidden="true">{emoji}</span>
      {quantity} {quantity === 1 ? unit : `${unit}s`}
      {amount && <span className="font-normal opacity-75">· {amount}</span>}
    </span>
  );
}

/** Who replies under supporters: the creator. */
export interface Owner {
  /** Shown in the creator's name pill, e.g. "@maria". */
  label: string;
  /** The name their letter avatar is drawn from, so it matches their page ("Maria Lopez"). */
  name?: string;
  avatarUrl?: string | null;
  verified?: boolean;
  officialOrganization?: string | null;
}

/** The "• 1 reply ⌄" toggle, led by the creator's avatar as on YouTube. */
export function RepliesToggle({
  owner,
  open,
  onToggle,
  count = 1,
  tone = "light",
}: {
  owner: Owner;
  open: boolean;
  onToggle: () => void;
  count?: number;
  tone?: Tone;
}) {
  return (
    <button
      type="button"
      aria-expanded={open}
      onClick={onToggle}
      className={cx(
        "inline-flex h-8 items-center gap-1.5 rounded-full pl-0.5 pr-3 text-[14px] font-semibold text-ink transition hover:bg-black/5",
        tone === "auto" && "dark:text-zinc-100 dark:hover:bg-white/10",
      )}
    >
      <LetterAvatar name={owner.name ?? owner.label} src={owner.avatarUrl} size={24} />
      <span aria-hidden="true" className="text-ink-3">•</span>
      {count} {count === 1 ? "reply" : "replies"}
      <ChevronDown className={cx("h-4 w-4 transition-transform", open && "rotate-180")} aria-hidden="true" />
    </button>
  );
}

/** The creator's reply, with their name in a grey pill as YouTube marks a channel owner. */
export function OwnerReply({
  owner,
  text,
  at,
  tone = "light",
  actions,
}: {
  owner: Owner;
  text: string;
  at?: string | null;
  tone?: Tone;
  actions?: ReactNode;
}) {
  return (
    <div className="flex gap-3">
      <LetterAvatar name={owner.name ?? owner.label} src={owner.avatarUrl} size={24} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
          <span
            className={cx(
              "inline-flex items-center gap-1 rounded-full bg-zinc-200/80 px-2 py-0.5 text-[12.5px] font-semibold text-ink",
              tone === "auto" && "dark:bg-zinc-700 dark:text-zinc-100",
            )}
          >
            {owner.label}
            <IdentityBadge verified={owner.verified} officialOrganization={owner.officialOrganization} size={14} />
          </span>
          {at && (
            <time dateTime={at} title={fullDate(at)} className={cx("text-[12px] text-ink-3", tone === "auto" && "dark:text-zinc-400")}>
              {timeAgo(at)}
            </time>
          )}
        </div>
        <ClampedText text={text} tone={tone} className="mt-1" />
        {actions}
      </div>
    </div>
  );
}

/**
 * One comment with YouTube's thread layout: avatar on the left, the comment on
 * the right, and — when there are replies — a thin line from the avatar that
 * curves into the "1 reply" toggle, with the replies under it.
 */
export function CommentThread({
  avatar,
  children,
  replies,
  toggle,
  defaultOpen = false,
  tone = "light",
}: {
  avatar: ReactNode;
  children: ReactNode;
  replies?: ReactNode;
  toggle?: (open: boolean, onToggle: () => void) => ReactNode;
  defaultOpen?: boolean;
  tone?: Tone;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const threaded = Boolean(replies) && Boolean(toggle);
  const line = cx("border-zinc-200", tone === "auto" && "dark:border-zinc-700");

  return (
    <li className="grid grid-cols-[40px_minmax(0,1fr)] grid-rows-[40px_auto_auto_auto] gap-x-3 sm:gap-x-4">
      <div className="col-start-1 row-start-1">{avatar}</div>
      <div className={cx("col-start-2 row-span-2 row-start-1 min-w-0", threaded && "pb-1.5")}>{children}</div>
      {threaded && (
        <>
          {/* The line runs down from the avatar and turns into the toggle, whose
              32px height puts its middle 16px below the top of its row. */}
          <span aria-hidden="true" className={cx("col-start-1 row-start-2 ml-[19.5px] w-0 border-l", line)} />
          <span
            aria-hidden="true"
            className={cx("col-start-1 row-start-3 ml-[19.5px] h-4 w-[30px] self-start rounded-bl-[12px] border-b border-l sm:w-[34px]", line)}
          />
          <div className="col-start-2 row-start-3">{toggle?.(open, () => setOpen((value) => !value))}</div>
          {open && <div className="col-start-2 row-start-4 pt-3">{replies}</div>}
        </>
      )}
    </li>
  );
}
