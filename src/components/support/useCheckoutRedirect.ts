import { useEffect, useState } from "react";

// Stripe redirects leave the button busy until navigation. Back can restore
// that exact React tree from the browser cache without running mount again.
export function useCheckoutRedirect<T>(idle: T) {
  const [state, setState] = useState(idle);
  useEffect(() => {
    if (state === idle) return;
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) setState(idle);
    };
    window.addEventListener("pageshow", restore);
    return () => window.removeEventListener("pageshow", restore);
  }, [idle, state]);
  return [state, setState] as const;
}
