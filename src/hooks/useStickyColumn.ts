import { type RefObject, useEffect } from "react";

/** Keeps `--side-h` on the element current, so a column taller than the
 * screen can stick by its bottom instead of its top (see `.tlp-side`). */
export function useStickyColumn(ref: RefObject<HTMLElement | null>, enabled: boolean) {
  useEffect(() => {
    const element = ref.current;
    if (!element || !enabled) return;
    const update = () => element.style.setProperty("--side-h", `${element.offsetHeight}px`);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, enabled]);
}
