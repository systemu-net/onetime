// An on/off switch that answers at once and settles with the server after
// (CREATOR_PAGES.md §12: "a like feels instant and rolls back cleanly").
//
// Taps change what's shown straight away. One request goes at a time, and
// the last tap wins: like, unlike, like in quick succession sends one "like"
// if the first hasn't left yet, and never leaves the server on a state the
// person didn't end on. A failure puts back what the server last agreed to
// and says so. No React here, so it's unit-tested (toggleQueue.test.ts).

type Handlers<Value, Result> = {
  initial: Value;
  send: (value: Value) => Promise<Result>;
  onShown: (value: Value) => void;
  onSettled?: (result: Result, value: Value) => void;
  onError?: (error: unknown) => void;
};

// Reactions and binary toggles share the same last-tap-wins queue.
export function createChoice<Value, Result>({
  initial, send, onShown, onSettled, onError,
}: Handlers<Value, Result>) {
  let confirmed = initial;
  let wanted = initial;
  let busy = false;

  const show = (on: Value) => {
    wanted = on;
    onShown(on);
  };

  const flush = async () => {
    if (busy || wanted === confirmed) return;
    busy = true;
    const target = wanted;
    try {
      const result = await send(target);
      confirmed = target;
      onSettled?.(result, target);
    } catch (error) {
      busy = false;
      show(confirmed);
      onError?.(error);
      return;
    }
    busy = false;
    void flush();
  };

  return {
    set: (on: Value) => {
      if (on === wanted) return;
      show(on);
      void flush();
    },
    sync: (on: Value) => {
      if (busy || wanted !== confirmed) return;
      confirmed = on;
      if (on !== wanted) show(on);
    },
    get shown() {
      return wanted;
    },
  };
}

export function createToggle<T>(options: Handlers<boolean, T>) {
  const choice = createChoice(options);
  return Object.assign(choice, { toggle: () => choice.set(!choice.shown) });
}

export type Toggle = ReturnType<typeof createToggle>;

/**
 * The count to show beside a toggle: the server's last count, moved by one
 * when what's shown differs from what that count included.
 */
export function shownCount(count: number, countedOn: boolean, shown: boolean): number {
  if (shown === countedOn) return count;
  return Math.max(0, count + (shown ? 1 : -1));
}
