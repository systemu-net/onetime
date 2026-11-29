// An on/off switch that answers at once and settles with the server after
// (CREATOR_PAGES.md §12: "a like feels instant and rolls back cleanly").
//
// Taps change what's shown straight away. One request goes at a time, and
// the last tap wins: like, unlike, like in quick succession sends one "like"
// if the first hasn't left yet, and never leaves the server on a state the
// person didn't end on. A failure puts back what the server last agreed to
// and says so. No React here, so it's unit-tested (toggleQueue.test.ts).

export type Toggle = {
  /** Flip it (a tap on the button). */
  toggle: () => void;
  /** Turn it on or off (a double-tap only ever likes). */
  set: (on: boolean) => void;
  /** The server's word from elsewhere (the post loaded again): taken only while idle. */
  sync: (on: boolean) => void;
  /** What's shown now. */
  readonly shown: boolean;
};

export function createToggle<T>({
  initial,
  send,
  onShown,
  onSettled,
  onError,
}: {
  initial: boolean;
  /** Ask the server for `on`; resolves with its answer. */
  send: (on: boolean) => Promise<T>;
  onShown: (on: boolean) => void;
  /** Each answer from the server, in order. */
  onSettled?: (result: T, on: boolean) => void;
  /** After a failure, once what's shown is back to the server's state. */
  onError?: (error: unknown) => void;
}): Toggle {
  let confirmed = initial;
  let wanted = initial;
  let busy = false;

  const show = (on: boolean) => {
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
    toggle: () => {
      show(!wanted);
      void flush();
    },
    set: (on) => {
      if (on === wanted) return;
      show(on);
      void flush();
    },
    sync: (on) => {
      if (busy || wanted !== confirmed) return;
      confirmed = on;
      if (on !== wanted) show(on);
    },
    get shown() {
      return wanted;
    },
  };
}

/**
 * The count to show beside a toggle: the server's last count, moved by one
 * when what's shown differs from what that count included.
 */
export function shownCount(count: number, countedOn: boolean, shown: boolean): number {
  if (shown === countedOn) return count;
  return Math.max(0, count + (shown ? 1 : -1));
}
