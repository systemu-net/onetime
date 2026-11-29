// Beside the calendar (CREATOR_PAGES.md, Phase 6): the next seven days, as an
// agenda that says plainly which days have nothing planned, and the drafts,
// which can be dropped on a day to schedule them (dragged with a mouse, or
// held and moved with a finger).
import { cx } from "@/components/copilot/classes";
import { Skeleton } from "@/components/copilot/ui";
import { postEditPath } from "@/routes";
import type { CalendarPost, StudioPost } from "@/types/posts";
import { FileText, GripVertical } from "lucide-react";
import type { DragEvent, PointerEvent } from "react";
import { Link } from "react-router-dom";
import type { CardHandlers } from "./CalendarPostCard";
import { DayList, type DropTarget } from "./CalendarViews";
import { addDays, byDay, dayKey, startOfDay } from "./calendarDates";
import { firstLine } from "./calendarLabels";

const heading = "text-[12px] font-semibold uppercase tracking-[0.1em] text-ink-3 dark:text-zinc-400";

export function ComingUp({
  now,
  posts,
  handlers,
  drop,
  planHref,
}: {
  now: Date;
  /** The next seven days' posts; null while they load. */
  posts: CalendarPost[] | null;
  handlers: CardHandlers;
  drop: DropTarget;
  planHref: (day: Date) => string | null;
}) {
  const days = Array.from({ length: 7 }, (_, index) => addDays(startOfDay(now), index));
  const grouped = byDay(posts ?? []);
  return (
    <section aria-labelledby="coming-up">
      <h2 id="coming-up" className={heading}>
        Coming up
      </h2>
      {posts === null ? (
        <div className="mt-3 grid gap-2">
          <Skeleton className="h-16 rounded-2xl" />
          <Skeleton className="h-16 rounded-2xl" />
        </div>
      ) : (
        <div className="mt-3 grid gap-4">
          {days.map((day) => (
            <DayList
              key={dayKey(day)}
              day={day}
              now={now}
              posts={grouped.get(dayKey(day)) ?? []}
              handlers={handlers}
              drop={drop}
              planHref={planHref}
              empty="Nothing planned."
            />
          ))}
        </div>
      )}
    </section>
  );
}

export function Drafts({
  drafts,
  total,
  allHref,
  drag,
  busy,
  lifted,
  onDragStart,
  onDragEnd,
  onTouchStart,
}: {
  /** The newest drafts; null while they load. */
  drafts: StudioPost[] | null;
  total: number;
  allHref: string;
  /** How one is moved onto a day: dragged with a mouse, or held and moved with a finger. */
  drag: "mouse" | "touch";
  /** The draft being scheduled. */
  busy: number | null;
  /** The draft being moved, shown faded where it was. */
  lifted: number | null;
  onDragStart: (draft: StudioPost) => void;
  onDragEnd: () => void;
  onTouchStart: (event: PointerEvent<HTMLElement>, draft: StudioPost) => void;
}) {
  if (drafts !== null && drafts.length === 0) return null;
  const shown = drafts?.slice(0, 8) ?? [];
  const mouse = drag === "mouse";
  return (
    <section aria-labelledby="calendar-drafts">
      <h2 id="calendar-drafts" className={heading}>
        Drafts <span className="ml-1 font-mono normal-case tracking-normal">{total}</span>
      </h2>
      <p className="mt-1 text-[12.5px] text-ink-3 dark:text-zinc-400">
        {mouse ? "Drag one onto a day to schedule it." : "Hold one for a moment, then move it onto a day to schedule it."}
      </p>
      {drafts === null ? (
        <div className="mt-3 grid gap-2">
          <Skeleton className="h-14 rounded-2xl" />
        </div>
      ) : (
        <ul className="mt-3 grid gap-2">
          {shown.map((draft) => {
            const photo = draft.photos[0];
            const src = photo?.urls.grid ?? photo?.urls.w320;
            return (
              <li key={draft.id}>
                <Link
                  to={postEditPath(draft.id)}
                  // A finger can't use the browser's own dragging, and a held
                  // link would open its menu: it lifts by useTouchDrag instead.
                  draggable={mouse}
                  onDragStart={
                    mouse
                      ? (event: DragEvent<HTMLAnchorElement>) => {
                          event.dataTransfer.effectAllowed = "move";
                          event.dataTransfer.setData("text/plain", `draft:${draft.id}`);
                          onDragStart(draft);
                        }
                      : undefined
                  }
                  onDragEnd={mouse ? onDragEnd : undefined}
                  onPointerDown={mouse ? undefined : (event) => onTouchStart(event, draft)}
                  aria-label={`Draft: ${firstLine(draft.caption) || "no caption"}. Edit it`}
                  className={cx(
                    "flex select-none items-center gap-3 rounded-2xl border border-black/[0.06] bg-canvas-2 p-2 pr-3 transition hover:shadow-bento dark:border-white/10 dark:bg-zinc-900 [-webkit-touch-callout:none]",
                    mouse && "cursor-grab active:cursor-grabbing",
                    busy === draft.id && "animate-pulse opacity-60",
                    lifted === draft.id && "opacity-40",
                  )}
                >
                  <span
                    className="relative h-11 w-11 shrink-0 overflow-hidden rounded-xl bg-ink/[0.06] dark:bg-white/5"
                    style={{ backgroundColor: photo?.dominant_color ?? undefined }}
                  >
                    {src ? (
                      <img src={src} alt="" loading="lazy" draggable={false} className="absolute inset-0 h-full w-full object-cover" />
                    ) : (
                      <FileText className="absolute inset-0 m-auto h-4 w-4 text-ink-4" aria-hidden="true" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-medium">{firstLine(draft.caption) || "No caption"}</span>
                    <span className="block text-[11.5px] text-ink-3 dark:text-zinc-400">
                      {draft.photos.length === 1 ? "1 photo" : draft.photos.length ? `${draft.photos.length} photos` : "No photos yet"}
                    </span>
                  </span>
                  <GripVertical className="h-4 w-4 shrink-0 text-ink-4" aria-hidden="true" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {total > shown.length && (
        <Link to={allHref} className="mt-2 inline-block text-[12.5px] font-semibold text-violetBrand hover:underline">
          All {total} drafts
        </Link>
      )}
    </section>
  );
}
