// An app-wide banner while a payment is failing: what happened, that nothing
// has stopped, and one link to fix it. Checked once per tab session (and again
// after five minutes), hidden on the billing page itself.

import { fetchBillingStatus } from "@/apis/billing";
import { BILLING_ROUTE } from "@/routes";
import type { BillingStatus } from "@/types/billing";
import { money } from "@/utils/money";
import { AlertTriangle, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useCookies } from "react-cookie";
import { Link, useLocation } from "react-router-dom";

const CACHE_KEY = "thinly:billing_status";
const DISMISS_KEY = "thinly:billing_alert_dismissed";
const FRESH_MS = 5 * 60 * 1000;

function cached(): BillingStatus | null {
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const { at, value } = JSON.parse(raw) as { at: number; value: BillingStatus };
    return Date.now() - at < FRESH_MS ? value : null;
  } catch {
    return null;
  }
}

export default function BillingAlert() {
  const [cookies] = useCookies(["token"]);
  const token = cookies.token as string | undefined;
  const { pathname } = useLocation();
  const [status, setStatus] = useState<BillingStatus | null>(() => cached());
  const [dismissed, setDismissed] = useState(() => {
    try {
      return sessionStorage.getItem(DISMISS_KEY) === "1";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (!token || cached()) return;
    let live = true;
    fetchBillingStatus(token)
      .then((value) => {
        if (!live) return;
        setStatus(value);
        try {
          sessionStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), value }));
        } catch {
          /* no storage: just check again next time */
        }
      })
      .catch(() => {
        /* the banner is a convenience; the billing page shows any error */
      });
    return () => {
      live = false;
    };
  }, [token, pathname]);

  if (!status || status.status !== "past_due" || dismissed || pathname.startsWith(BILLING_ROUTE)) return null;

  const amount = status.past_due?.amount_cents ? `${money(status.past_due.amount_cents)} ` : "";

  return (
    <div
      role="alert"
      className="tly-ui mb-4 flex items-start gap-3 rounded-2xl border border-coral bg-coral-2 px-4 py-3 font-sans text-[13.5px] text-ink dark:border-coral-d dark:bg-coral-d/20 dark:text-zinc-100"
    >
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-coral-d dark:text-coral" aria-hidden="true" />
      <p className="min-w-0 flex-1">
        Your {amount}payment for {status.plan_label} didn't go through. Your links still work —{" "}
        <Link to={`${BILLING_ROUTE}?fix=card`} className="font-semibold underline underline-offset-2">
          update your card
        </Link>{" "}
        to keep your plan.
      </p>
      <button
        type="button"
        onClick={() => {
          setDismissed(true);
          try {
            sessionStorage.setItem(DISMISS_KEY, "1");
          } catch {
            /* fine: it comes back on the next page */
          }
        }}
        className="-m-1 rounded-full p-1 text-ink-3 hover:bg-black/5 hover:text-ink dark:hover:bg-white/10"
      >
        <span className="sr-only">Hide for now</span>
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
