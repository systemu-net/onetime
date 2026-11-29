// The memberships someone holds (CREATOR_PAGES.md §3, phase 3), on Your
// creators: each with its status and renewal, "Manage" (Stripe's portal on
// the creator's account: card, invoices, cancel) and its post emails.
import { listMyMemberships, MembershipApiError, openMembershipPortal, setPostEmails } from "@/apis/memberships";
import { Btn, ErrorNote, Pill } from "@/components/copilot/ui";
import type { HeldMembership } from "@/types/memberships";
import { money } from "@/utils/money";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

function when(iso: string | null) {
  return iso ? new Date(iso).toLocaleDateString(undefined, { month: "long", day: "numeric" }) : null;
}

function Status({ membership }: { membership: HeldMembership }) {
  if (membership.status === "canceled") return <Pill>Ended</Pill>;
  if (membership.status === "past_due") return <Pill tone="warn">Payment problem</Pill>;
  if (membership.cancel_at_period_end) return <Pill tone="neutral">Ends {when(membership.current_period_end)}</Pill>;
  return <Pill tone="good">Active</Pill>;
}

export default function HeldMemberships({ token }: { token: string }) {
  const [rows, setRows] = useState<HeldMembership[] | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listMyMemberships(token)
      .then(setRows)
      .catch(() => setRows([]));
  }, [token]);

  if (!rows || rows.length === 0) return null;

  const manage = async (membership: HeldMembership) => {
    setBusy(membership.id);
    setError(null);
    try {
      window.location.assign(await openMembershipPortal(token, membership.id));
    } catch (err) {
      setError(err instanceof MembershipApiError ? err.message : "That didn't open. Try again.");
      setBusy(null);
    }
  };

  const toggleEmails = async (membership: HeldMembership) => {
    const updated = await setPostEmails(token, membership.id, !membership.notify_posts).catch(() => null);
    if (updated) setRows((list) => list?.map((row) => (row.id === updated.id ? updated : row)) ?? null);
  };

  return (
    <section aria-labelledby="memberships-title">
      <h2 id="memberships-title" className="text-[13px] font-semibold uppercase tracking-wide text-ink-3">
        Your memberships
      </h2>
      {error && (
        <div className="mt-3">
          <ErrorNote message={error} />
        </div>
      )}
      <ul className="mt-3 space-y-3">
        {rows.map((membership) => {
          const renews = !membership.cancel_at_period_end && membership.status !== "canceled" && when(membership.current_period_end);
          return (
            <li key={membership.id} className="rounded-bento bg-canvas-2 p-4 dark:bg-zinc-900">
              <div className="flex flex-wrap items-center gap-3">
                {membership.creator.avatar_url ? (
                  <img src={membership.creator.avatar_url} alt="" className="h-11 w-11 shrink-0 rounded-full object-cover" />
                ) : (
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-lilac-2 font-display font-bold text-violetBrand">
                    {membership.creator.display_name.slice(0, 1).toUpperCase()}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <Link to={`/@${membership.creator.handle}`} className="block truncate font-semibold hover:underline">
                    {membership.creator.display_name}
                  </Link>
                  <div className="truncate text-[13px] text-ink-3 dark:text-zinc-400">
                    {membership.label} · {money(membership.amount_cents, membership.currency)}/{membership.interval === "year" ? "year" : "month"}
                    {renews && ` · renews ${renews}`}
                  </div>
                </div>
                <Status membership={membership} />
              </div>
              {membership.status !== "canceled" && (
                <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-dashline pt-3 dark:border-zinc-800">
                  <Btn size="sm" variant="soft" onClick={() => manage(membership)} loading={busy === membership.id}>
                    Manage card or cancel
                  </Btn>
                  <label className="flex cursor-pointer items-center gap-2 text-[13px] text-ink-2 dark:text-zinc-300">
                    <input type="checkbox" checked={membership.notify_posts} onChange={() => toggleEmails(membership)} className="accent-violetBrand" />
                    Email me new members-only posts
                  </label>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
