import { useEffect, useState } from "react";
import { pollConfirmation, type Confirm, type Confirmation } from "./checkoutConfirmation";

// A return URL isn't proof of payment. Both Stripe flows can get back
// before the webhook settles, so give the API a bounded time to confirm.
export function useCheckoutConfirmation<T extends Confirmation>(
  sessionId: string | null,
  confirm: Confirm<T>,
  onConfirmed?: () => void,
) {
  const [result, setResult] = useState<T | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  useEffect(() => {
    setResult(null);
    setUnavailable(false);
    if (!sessionId) return;

    return pollConfirmation(sessionId, confirm, (value) => {
      setResult(value);
      setUnavailable(!value);
      if (value?.status === "active" || value?.status === "paid") onConfirmed?.();
    });
  }, [sessionId, confirm, onConfirmed]);

  return { result, unavailable };
}
