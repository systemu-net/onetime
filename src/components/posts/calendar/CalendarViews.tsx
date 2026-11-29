// The calendar's days (CREATOR_PAGES.md, Phase 6). On a computer or a
// tablet: a month of days with each post as a small card, or a week of
// columns with bigger ones. On a phone: the month as dots to pick a day from,
// with that day's posts below, or a week as a list. A scheduled post (or a
// draft) can be dropped on any day still to come, in any of them, by mouse
// or by finger; `data-day` is how the finger finds the day under it.
import { cx } from "@/components/copilot/classes";
import type { CalendarPost } from "@/types/posts";
import { Plus } from "lucide-react";
import type { DragEvent, HTMLAttributes, ReactNode } from "react";
import { Link } from "react-router-dom";
import { type CardHandlers, MonthCard, PostRow, WeekCard } from "./CalendarPostCard";
import { dayKey, sameDay } from "./calendarDates";
import { dayLabel, relativeDay, weekdayNames } from "./calendarLabels";

/** What's being dragged, and where it may land. */
export type DropTarget = {
  active: boolean;
  /** The day it would land on now. */
  over: string | null;
  canDrop: (day: Date) => boolean;
  onOver: (key: string | null) => void;
  onDrop: (day: Date) => void;
};

export type DaysProps = {
  days: Date[];
  /** The month a month view shows; days outside it are dimmed. */
  month: Date;
  now: Date;
  postsOn: (day: Date) => CalendarPost[];
  handlers: CardHandlers;
  drop: DropTarget;
  /** The composer, set for that day; null for a day that's over. */
  planHref: (day: Date) => string | null;
};

// Cards a month's day shows before "+2 more".
const IN_A_DAY = 2;

const postsWord = (n: number) => (n === 1 ? "1 post" : `${n} posts`);

/** A day that takes a drop: highlighted while something hovers over it. */
function dropProps(day: Date, drop: DropTarget): HTMLAttributes<HTMLElement> {
  if (!drop.active || !drop.canDrop(day)) return {};
  const key = dayKey(day);
  return {
    onDragOver: (event: DragEvent<HTMLElement>) => {
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
      if (drop.over !== key) drop.onOver(key);
    },
    onDragLeave: (event: DragEvent<HTMLElement>) => {
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) drop.onOver(null);
    },
    onDrop: (event: DragEvent<HTMLElement>) => {
      event.preventDefault();
      drop.onDrop(day);
    },
  };
}

function PlanLink({ href, day, children, className }: { href: string; day: Date; children?: ReactNode; className: string }) {
  return (
    <Link to={href} className={className} aria-label={`Plan a post on ${dayLabel(day)}`} title="Plan a post">
      {children ?? <Plus className="h-3.5 w-3.5" aria-hidden="true" />}
    </Link>
  );
}

// ── On a computer ─────────────────────────────────────────────────────────────

export function MonthGrid({ days, month, now, postsOn, handlers, drop, planHref, onMore }: DaysProps & { onMore: (day: Date) => void }) {
  const names = weekdayNames("short");
  return (
    <div className="overflow-hidden rounded-bento border border-dashline bg-canvas-2 shadow-bento-sm dark:border-zinc-800 dark:bg-zinc-900">
      <div className="grid grid-cols-7 bg-ink text-white dark:bg-zinc-800" aria-hidden="true">
        {names.map((name, index) => (
          <div key={name} className={cx("px-2 py-2.5 text-center text-[11px] font-semibold uppercase tracking-[0.1em]", index >= 5 && "bg-white/[0.08]")}>
            {name}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {days.map((day, index) => {
          const key = dayKey(day);
          const posts = postsOn(day);
          const inMonth = day.getMonth() === month.getMonth();
          const today = sameDay(day, now);
          const href = planHref(day);
          const more = posts.length - IN_A_DAY;
          return (
            <section
              key={key}
              data-day={key}
              aria-label={`${dayLabel(day)}${posts.length ? `, ${postsWord(posts.length)}` : ""}`}
              {...dropProps(day, drop)}
              className={cx(
                "group relative min-h-[132px] min-w-0 border-dashline p-1.5 transition-colors dark:border-zinc-800",
                index % 7 !== 6 && "border-r",
                index < days.length - 7 && "border-b",
                !inMonth && "bg-canvas/70 dark:bg-zinc-950/50",
                drop.over === key && "bg-lilac-2/60 ring-2 ring-inset ring-violetBrand dark:bg-violetBrand/15",
              )}
            >
              <div className="mb-1 flex h-6 items-center justify-between gap-1">
                <span
                  className={cx(
                    "inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-[12px] font-semibold",
                    today ? "bg-violetBrand text-white" : inMonth ? "text-ink-2 dark:text-zinc-300" : "text-ink-4 dark:text-zinc-600",
                  )}
                >
                  {day.getDate() === 1 ? day.toLocaleDateString(undefined, { day: "numeric", month: "short" }) : day.getDate()}
                </span>
                {href && (
                  <PlanLink
                    href={href}
                    day={day}
                    className="inline-flex h-6 w-6 items-center justify-center rounded-full text-ink-3 opacity-0 transition hover:bg-ink/[0.06] hover:text-ink focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100 dark:hover:bg-white/10"
                  />
                )}
              </div>
              <div className="grid gap-1.5">
                {posts.slice(0, IN_A_DAY).map((post) => (
                  <MonthCard key={post.id} post={post} {...handlers} />
                ))}
              </div>
              {more > 0 && (
                <button
                  type="button"
                  onClick={() => onMore(day)}
                  className="mt-1 rounded-md px-1 text-[11.5px] font-semibold text-ink-2 hover:bg-ink/[0.05] dark:text-zinc-300"
                  aria-label={`${postsWord(posts.length)} on ${dayLabel(day)}: see the week`}
                >
                  +{more} more
                </button>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}

export function WeekGrid({ days, now, postsOn, handlers, drop, planHref }: DaysProps) {
  const names = weekdayNames("short");
  return (
    <div className="grid grid-cols-7 gap-2">
      {days.map((day, index) => {
        const key = dayKey(day);
        const posts = postsOn(day);
        const today = sameDay(day, now);
        const href = planHref(day);
        return (
          <section
            key={key}
            data-day={key}
            aria-label={`${dayLabel(day)}${posts.length ? `, ${postsWord(posts.length)}` : ""}`}
            {...dropProps(day, drop)}
            className={cx(
              "flex min-h-[460px] min-w-0 flex-col rounded-bento border bg-canvas-2 p-2 shadow-bento-sm transition-colors dark:bg-zinc-900",
              today ? "border-violetBrand/50" : "border-dashline dark:border-zinc-800",
              drop.over === key && "bg-lilac-2/60 ring-2 ring-violetBrand dark:bg-violetBrand/15",
            )}
          >
            <header className="mb-2 text-center" aria-hidden="true">
              <div className="text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-3 dark:text-zinc-400">{names[index]}</div>
              <div
                className={cx(
                  "mx-auto mt-1 flex h-8 w-8 items-center justify-center rounded-full font-display text-[15px] font-bold",
                  today && "bg-violetBrand text-white",
                )}
              >
                {day.getDate()}
              </div>
            </header>
            <div className="grid gap-2">
              {posts.map((post) => (
                <WeekCard key={post.id} post={post} {...handlers} />
              ))}
            </div>
            {href && (
              <PlanLink
                href={href}
                day={day}
                className="mt-2 flex items-center justify-center gap-1 rounded-xl border border-dashed border-dashline py-2 text-[12px] font-medium text-ink-3 transition hover:border-ink-3 hover:text-ink dark:border-zinc-700 dark:text-zinc-400"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Plan
              </PlanLink>
            )}
          </section>
        );
      })}
    </div>
  );
}

// ── On a phone ────────────────────────────────────────────────────────────────

export function PhoneMonth({
  days,
  month,
  now,
  postsOn,
  drop,
  selected,
  onSelect,
}: Pick<DaysProps, "days" | "month" | "now" | "postsOn" | "drop"> & { selected: Date; onSelect: (day: Date) => void }) {
  const names = weekdayNames("narrow");
  return (
    <div className="rounded-bento border border-dashline bg-canvas-2 p-2 shadow-bento-sm dark:border-zinc-800 dark:bg-zinc-900">
      <div className="grid grid-cols-7 pb-1 text-center text-[11px] font-semibold text-ink-3 dark:text-zinc-400" aria-hidden="true">
        {names.map((name, index) => (
          <span key={index}>{name}</span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-y-1">
        {days.map((day) => {
          const key = dayKey(day);
          const posts = postsOn(day);
          // A post held over a day marks it; otherwise the picked day shows.
          const target = drop.over === key;
          const isSelected = sameDay(day, selected) && !target;
          const today = sameDay(day, now);
          const inMonth = day.getMonth() === month.getMonth();
          return (
            <button
              key={key}
              type="button"
              data-day={key}
              {...dropProps(day, drop)}
              onClick={() => onSelect(day)}
              aria-pressed={sameDay(day, selected)}
              aria-label={`${dayLabel(day)}${posts.length ? `, ${postsWord(posts.length)}` : ""}`}
              className={cx(
                "mx-auto flex h-12 w-full max-w-12 flex-col items-center gap-1 rounded-xl pt-1.5 transition",
                target
                  ? "bg-lilac-2 text-ink ring-2 ring-violetBrand dark:bg-violetBrand/25 dark:text-zinc-100"
                  : isSelected
                    ? "bg-ink text-white dark:bg-zinc-100 dark:text-zinc-900"
                    : "hover:bg-ink/[0.05]",
                !target && !isSelected && !inMonth && "text-ink-4 dark:text-zinc-600",
                !target && !isSelected && today && "text-violetBrand",
              )}
            >
              <span className={cx("text-[14px] leading-none", today ? "font-bold" : "font-medium")}>{day.getDate()}</span>
              <span className="flex h-1.5 gap-0.5" aria-hidden="true">
                {posts.slice(0, 3).map((post) => (
                  <span
                    key={post.id}
                    className={cx(
                      "h-1.5 w-1.5 rounded-full",
                      post.status === "scheduled" ? "bg-violetBrand" : post.status === "archived" ? "bg-ink-4" : isSelected ? "bg-white dark:bg-zinc-900" : "bg-ink dark:bg-zinc-200",
                    )}
                  />
                ))}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** One day's posts in a list, with a way to plan another. */
export function DayList({
  day,
  now,
  posts,
  handlers,
  drop,
  planHref,
  empty = "Nothing on this day.",
}: {
  day: Date;
  now: Date;
  posts: CalendarPost[];
  handlers: CardHandlers;
  /** A post or a draft can be dropped on the day. */
  drop?: DropTarget;
  planHref: (day: Date) => string | null;
  empty?: string;
}) {
  const key = dayKey(day);
  const href = planHref(day);
  const near = relativeDay(day, now);
  const plan = (className: string) =>
    href && (
      <PlanLink href={href} day={day} className={cx("inline-flex items-center gap-1 text-[12.5px] font-semibold text-violetBrand hover:underline", className)}>
        <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Plan a post
      </PlanLink>
    );
  return (
    <section
      aria-label={dayLabel(day)}
      data-day={drop ? key : undefined}
      {...(drop ? dropProps(day, drop) : {})}
      className={cx(
        "rounded-xl transition-colors",
        drop?.over === key && "bg-lilac-2/60 outline outline-2 outline-offset-4 outline-violetBrand dark:bg-violetBrand/15",
      )}
    >
      <h3 className="mb-1.5 text-[13px] font-semibold">
        {near ? (
          <>
            {near} <span className="font-normal text-ink-3 dark:text-zinc-400">· {dayLabel(day)}</span>
          </>
        ) : (
          dayLabel(day)
        )}
      </h3>
      {posts.length > 0 ? (
        <>
          <div className="grid gap-2">
            {posts.map((post) => (
              <PostRow key={post.id} post={post} {...handlers} />
            ))}
          </div>
          {plan("mt-2")}
        </>
      ) : (
        <p className="flex flex-wrap items-center gap-x-2 text-[13px] text-ink-3 dark:text-zinc-400">
          {empty}
          {plan("")}
        </p>
      )}
    </section>
  );
}
