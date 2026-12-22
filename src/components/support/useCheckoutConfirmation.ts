import { useEffect, useState } from "react";

// A return URL isn't proof of payment. Both Stripe flows can get back
// before the webhook settles, so give the API a bounded time to confirm.
export function useCheckoutConfirmation<T extends { status: "active" | "paid" | "pending" | "failed" }>(
  sessionId: string | null,
  confirm: (sessionId: string) => Promise<T>,
  onConfirmed?: () => void,
) {
  const [result, setResult] = useState<T | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  useEffect(() => {
    setResult(null);
    setUnavailable(false);
    if (!sessionId) return;

    let cancelled = false;
    let timer: number | undefined;
    let attempts = 0;
    const check = async () => {
      attempts += 1;
      let value: T;
      try {
        value = await confirm(sessionId);
      } catch {
        if (cancelled) return;
        if (attempts < 3) timer = window.setTimeout(check, 1500);
        else setUnavailable(true);
        return;
      }
      if (cancelled) return;
      if (value.status === "pending") {
        if (attempts < 6) timer = window.setTimeout(check, 1500);
        else setUnavailable(true);
        return;
      }
      setResult(value);
      if (value.status !== "failed") onConfirmed?.();
    };
    void check();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [sessionId, confirm, onConfirmed]);

  return { result, unavailable };
}
