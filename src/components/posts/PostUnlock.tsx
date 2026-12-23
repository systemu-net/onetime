import { openMembershipPortal } from "@/apis/memberships";
import { joinMembership } from "@/components/memberships/join";
import type { RequireAccount } from "@/components/social/comments/CommentsList";
import { useCheckoutRedirect } from "@/components/support/useCheckoutRedirect";
import type { FullPost } from "@/types/posts";
import { moneyPer } from "@/utils/money";
import { Check, Crown, Lock, LockOpen } from "lucide-react";
import { useState } from "react";

type Props = { post: FullPost; requireAccount: RequireAccount; onSignIn?: () => void };

export default function PostUnlock({ post, requireAccount, onSignIn }: Props) {
  const { join: offer, viewer_membership_id: membership, author, photos } = post;
  const [busy, setBusy] = useCheckoutRedirect(false);
  const [error, setError] = useState<string | null>(null);

  const proceed = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const leaving = await requireAccount(`to unlock @${author.handle}'s post`, async (jwt) => {
        if (membership) {
          window.location.assign(await openMembershipPortal(jwt, membership));
          return true;
        }
        if (!offer) return false;
        const request = offer.tier_id == null ? { monthly_amount_cents: offer.price_cents } : { tier_id: offer.tier_id };
        return joinMembership(jwt, author.handle, request, { post_code: post.code, unlock_post: true });
      });
      if (!leaving) setBusy(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't open membership. Please try again.");
      setBusy(false);
    }
  };

  const price = offer && moneyPer(offer.price_cents, offer.currency, offer.interval);
  return (
    <section className="tlp-unlock" aria-label="Members-only post">
      {photos.length > 0 && (
        <div className="tlp-unlock-cover" style={{ backgroundColor: photos[0].color ?? undefined }}>
          {photos[0].placeholder && <img src={photos[0].placeholder} alt="" />}
          <span><Lock size={15} aria-hidden />{photos.length} {photos.length === 1 ? "photo" : "photos"}</span>
        </div>
      )}
      <div className="tlp-unlock-label"><Crown size={16} aria-hidden /> Members only</div>
      <h2 dir="auto">{post.public_preview || (offer ? "Unlock this post" : "An exclusive post from @" + author.handle)}</h2>
      {offer ? (
        <div className="tlp-unlock-perks">
          <p>
            {membership ? (
              <>Your membership doesn’t include this post. It’s available with <strong>{offer.name}</strong> ({price}).</>
            ) : offer.tier_id == null ? (
              <>Support @{author.handle} monthly to see the full post.</>
            ) : (
              <>Join <strong>{offer.name}</strong> to see the full post and support @{author.handle}.</>
            )}
          </p>
          {offer.benefits?.length ? (
            <ul>
              {offer.benefits.map((benefit, index) => <li key={index}><Check size={16} aria-hidden />{benefit}</li>)}
            </ul>
          ) : null}
        </div>
      ) : (
        <p>New memberships for this post aren’t available right now.</p>
      )}
      {(offer || membership) && (
        <button type="button" className="tlp-chip tlp-chip--accent tlp-unlock-action" onClick={proceed} disabled={busy}>
          <LockOpen size={17} aria-hidden />
          {busy ? "Opening…" : membership ? "Manage billing" : `Join for ${price}`}
        </button>
      )}
      {error && <p className="tlp-member-error" role="alert">{error}</p>}
      {onSignIn && (
        <p className="tlp-unlock-login">
          Already a member? <button type="button" onClick={onSignIn}>Sign in</button>
        </p>
      )}
    </section>
  );
}
