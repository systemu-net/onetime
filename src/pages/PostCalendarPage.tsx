// The posts calendar (CREATOR_PAGES.md, Phase 6): what a creator has posted
// and what's waiting to go out, a month or a week at a time, in their own time
// zone. A post opens with its numbers. A scheduled post, or a draft, can be
// moved onto any day still to come: dragged with a mouse, or on phones and
// tablets held for a moment and moved with a finger. Every such day can take
// a new post. "Coming up" lists the next seven days, empty ones too.
//
//   /posts/calendar?view=week&date=2026-11-28   (a month is the default view)
import { fetchCalendar, listPosts, updatePost } from "@/apis/posts";
import { cx } from "@/components/copilot/classes";
import { Btn, BtnLink, ErrorNote, Surface } from "@/components/copilot/ui";
import MainLayout from "@/components/layouts/MainLayout";
import type { CardHandlers } from "@/components/posts/calendar/CalendarPostCard";
import { ComingUp, Drafts } from "@/components/posts/calendar/CalendarSide";
import { DayList, type DropTarget, MonthGrid, PhoneMonth, WeekGrid } from "@/components/posts/calendar/CalendarViews";
import PostDetails from "@/components/posts/calendar/PostDetails";
import { useTouchDrag } from "@/components/posts/calendar/useTouchDrag";
import {
  addDays,
  byDay,
  type CalendarView,
  dayKey,
  localInput,
  movedTime,
  parseDayKey,
  plannedTime,
  rangeOf,
  step,
  visibleDays,
} from "@/components/posts/calendar/calendarDates";
import { monthName, monthTitle, weekTitle, whenLabel } from "@/components/posts/calendar/calendarLabels";
import { capMessage, capNear, capReached, schedulingCap } from "@/components/posts/calendar/schedulingCap";
import { socialError, toast } from "@/components/social/toast";
import ToastHost from "@/components/social/ToastHost";
import { DASHBOARD_ROUTE, PLANS_ROUTE, POST_NEW_ROUTE, profilePath } from "@/routes";
import type { CalendarPost, CalendarRange, StudioPost } from "@/types/posts";
import { getCachedUser } from "@/utils/userCache";
import { ArrowLeft, ChevronLeft, ChevronRight, Loader2, Plus } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useCookies } from "react-cookie";
import { Link, useSearchParams } from "react-router-dom";
import "@/components/social/social.css";

const PHONE = "(max-width: 767px)";
// A mouse (or trackpad) as the main pointer: the browser's own dragging.
// Otherwise a finger: hold, then move (useTouchDrag).
const MOUSE = "(pointer: fine)";

function useMedia(query: string) {
  const [matches, setMatches] = useState(() => typeof window !== "undefined" && window.matchMedia(query).matches);
  useEffect(() => {
    const list = window.matchMedia(query);
    const update = () => setMatches(list.matches);
    update();
    list.addEventListener("change", update);
    return () => list.removeEventListener("change", update);
  }, [query]);
  return matches;
}

/** The time, a minute at a time: "today" moves on at midnight, and a day that
 * has ended stops taking new posts. */
function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

type Dragged = { kind: "post"; post: CalendarPost } | { kind: "draft"; post: StudioPost };

export default function PostCalendarPage() {
  const [cookies] = useCookies(["token", "plan"]);
  const token = cookies.token as string;
  const handle = getCachedUser()?.handle ?? "";
  const myPage = handle ? profilePath(handle) : DASHBOARD_ROUTE;
  const [params, setParams] = useSearchParams();
  const phone = useMedia(PHONE);
  const mouse = useMedia(MOUSE);
  const now = useNow();
  const todayKey = dayKey(now);

  // What's on screen comes from the address, so a reload or a link lands here.
  const view: CalendarView = params.get("view") === "week" ? "week" : "month";
  const focusKey = parseDayKey(params.get("date")) ? (params.get("date") as string) : todayKey;
  const focus = useMemo(() => parseDayKey(focusKey) as Date, [focusKey]);
  const days = useMemo(() => visibleDays(view, focus), [view, focus]);
  const rangeKey = `${view}:${dayKey(days[0])}`;

  const show = (nextView: CalendarView, date: Date) => {
    const next = new URLSearchParams(params);
    if (nextView === "week") next.set("view", "week");
    else next.delete("view");
    next.set("date", dayKey(date));
    setParams(next, { replace: true });
  };

  // ── What's posted and planned ──
  const [range, setRange] = useState<{ key: string; data: CalendarRange } | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Bumped after every change, so everything on screen reads again.
  const [version, setVersion] = useState(0);
  // Where dragged posts went, until the server's answer is back.
  const [moved, setMoved] = useState<Record<number, string>>({});

  useEffect(() => {
    const controller = new AbortController();
    const { from, to } = rangeOf(days);
    setError(null);
    fetchCalendar(token, from, to, { signal: controller.signal })
      .then((data) => {
        setRange({ key: rangeKey, data });
        setMoved({});
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(socialError(err, "Your calendar didn't load. Try again in a moment."));
      });
    return () => controller.abort();
  }, [token, days, rangeKey, version]);

  const [upcoming, setUpcoming] = useState<CalendarPost[] | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    const today = parseDayKey(todayKey) as Date;
    fetchCalendar(token, today, addDays(today, 7), { signal: controller.signal })
      .then((data) => setUpcoming(data.posts))
      .catch(() => {
        if (!controller.signal.aborted) setUpcoming([]);
      });
    return () => controller.abort();
  }, [token, todayKey, version]);

  const [drafts, setDrafts] = useState<{ posts: StudioPost[]; total: number } | null>(null);
  useEffect(() => {
    let active = true;
    listPosts(token, "draft", 1)
      .then((data) => active && setDrafts({ posts: data.posts, total: data.counts.draft ?? data.posts.length }))
      .catch(() => active && setDrafts({ posts: [], total: 0 }));
    return () => {
      active = false;
    };
  }, [token, version]);

  const loaded = range?.key === rangeKey ? range.data : null;
  const withMoves = useCallback((list: CalendarPost[]) => list.map((post) => (moved[post.id] ? { ...post, at: moved[post.id] } : post)), [moved]);
  const posts = useMemo(() => withMoves(loaded?.posts ?? []), [loaded, withMoves]);
  const grouped = useMemo(() => byDay(posts), [posts]);
  const postsOn = useCallback((day: Date) => grouped.get(dayKey(day)) ?? [], [grouped]);
  const upcomingPosts = useMemo(() => (upcoming ? withMoves(upcoming) : null), [upcoming, withMoves]);

  // A new post for a day still to come: the composer, set for 9:00 there.
  const planHref = useCallback(
    (day: Date) => {
      const time = plannedTime(day, now);
      return time ? `${POST_NEW_ROUTE}?at=${encodeURIComponent(localInput(time))}` : null;
    },
    [now],
  );

  // ── On a phone: the day picked in the month ──
  const [selectedKey, setSelectedKey] = useState(focusKey);
  useEffect(() => {
    setSelectedKey((current) => {
      const shown = (key: string) => days.some((day) => dayKey(day) === key);
      if (shown(current) && (view === "week" || parseDayKey(current)?.getMonth() === focus.getMonth())) return current;
      return shown(todayKey) && parseDayKey(todayKey)?.getMonth() === focus.getMonth() ? todayKey : focusKey;
    });
  }, [days, view, focus, todayKey, focusKey]);
  const selected = parseDayKey(selectedKey) ?? focus;

  // ── Opening a post, and dragging one to another day ──
  const [open, setOpen] = useState<CalendarPost | null>(null);
  const [dragged, setDragged] = useState<Dragged | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [scheduling, setScheduling] = useState<number | null>(null);

  // The plan's cap on posts waiting to go out (Free: 10), counted from what's
  // scheduled now. At the cap a draft can't land on a day; a post already
  // waiting can still move.
  const cap = schedulingCap(cookies.plan, loaded?.counts.scheduled);
  const full = capReached(cap);

  const landing = (item: Dragged, day: Date) => {
    if (item.kind === "post") return movedTime(new Date(item.post.at), day, now);
    return full ? null : plannedTime(day, now);
  };
  const pick = (item: Dragged) => {
    if (item.kind === "draft" && cap && capReached(cap)) toast(`${capMessage(cap)} Upgrade to schedule as many as you like.`);
    setDragged(item);
  };

  // Mouse and finger end up here alike.
  const land = async (item: Dragged, day: Date) => {
    setDragged(null);
    setOver(null);
    const when = landing(item, day);
    if (!when) return;
    if (item.kind === "post") {
      if (when.getTime() === Date.parse(item.post.at)) return;
      setMoved((all) => ({ ...all, [item.post.id]: when.toISOString() }));
    } else {
      setScheduling(item.post.id);
    }
    try {
      await updatePost(token, item.post.id, { status: "scheduled", scheduled_at: when.toISOString() });
      toast(item.kind === "post" ? `Moved to ${whenLabel(when)}.` : `Scheduled for ${whenLabel(when)}.`);
      setVersion((v) => v + 1);
    } catch (err) {
      if (item.kind === "post") {
        setMoved((all) => {
          const next = { ...all };
          delete next[item.post.id];
          return next;
        });
      }
      toast(socialError(err, item.kind === "post" ? "That didn't move. Try again." : "That didn't schedule. Try again."));
    } finally {
      setScheduling(null);
    }
  };

  const stopDragging = () => {
    setDragged(null);
    setOver(null);
  };
  // A finger: held still, a post lifts; the day under it lights up when it
  // can take it; letting go there moves it.
  const touchStart = useTouchDrag<Dragged>(!mouse, {
    onPick: pick,
    onOver: (item, key) => {
      const day = parseDayKey(key);
      setOver(day && landing(item, day) ? key : null);
    },
    onDrop: (item, key) => {
      const day = parseDayKey(key);
      if (day && landing(item, day)) void land(item, day);
    },
    onEnd: stopDragging,
  });
  const handlers: CardHandlers = {
    onOpen: setOpen,
    onDragStart: mouse ? (post) => setDragged({ kind: "post", post }) : undefined,
    onDragEnd: stopDragging,
    onTouchStart: mouse ? undefined : (event, post) => touchStart(event, { kind: "post", post }),
    lifted: dragged?.kind === "post" ? dragged.post.id : null,
  };
  const drop: DropTarget = {
    active: dragged !== null,
    over,
    canDrop: (day) => dragged !== null && landing(dragged, day) !== null,
    onOver: setOver,
    onDrop: (day) => {
      if (dragged) void land(dragged, day);
    },
  };

  // ── The numbers above the calendar ──
  const inView = view === "month" ? posts.filter((post) => new Date(post.at).getMonth() === focus.getMonth()) : posts;
  const tally = (status: CalendarPost["status"]) => inView.filter((post) => post.status === status).length;
  const summary = [
    tally("published") && `${tally("published")} posted`,
    tally("scheduled") && `${tally("scheduled")} scheduled`,
    tally("archived") && `${tally("archived")} archived`,
  ].filter(Boolean);
  const where = view === "month" ? ` in ${monthName(focus)}` : " this week";
  const counts = loaded?.counts;
  const nothingYet = counts ? counts.published + counts.scheduled + counts.archived === 0 : false;

  const title = view === "month" ? monthTitle(focus) : weekTitle(days);
  const unit = view === "month" ? "month" : "week";

  return (
    <MainLayout>
      <div className="tly-ui min-h-full bg-canvas font-sans text-ink dark:bg-zinc-950 dark:text-zinc-100">
        <div className="mx-auto w-full max-w-[1440px] px-4 pb-16 pt-2 sm:px-7">
          <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <Link to={myPage} className="mb-2 inline-flex items-center gap-1 text-[13px] text-ink-3 hover:text-ink dark:text-zinc-400">
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Your page
              </Link>
              <h1 className="font-display text-[32px] font-bold leading-[1.05] tracking-[-0.03em]">Calendar</h1>
              <p className="mt-1 text-[14px] text-ink-3 dark:text-zinc-400">What went out, and what's coming up.</p>
            </div>
            <BtnLink to={POST_NEW_ROUTE} variant="primary">
              <Plus className="h-4 w-4" aria-hidden="true" /> New post
            </BtnLink>
          </header>

          {/* The calendar gets the width; beside it only on wide screens. */}
          <div className="grid gap-7 2xl:grid-cols-[minmax(0,1fr)_300px]">
            <div className="min-w-0">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <div className="inline-flex overflow-hidden rounded-full border border-dashline bg-canvas-2 dark:border-zinc-800 dark:bg-zinc-900">
                  <button
                    type="button"
                    onClick={() => show(view, step(view, focus, -1))}
                    aria-label={`Previous ${unit}`}
                    className="flex h-9 w-10 items-center justify-center text-ink-2 transition hover:bg-ink/[0.05] dark:text-zinc-300"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => show(view, step(view, focus, 1))}
                    aria-label={`Next ${unit}`}
                    className="flex h-9 w-10 items-center justify-center border-l border-dashline text-ink-2 transition hover:bg-ink/[0.05] dark:border-zinc-800 dark:text-zinc-300"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
                <Btn variant="soft" size="sm" onClick={() => show(view, now)}>
                  Today
                </Btn>
                <h2 className="ml-1 font-display text-[22px] font-bold tracking-[-0.02em]" aria-live="polite">
                  {title}
                </h2>
                {!loaded && !error && <Loader2 className="h-4 w-4 animate-spin text-ink-3" aria-label="Loading" />}
                <div className="ml-auto inline-flex rounded-full bg-ink/[0.05] p-1 dark:bg-white/5" role="group" aria-label="Show">
                  {(["month", "week"] as const).map((option) => (
                    <button
                      key={option}
                      type="button"
                      aria-pressed={view === option}
                      onClick={() => {
                        if (option === view) return;
                        // A week from a month: the picked day's, or today's when it's in that month.
                        const from = phone ? selected : focus.getMonth() === now.getMonth() && focus.getFullYear() === now.getFullYear() ? now : focus;
                        show(option, option === "week" ? from : focus);
                      }}
                      className={cx(
                        "rounded-full px-3.5 py-1.5 text-[13px] font-medium transition",
                        view === option ? "bg-ink text-white shadow-sm dark:bg-zinc-100 dark:text-zinc-900" : "text-ink-2 hover:text-ink dark:text-zinc-300",
                      )}
                    >
                      {option === "month" ? "Month" : "Week"}
                    </button>
                  ))}
                </div>
              </div>

              <p className="mb-3 text-[13px] text-ink-3 dark:text-zinc-400">
                {loaded ? (summary.length ? `${summary.join(" · ")}${where}` : `Nothing posted or planned${where} yet.`) : " "}
              </p>

              {/* The plan's cap, once its last places are being used. */}
              {loaded && cap && capNear(cap) && (
                <p className={cx("mb-3 text-[12.5px]", full ? "font-medium text-coral-d" : "text-ink-3 dark:text-zinc-400")}>
                  {full
                    ? `${capMessage(cap)} Posts already waiting can still move. `
                    : `You have ${cap.used} of ${cap.limit} scheduled posts on ${cap.plan}. `}
                  <Link to={PLANS_ROUTE} className="font-semibold text-violetBrand hover:underline">
                    {full ? "Upgrade to schedule as many as you like" : "Paid plans have no limit"}
                  </Link>
                </p>
              )}

              {error && (
                <div className="mb-3 flex flex-wrap items-center gap-3">
                  <ErrorNote message={error} />
                  <Btn variant="ghost" size="sm" onClick={() => setVersion((v) => v + 1)}>
                    Try again
                  </Btn>
                </div>
              )}

              {nothingYet && (
                <Surface className="mb-3 p-4 text-[13.5px] text-ink-2 dark:text-zinc-300">
                  Your posts show here: the day each went out, and the day each scheduled one goes out. Pick a day to plan your first.
                </Surface>
              )}

              {phone ? (
                view === "month" ? (
                  <>
                    <PhoneMonth
                      days={days}
                      month={focus}
                      now={now}
                      postsOn={postsOn}
                      drop={drop}
                      selected={selected}
                      onSelect={(day) => setSelectedKey(dayKey(day))}
                    />
                    <div className="mt-4">
                      <DayList day={selected} now={now} posts={postsOn(selected)} handlers={handlers} drop={drop} planHref={planHref} />
                    </div>
                  </>
                ) : (
                  <div className="grid gap-5">
                    {days.map((day) => (
                      <DayList key={dayKey(day)} day={day} now={now} posts={postsOn(day)} handlers={handlers} drop={drop} planHref={planHref} />
                    ))}
                  </div>
                )
              ) : view === "month" ? (
                <MonthGrid
                  days={days}
                  month={focus}
                  now={now}
                  postsOn={postsOn}
                  handlers={handlers}
                  drop={drop}
                  planHref={planHref}
                  onMore={(day) => show("week", day)}
                />
              ) : (
                <WeekGrid days={days} month={focus} now={now} postsOn={postsOn} handlers={handlers} drop={drop} planHref={planHref} />
              )}

              {loaded?.more && (
                <p className="mt-3 text-[12.5px] text-ink-3">There are more posts here than one view holds; the busiest days may not show them all.</p>
              )}
              <p className="mt-3 text-[12.5px] text-ink-3 dark:text-zinc-400">
                {mouse
                  ? "Drag a scheduled post to another day to move it; it keeps its time."
                  : "Hold a scheduled post for a moment, then move it onto another day; it keeps its time."}{" "}
                Times are in your own time zone.
              </p>
            </div>

            <aside className="grid content-start gap-8 md:grid-cols-2 2xl:grid-cols-1" aria-label="Coming up and drafts">
              <ComingUp now={now} posts={upcomingPosts} handlers={handlers} drop={drop} planHref={planHref} />
              <Drafts
                drafts={drafts?.posts ?? null}
                total={drafts?.total ?? 0}
                allHref={`${myPage}?status=draft`}
                drag={mouse ? "mouse" : "touch"}
                busy={scheduling}
                lifted={dragged?.kind === "draft" ? dragged.post.id : null}
                onDragStart={(post) => pick({ kind: "draft", post })}
                onDragEnd={stopDragging}
                onTouchStart={(event, post) => touchStart(event, { kind: "draft", post })}
              />
            </aside>
          </div>
        </div>
      </div>

      <PostDetails
        post={open}
        handle={handle}
        currency={loaded?.currency ?? "USD"}
        token={token}
        onClose={() => setOpen(null)}
        onChanged={(message) => {
          setOpen(null);
          toast(message);
          setVersion((v) => v + 1);
        }}
      />
      <ToastHost />
    </MainLayout>
  );
}
