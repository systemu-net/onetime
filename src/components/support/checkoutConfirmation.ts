export type Confirmation = { status: "active" | "paid" | "pending" | "failed" };
export type Confirm<T extends Confirmation> = (sessionId: string, signal: AbortSignal) => Promise<T>;

// A timeout must advance the retry budget even if the caller never settles.
// An aborted attempt no longer owns the timer and must ignore late results.
export function pollConfirmation<T extends Confirmation>(
  sessionId: string,
  confirm: Confirm<T>,
  finish: (value: T | null) => void,
) {
  let timer: ReturnType<typeof setTimeout>;
  let current: AbortController;
  let attempts = 0;

  function retry(limit: number) {
    if (attempts >= limit) finish(null);
    else timer = setTimeout(check, 1500);
  }

  async function check() {
    attempts += 1;
    const controller = new AbortController();
    current = controller;
    timer = setTimeout(() => {
      controller.abort();
      retry(3);
    }, 8000);

    let value: T | undefined;
    try {
      value = await confirm(sessionId, controller.signal);
    } catch {
      // A network error is retryable, not a declined payment.
    }
    if (controller.signal.aborted) return;
    clearTimeout(timer);
    if (!value?.status) retry(3);
    else if (value.status === "pending") retry(6);
    else finish(value);
  }

  void check();
  return () => {
    clearTimeout(timer);
    current.abort();
  };
}
