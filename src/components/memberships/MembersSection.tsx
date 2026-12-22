// Membership on a creator's page (CREATOR_PAGES.md §1, phase 3), in the
// support column (the sheet on phones): each tier with its price, what
// members get, and Join. A visitor who's already a member sees theirs; one
// back from Stripe sees a thank-you while it settles.
import { confirmMembership } from "@/apis/memberships";
import { FAN_HOME_ROUTE } from "@/routes";
import type { PublicTier, ViewerMembership } from "@/types/memberships";
import { money, moneyPer } from "@/utils/money";
import { Check, Crown, PartyPopper } from "lucide-react";
import { type ReactNode, useCallback, useState } from "react";
import { useCheckoutConfirmation } from "@/components/support/useCheckoutConfirmation";
import { useCheckoutRedirect } from "@/components/support/useCheckoutRedirect";
import { Link, useSearchParams } from "react-router-dom";
import "../posts/posts.css";

export default function MembersSection({
  handle,
  tiers,
  membership,
  live,
  token,
  onJoin,
  ownerView = false,
  headerAction,
  onConfirmed,
}: {
  handle: string;
  tiers: PublicTier[];
  membership: ViewerMembership | null;
  /** Can visitors join right now (the creator's Stripe account takes payments)? */
  live: boolean;
  token?: string;
  /** Resolves true when the browser is on its way to checkout. */
  onJoin: (tierId: number) => Promise<boolean>;
  /** The creator looking at their own tiers: everything shows, nobody joins. */
  ownerView?: boolean;
  /** Beside the heading (the owner's "Edit tiers"). */
  headerAction?: ReactNode;
  onConfirmed?: () => void;
}) {
  const [params, setParams] = useSearchParams();
  const returning = params.get("membership") === "success";
  const sessionId = returning ? params.get("session_id") : null;
  const cancelled = params.get("membership") === "cancelled";
  const confirm = useCallback((id: string, signal: AbortSignal) => confirmMembership(token ?? "", handle, id, signal), [token, handle]);
  const { result: returned, unavailable } = useCheckoutConfirmation(token ? sessionId : null, confirm, onConfirmed);
  const [joining, setJoining] = useCheckoutRedirect<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const join = async (tierId: number) => {
    setJoining(tierId);
    setError(null);
    try {
      if (!(await onJoin(tierId))) setJoining(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Nothing was charged.");
      setJoining(null);
    }
  };

  const dismiss = () => {
    const next = new URLSearchParams(params);
    next.delete("membership");
    next.delete("session_id");
    setParams(next, { replace: true });
  };

  return (
    <section className="tlp-members" id="members" aria-labelledby="members-title">
      <div className="tlp-members-head">
        <h2 id="members-title" className="tlp-members-title">
          Membership
        </h2>
        {headerAction}
      </div>
      {cancelled && (
        <p className="tlp-member-note" role="status">
          Checkout cancelled — nothing was charged.
        </p>
      )}
      {returning && (unavailable || !token || !sessionId) ? (
        <p className="tlp-member-note" role="alert">
          {!token
            ? "Sign in to check your membership."
            : "We couldn't confirm your membership yet. Check your receipt before trying again."}
          <Link to={FAN_HOME_ROUTE}>Your creators</Link>
          <button type="button" className="tlp-chip" onClick={dismiss}>
            Done
          </button>
        </p>
      ) : (
        returning && (
          <div className="tlp-member-banner" role="status">
            {returned?.status === "active" && <PartyPopper size={20} aria-hidden />}
            <div>
              <b>
                {returned?.status === "active"
                  ? `Welcome to ${returned.label}`
                  : returned?.status === "failed"
                    ? "That payment didn't go through"
                    : "Finishing up…"}
              </b>
              {returned?.status === "active" && (
                <p>{returned.welcome_note || "Members-only posts open for you now. Your receipt is on its way."}</p>
              )}
              {returned?.status === "failed" && <p>Check your payment status before trying again.</p>}
            </div>
            <button type="button" className="tlp-chip" onClick={dismiss}>
              Done
            </button>
          </div>
        )
      )}

      {membership && (
        <p className="tlp-member-note">
          <Crown size={15} aria-hidden /> You're a member: <b>{membership.label}</b>
          {membership.cancel_at_period_end && membership.current_period_end
            ? ` · ends ${new Date(membership.current_period_end).toLocaleDateString(undefined, { month: "long", day: "numeric" })}`
            : ""}
          . Manage it from <Link to={FAN_HOME_ROUTE}>Your creators</Link>.
        </p>
      )}

      <div className="tlp-tiers">
        {tiers.map((tier) => {
          const mine = membership?.tier_id === tier.id;
          return (
            <article key={tier.id} className={`tlp-tier${mine ? " tlp-tier--mine" : ""}`}>
              <header>
                <h3>{tier.name}</h3>
                <p className="tlp-tier-price">
                  <b>{money(tier.price_cents, tier.currency)}</b> / {tier.interval === "year" ? "year" : "month"}
                </p>
              </header>
              {tier.benefits.length > 0 && (
                <ul>
                  {tier.benefits.map((benefit) => (
                    <li key={benefit}>
                      <Check size={15} aria-hidden /> {benefit}
                    </li>
                  ))}
                </ul>
              )}
              {mine ? (
                <span className="tlp-chip" aria-disabled>
                  <Crown size={15} aria-hidden /> Your membership
                </span>
              ) : (
                <button
                  type="button"
                  className="tlp-chip tlp-chip--accent tlp-tier-join"
                  disabled={ownerView || !live || returning || Boolean(membership) || joining !== null}
                  onClick={() => join(tier.id)}
                >
                  {joining === tier.id ? "Opening checkout…" : `Join for ${moneyPer(tier.price_cents, tier.currency, tier.interval)}`}
                </button>
              )}
            </article>
          );
        })}
      </div>
      {error && <p className="tlp-member-error">{error}</p>}
      {ownerView ? (
        <p className="tlp-member-small">These are your tiers: visitors join here. You can't join your own page.</p>
      ) : (
        <>
          {!live && <p className="tlp-member-note">Joining isn't open right now. Check back soon.</p>}
          <p className="tlp-member-small">Paid securely through Stripe, straight to the creator. Cancel any time from Your creators.</p>
        </>
      )}
    </section>
  );
}
