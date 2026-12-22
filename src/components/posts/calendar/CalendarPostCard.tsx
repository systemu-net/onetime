// Posts on the calendar (CREATOR_PAGES.md, Phase 6): a card in a month's day,
// a bigger one in a week's, and a row in a list (on phones, and "Coming up").
// A scheduled post can be moved to another day: dragged with a mouse, or held
// for a moment and then moved with a finger. Every post opens its details.
import { cx } from "@/components/copilot/classes";
import type { CalendarPost } from "@/types/posts";
import { count } from "@/utils/money";
import { Archive, ChevronRight, Clock, Crown, Eye, FileText, Heart, MessageCircle, Pin } from "lucide-react";
import type { DragEvent, HTMLAttributes, KeyboardEvent, PointerEvent } from "react";
import { describePost, firstLine, timeLabel } from "./calendarLabels";

export type CardHandlers = {
  onOpen: (post: CalendarPost) => void;
  /** A mouse dragging a scheduled post to another day. */
  onDragStart?: (post: CalendarPost) => void;
  onDragEnd?: () => void;
  /** A finger on a scheduled post: held still, it lifts (useTouchDrag). */
  onTouchStart?: (event: PointerEvent<HTMLElement>, post: CalendarPost) => void;
  /** The post being moved, shown faded where it was. */
  lifted?: number | null;
};

/** Opens on click, Enter or Space; a scheduled post can be picked up. A div,
 * not a button: Firefox won't drag a button. */
function pressable(
  post: CalendarPost,
  { onOpen, onDragStart, onDragEnd, onTouchStart }: CardHandlers,
): HTMLAttributes<HTMLDivElement> & { draggable: boolean } {
  const scheduled = post.status === "scheduled";
  const draggable = scheduled && Boolean(onDragStart);
  return {
    role: "button",
    tabIndex: 0,
    "aria-label": describePost(post),
    draggable,
    onClick: () => onOpen(post),
    onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      onOpen(post);
    },
    onDragStart: draggable
      ? (event: DragEvent<HTMLDivElement>) => {
          event.dataTransfer.effectAllowed = "move";
          event.dataTransfer.setData("text/plain", `post:${post.id}`);
          onDragStart?.(post);
        }
      : undefined,
    onDragEnd: draggable ? () => onDragEnd?.() : undefined,
    onPointerDown: scheduled && onTouchStart ? (event: PointerEvent<HTMLDivElement>) => onTouchStart(event, post) : undefined,
  };
}

/** Can it be moved here, by mouse or by finger? */
const movable = (post: CalendarPost, { onDragStart, onTouchStart }: CardHandlers) =>
  post.status === "scheduled" && Boolean(onDragStart || onTouchStart);

function Cover({ post, className }: { post: CalendarPost; className: string }) {
  const cover = post.cover;
  return (
    <span className={cx("relative block overflow-hidden bg-ink/[0.06] dark:bg-white/5", className)} style={{ backgroundColor: cover?.color ?? undefined }}>
      {cover?.src ? (
        <img src={cover.src} alt="" loading="lazy" decoding="async" draggable={false} className="absolute inset-0 h-full w-full object-cover" />
      ) : cover?.placeholder ? (
        <img src={cover.placeholder} alt="" draggable={false} className="absolute inset-0 h-full w-full scale-110 object-cover blur-md" />
      ) : (
        <FileText className="absolute inset-0 m-auto h-4 w-4 text-ink-4" aria-hidden="true" />
      )}
    </span>
  );
}

/** Members-only and pinned, as small marks. */
function Marks({ post }: { post: CalendarPost }) {
  return (
    <>
      {post.members_only && <Crown className="h-3 w-3 shrink-0 text-sun-d" aria-label="For members" />}
      {post.pinned && <Pin className="h-3 w-3 shrink-0 text-ink-3" aria-label="Pinned" />}
    </>
  );
}

function StatusPill({ post }: { post: CalendarPost }) {
  if (post.status === "scheduled") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-lilac-2 px-1.5 py-0.5 text-[10.5px] font-semibold text-lilac-d dark:bg-violetBrand/25 dark:text-lilac">
        <Clock className="h-3 w-3" aria-hidden="true" /> Scheduled
      </span>
    );
  }
  if (post.status === "archived") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-ink/[0.07] px-1.5 py-0.5 text-[10.5px] font-semibold text-ink-3 dark:bg-white/10 dark:text-zinc-400">
        <Archive className="h-3 w-3" aria-hidden="true" /> Archived
      </span>
    );
  }
  return null;
}

// A post that can move can't have its text selected or its photo's menu
// opened by the long press that picks it up.
const frame = (post: CalendarPost, handlers: CardHandlers) =>
  cx(
    "cursor-pointer overflow-hidden bg-canvas-2 text-left outline-none transition hover:shadow-bento focus-visible:ring-2 focus-visible:ring-violetBrand dark:bg-zinc-900",
    post.status === "scheduled" ? "border border-dashed border-violetBrand/50 dark:border-violetBrand/60" : "border border-black/[0.06] dark:border-white/10",
    post.status === "archived" && "opacity-60",
    movable(post, handlers) && "cursor-grab select-none active:cursor-grabbing [-webkit-touch-callout:none]",
    handlers.lifted === post.id && "opacity-40",
  );

/** In a month's day: the photo, the time and the caption's first line. */
export function MonthCard({ post, ...handlers }: { post: CalendarPost } & CardHandlers) {
  const props = pressable(post, handlers);
  return (
    <div {...props} className={cx(frame(post, handlers), "block w-full rounded-xl shadow-bento-sm")}>
      <Cover post={post} className="aspect-[16/10]" />
      <span className="flex items-center gap-1 px-2 pt-1.5 font-mono text-[10.5px] leading-none text-ink-3 dark:text-zinc-400">
        {post.status === "scheduled" && <Clock className="h-3 w-3 shrink-0 text-violetBrand" aria-hidden="true" />}
        {post.status === "archived" && <Archive className="h-3 w-3 shrink-0" aria-hidden="true" />}
        <span className="truncate">{timeLabel(new Date(post.at))}</span>
        <Marks post={post} />
      </span>
      <span className="block truncate px-2 pb-1.5 pt-1 text-[12px] font-medium leading-tight">{firstLine(post.caption) || "No caption"}</span>
    </div>
  );
}

/** In a week's day: a bigger photo, the caption and, once out, its numbers. */
export function WeekCard({ post, ...handlers }: { post: CalendarPost } & CardHandlers) {
  const props = pressable(post, handlers);
  return (
    <div {...props} className={cx(frame(post, handlers), "block w-full rounded-2xl shadow-bento-sm")}>
      <Cover post={post} className="aspect-[4/5]" />
      <span className="block p-2.5">
        <span className="flex flex-wrap items-center gap-1.5 font-mono text-[11px] text-ink-3 dark:text-zinc-400">
          {timeLabel(new Date(post.at))}
          <StatusPill post={post} />
          <Marks post={post} />
        </span>
        <span className="mt-1.5 line-clamp-3 text-[12.5px] leading-snug">{post.caption?.trim() || <span className="text-ink-3">No caption</span>}</span>
        {post.status !== "scheduled" && (
          <span className="mt-2 flex flex-wrap gap-x-2.5 gap-y-1 text-[11px] text-ink-3 dark:text-zinc-400">
            <span title="Views" className="inline-flex items-center gap-1">
              <Eye className="h-3 w-3" aria-hidden="true" /> {count(post.stats.views)}
              <span className="sr-only"> views</span>
            </span>
            <span title="Likes" className="inline-flex items-center gap-1">
              <Heart className="h-3 w-3" aria-hidden="true" /> {count(post.stats.likes)}
              <span className="sr-only"> likes</span>
            </span>
            <span title="Comments" className="inline-flex items-center gap-1">
              <MessageCircle className="h-3 w-3" aria-hidden="true" /> {count(post.stats.comments)}
              <span className="sr-only"> comments</span>
            </span>
          </span>
        )}
      </span>
    </div>
  );
}

/** In a list: a small photo, when, and the caption. */
export function PostRow({ post, ...handlers }: { post: CalendarPost } & CardHandlers) {
  const props = pressable(post, handlers);
  return (
    <div {...props} className={cx(frame(post, handlers), "flex w-full items-center gap-3 rounded-2xl p-2 pr-3")}>
      <Cover post={post} className="h-12 w-12 shrink-0 rounded-xl" />
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-1.5 font-mono text-[11px] text-ink-3 dark:text-zinc-400">
          {timeLabel(new Date(post.at))}
          <StatusPill post={post} />
          <Marks post={post} />
        </span>
        <span className="mt-0.5 block truncate text-[13px] font-medium">{firstLine(post.caption) || "No caption"}</span>
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-ink-4" aria-hidden="true" />
    </div>
  );
}
