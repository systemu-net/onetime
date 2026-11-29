// Dragging with a finger on phones and tablets (CREATOR_PAGES.md, Phase 6).
// Hold a scheduled post or a draft still for a moment and it lifts under the
// finger; move it onto a day and let go. A swipe that moves straight away is
// a scroll, as ever. Near the top or bottom of the screen the page scrolls by
// itself, so a day out of sight can be reached. The day under the finger is
// whatever carries `data-day`. A mouse uses the browser's own dragging.
import { type PointerEvent as ReactPointerEvent, useCallback, useEffect, useRef } from "react";
import { edgeSpeed } from "./calendarDates";

/** How long the finger rests before the post lifts, and how far it may wander meanwhile. */
const HOLD_MS = 280;
const SLOP_PX = 8;

export type TouchDragHandlers<T> = {
  /** It lifted. */
  onPick: (item: T) => void;
  /** The day under the finger ("2026-11-30"), or null. */
  onOver: (item: T, day: string | null) => void;
  /** Let go over a day, or over nothing (null). */
  onDrop: (item: T, day: string | null) => void;
  /** Done, dropped or not. */
  onEnd: () => void;
};

/** The element that scrolls `from` into view: the page, or a box on it. */
function scroller(from: HTMLElement): Element | Window {
  for (let node = from.parentElement; node && node !== document.body; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node);
    if ((overflowY === "auto" || overflowY === "scroll") && node.scrollHeight > node.clientHeight) return node;
  }
  return window;
}

/** The click a browser may send as the finger lifts isn't a tap on the post. */
function swallowNextClick() {
  const swallow = (event: MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
  };
  window.addEventListener("click", swallow, { capture: true, once: true });
  window.setTimeout(() => window.removeEventListener("click", swallow, { capture: true }), 500);
}

/** => what to call from `onPointerDown` on anything that can be picked up. */
export function useTouchDrag<T>(enabled: boolean, handlers: TouchDragHandlers<T>) {
  const latest = useRef(handlers);
  latest.current = handlers;
  const lifted = useRef(false);
  const stop = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!enabled) return;
    // Listening before any touch begins is what lets this stop the page
    // scrolling once something has lifted: one added mid-touch can't.
    const holdStill = (event: TouchEvent) => {
      if (lifted.current && event.cancelable) event.preventDefault();
    };
    // A long press would otherwise open the browser's menu (links, photos).
    const noMenu = (event: Event) => {
      if (lifted.current) event.preventDefault();
    };
    document.addEventListener("touchmove", holdStill, { passive: false });
    document.addEventListener("contextmenu", noMenu);
    return () => {
      document.removeEventListener("touchmove", holdStill);
      document.removeEventListener("contextmenu", noMenu);
      stop.current?.();
    };
  }, [enabled]);

  return useCallback(
    (event: ReactPointerEvent<HTMLElement>, item: T) => {
      if (!enabled || event.pointerType === "mouse" || !event.isPrimary) return;
      stop.current?.();
      const source = event.currentTarget;
      const id = event.pointerId;
      const start = { x: event.clientX, y: event.clientY };
      let point = start;
      let ghost: HTMLElement | null = null;
      let grab = { x: 0, y: 0 };
      let frame = 0;
      let over: string | null | undefined;
      const page = scroller(source);

      const dayAt = () => document.elementFromPoint(point.x, point.y)?.closest<HTMLElement>("[data-day]")?.dataset.day ?? null;
      const hover = () => {
        const day = dayAt();
        if (day === over) return;
        over = day;
        latest.current.onOver(item, day);
      };
      const follow = () => {
        if (ghost) ghost.style.transform = `translate3d(${point.x - grab.x}px, ${point.y - grab.y}px, 0) scale(1.04)`;
      };
      const scroll = () => {
        const speed = edgeSpeed(point.y, window.innerHeight);
        if (speed) {
          page.scrollBy(0, speed);
          hover();
        }
        frame = requestAnimationFrame(scroll);
      };

      // The post lifts: a copy follows the finger, and the page stops scrolling.
      const lift = () => {
        const box = source.getBoundingClientRect();
        const look = getComputedStyle(source);
        grab = { x: start.x - box.left, y: start.y - box.top };
        ghost = source.cloneNode(true) as HTMLElement;
        ghost.setAttribute("aria-hidden", "true");
        Object.assign(ghost.style, {
          position: "fixed",
          left: "0",
          top: "0",
          margin: "0",
          zIndex: "200",
          pointerEvents: "none",
          width: `${box.width}px`,
          height: `${box.height}px`,
          fontFamily: look.fontFamily,
          color: look.color,
          opacity: "0.95",
          transition: "none",
          boxShadow: "0 18px 40px -12px rgba(15, 15, 25, 0.45)",
        });
        document.body.appendChild(ghost);
        follow();
        lifted.current = true;
        navigator.vibrate?.(12);
        latest.current.onPick(item);
        hover();
        frame = requestAnimationFrame(scroll);
      };
      const timer = window.setTimeout(lift, HOLD_MS);

      const move = (e: PointerEvent) => {
        if (e.pointerId !== id) return;
        point = { x: e.clientX, y: e.clientY };
        if (!ghost) {
          // Moving straight away is a scroll, not a drag.
          if (Math.hypot(point.x - start.x, point.y - start.y) > SLOP_PX) end(false);
          return;
        }
        follow();
        hover();
      };
      const up = (e: PointerEvent) => {
        if (e.pointerId === id) end(true);
      };
      const cancel = (e: PointerEvent) => {
        if (e.pointerId === id) end(false);
      };

      function end(dropped: boolean) {
        window.clearTimeout(timer);
        cancelAnimationFrame(frame);
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        window.removeEventListener("pointercancel", cancel);
        stop.current = null;
        if (!ghost) return;
        ghost.remove();
        ghost = null;
        lifted.current = false;
        swallowNextClick();
        if (dropped) latest.current.onDrop(item, dayAt());
        latest.current.onEnd();
      }

      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
      window.addEventListener("pointercancel", cancel);
      stop.current = () => end(false);
    },
    [enabled],
  );
}
