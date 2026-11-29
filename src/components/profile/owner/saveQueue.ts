// One write at a time for each kind of thing on the page (the profile, the
// links, the support card), in the order they were made, so a quick second
// edit is never overwritten by the first one's late reply. A failed write
// doesn't hold up the next. Pure, so it's tested on its own (npm test).

export type Queue = { run<T>(task: () => Promise<T>): Promise<T> };

export function createQueue(): Queue {
  let tail: Promise<unknown> = Promise.resolve();
  return {
    run<T>(task: () => Promise<T>): Promise<T> {
      const next = tail.then(task, task);
      tail = next.catch(() => undefined);
      return next;
    },
  };
}
