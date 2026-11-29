// One line inside the Shorten box, where links are made: "your links could read
// go.brandco.com/… instead of thin.ly/…". It shows the customer's own name —
// worked out from the website on their page — and takes them to set it up. It
// says nothing once their domain is live: the links themselves say it then.

import { fetchDomains, type DomainsOverview } from "@/apis/customDomains";
import { SHORT_URL } from "@/apis/config";
import { CUSTOM_DOMAIN_ROUTE } from "@/routes";
import { ArrowRight, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

const DISMISS_KEY = "thinly:domain-nudge:dismissed-at";
const QUIET_FOR = 14 * 24 * 3600 * 1000;

function dismissedRecently(): boolean {
  try {
    const at = Number(localStorage.getItem(DISMISS_KEY));
    return Number.isFinite(at) && Date.now() - at < QUIET_FOR;
  } catch {
    return false;
  }
}

export function DomainNudge({ token, onOverview }: { token: string; onOverview?: (overview: DomainsOverview) => void }) {
  const [overview, setOverview] = useState<DomainsOverview | null>(null);
  const [hidden, setHidden] = useState(dismissedRecently);

  useEffect(() => {
    if (!token) return;
    fetchDomains(token)
      .then((value) => {
        setOverview(value);
        onOverview?.(value);
      })
      .catch(() => setOverview(null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  if (!overview || !overview.enabled || hidden) return null;
  if (overview.domains.some((d) => d.status === "live")) return null;

  const waiting = overview.domains.find((d) => d.status !== "live");
  const name = waiting?.hostname ?? overview.suggestion ?? "go.yourbrand.com";

  return (
    <div className="mt-4 flex items-center gap-3 rounded-2xl bg-white/[0.06] px-4 py-3 text-[13px] text-white/75">
      <span className="min-w-0 flex-1">
        {waiting ? (
          <>
            <span className="font-mono font-semibold text-white">{waiting.hostname}</span> is waiting for its DNS record —
            finish it and every link carries your name.
          </>
        ) : (
          <>
            Make them yours: <span className="font-mono font-semibold text-white">{name}/{overview.example_code}</span> instead of{" "}
            <span className="font-mono">{SHORT_URL.replace(/^https?:\/\//, "")}/{overview.example_code}</span>.
          </>
        )}
      </span>
      <Link
        to={CUSTOM_DOMAIN_ROUTE}
        className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/10 px-3 py-1.5 text-[12.5px] font-medium text-white hover:bg-white/20"
      >
        {waiting ? "Finish set-up" : "Use my domain"} <ArrowRight className="size-3.5" aria-hidden="true" />
      </Link>
      {!waiting && (
        <button
          type="button"
          onClick={() => {
            try {
              localStorage.setItem(DISMISS_KEY, String(Date.now()));
            } catch {
              /* it just shows again next time */
            }
            setHidden(true);
          }}
          className="shrink-0 rounded-full p-1 text-white/45 hover:bg-white/10 hover:text-white"
          aria-label="Not now"
          title="Not now"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
