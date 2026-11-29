// Membership on the owner's page: the tiers as visitors see them (Join never
// works for the page's owner), with "Edit tiers" to add, change, retire or
// bring one back, right where they show.
import { listTiers, saveTier } from "@/apis/memberships";
import { Btn, Modal } from "@/components/copilot/ui";
import MembersSection from "@/components/memberships/MembersSection";
import MembershipPlaceholder from "@/components/memberships/MembershipPlaceholder";
import { RemoveTier, TierEditor } from "@/components/memberships/TierEditor";
import { PLANS_ROUTE } from "@/routes";
import type { StudioTier, TierListing } from "@/types/memberships";
import { moneyPer, plural } from "@/utils/money";
import { Pencil, Plus } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { closeSupportSheet } from "../layout";
import { useOwnerPage } from "./ownerContext";

export default function OwnerTiers() {
  const { token, save, refreshPublic, payload } = useOwnerPage();
  const [listing, setListing] = useState<TierListing | null>(null);
  const [managing, setManaging] = useState(false);
  const [editing, setEditing] = useState<StudioTier | "new" | null>(null);
  const [removing, setRemoving] = useState<StudioTier | null>(null);

  const load = useCallback(() => listTiers(token).then(setListing).catch(() => {}), [token]);
  useEffect(() => {
    void load();
  }, [load]);

  const changed = async (next: TierListing) => {
    setListing(next);
    await refreshPublic(["tiers", "members_live", "members_enabled"]).catch(() => {});
  };

  // One dialog at a time: the phone's support sheet makes way.
  const open = (then: () => void) => {
    closeSupportSheet();
    then();
  };

  const bringBack = async (tier: StudioTier) => {
    try {
      const next = await save("tier", () => saveTier(token, tier.id, { active: true }));
      await changed(next);
    } catch {
      // Shown in the owner bar.
    }
  };

  const tiers = payload.tiers ?? [];
  const active = listing?.tiers.filter((tier) => tier.active) ?? [];
  const retired = listing?.tiers.filter((tier) => !tier.active) ?? [];
  const atLimit = listing ? active.length >= listing.limit : false;

  return (
    <>
      {tiers.length > 0 ? (
        <MembersSection
          handle={payload.handle}
          tiers={tiers}
          membership={null}
          live={Boolean(payload.members_live)}
          token={token}
          onJoin={async () => false}
          ownerView
          headerAction={
            <button type="button" className="tlp-chip" data-owner onClick={() => open(() => setManaging(true))}>
              <Pencil size={14} aria-hidden="true" /> Edit tiers
            </button>
          }
        />
      ) : (
        <MembershipPlaceholder
          action={
            <button type="button" className="tlp-chip tlp-chip--accent tlp-tier-join" onClick={() => open(() => setEditing("new"))}>
              <Plus size={15} aria-hidden="true" /> Make a tier
            </button>
          }
        />
      )}

      <Modal
        open={managing}
        onClose={() => setManaging(false)}
        title="Your tiers"
        layer="z-[96]"
        footer={
          <Btn
            variant="primary"
            disabled={atLimit}
            onClick={() => {
              setManaging(false);
              setEditing("new");
            }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" /> New tier
          </Btn>
        }
      >
        {listing && (
          <div className="space-y-4">
            <ul className="divide-y divide-dashline rounded-xl border border-dashline">
              {active.map((tier) => (
                <li key={tier.id} className="flex flex-wrap items-center gap-2 px-3.5 py-3">
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{tier.name}</span>
                    <span className="block text-[12.5px] text-ink-3">
                      {moneyPer(tier.price_cents, tier.currency, tier.interval)} · {plural(tier.members, "member")}
                      {tier.posts > 0 ? ` · ${plural(tier.posts, "post")}` : ""}
                    </span>
                  </span>
                  <Btn
                    variant="soft"
                    size="sm"
                    onClick={() => {
                      setManaging(false);
                      setEditing(tier);
                    }}
                  >
                    Edit
                  </Btn>
                  <Btn
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setManaging(false);
                      setRemoving(tier);
                    }}
                  >
                    {tier.members > 0 || tier.posts > 0 ? "Retire" : "Remove"}
                  </Btn>
                </li>
              ))}
              {active.length === 0 && <li className="px-3.5 py-4 text-[13.5px] text-ink-3">No tiers on your page yet.</li>}
            </ul>
            {retired.length > 0 && (
              <div>
                <div className="mb-1.5 text-[12px] font-semibold uppercase tracking-wide text-ink-3">Retired: members keep them, nobody new can join</div>
                <ul className="divide-y divide-dashline rounded-xl border border-dashline">
                  {retired.map((tier) => (
                    <li key={tier.id} className="flex items-center gap-2 px-3.5 py-2.5 text-[13.5px]">
                      <span className="min-w-0 flex-1 truncate">
                        {tier.name} · {moneyPer(tier.price_cents, tier.currency, tier.interval)} · {plural(tier.members, "member")}
                      </span>
                      <Btn variant="ghost" size="sm" disabled={atLimit} onClick={() => void bringBack(tier)}>
                        Bring back
                      </Btn>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <p className="text-[12.5px] text-ink-3">
              {listing.limit >= 1000
                ? "As many tiers as you like on your plan."
                : `${active.length} of ${plural(listing.limit, "tier")} on your ${listing.plan.charAt(0).toUpperCase()}${listing.plan.slice(1)} plan.`}{" "}
              {atLimit && listing.limit < 1000 && (
                <Link to={PLANS_ROUTE} className="font-semibold text-ink underline">
                  See plans for more
                </Link>
              )}
              {!listing.live && " Joining opens once Support is live on your page."}
            </p>
          </div>
        )}
      </Modal>

      {editing && (
        <TierEditor
          token={token}
          tier={editing === "new" ? null : editing}
          currency={listing?.currency ?? "USD"}
          onClose={() => setEditing(null)}
          onSaved={(next) => {
            setEditing(null);
            void changed(next);
          }}
        />
      )}
      {removing && (
        <RemoveTier
          token={token}
          tier={removing}
          onClose={() => setRemoving(null)}
          onDone={(next) => {
            setRemoving(null);
            void changed(next);
          }}
        />
      )}
    </>
  );
}
