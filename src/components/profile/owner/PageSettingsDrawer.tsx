// The page's settings that aren't on the page itself: its address, whether
// visitors can see it, and the way to money and plans. Everything you see on
// the page is edited where it is.
import { updateProfile } from "@/apis/profile";
import { cx } from "@/components/copilot/classes";
import { Drawer } from "@/components/copilot/ui";
import IdentityBadge from "@/components/profile/IdentityBadge";
import { BILLING_ROUTE, EARNINGS_ROUTE, MEMBERS_ROUTE, PLANS_ROUTE } from "@/routes";
import { ArrowUpRight } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import HiddenWordsSettings from "@/components/social/HiddenWordsSettings";
import HandleEditor from "./HandleEditor";
import { useOwnerPage } from "./ownerContext";
import { toast } from "@/components/social/toast";

export default function PageSettingsDrawer({
  open,
  onClose,
  onReviewHeld,
}: {
  open: boolean;
  onClose: () => void;
  /** Phase 4: what the hidden words held, waiting for review. */
  onReviewHeld: () => void;
}) {
  const { token, payload, save, patchPayload, refreshPublic } = useOwnerPage();
  const organization = payload.official_organization?.trim();

  const [savingVisibility, setSavingVisibility] = useState(false);
  const isPublic = payload.is_public !== false;
  const setPublic = async (on: boolean) => {
    setSavingVisibility(true);
    try {
      await save("page's visibility", () => updateProfile(token, { privacy: { is_public: on } }), () => setPublic(on));
      // ShopEditor reloads the catalog on is_public changes. Wait until the
      // server has committed visibility before requesting payment readiness.
      if (on) {
        patchPayload((page) => ({ ...page, is_public: true }));
        await refreshPublic(["support", "members_live", "shop"]).catch(() => toast("Page published. Reload to refresh support settings."));
      } else {
        patchPayload((page) => ({ ...page, is_public: false, support: null, members_live: false, shop: [] }));
      }
    } catch {
      // The owner bar shows the save error and offers a retry.
    } finally {
      setSavingVisibility(false);
    }
  };

  const setVisibility = async (key: "show_photo_history" | "show_followers", on: boolean) => {
    setSavingVisibility(true);
    const label = key === "show_followers" ? "followers setting" : "photo history setting";
    try {
      await save(label, async () => {
        const saved = await updateProfile(token, { privacy: { [key]: on } });
        // Older servers can accept a PATCH while ignoring an unknown privacy key.
        if (saved.privacy?.[key] !== on) throw new Error(`Could not confirm your ${label}. Reload and try again.`);
      }, () => setVisibility(key, on));
      patchPayload((page) => ({ ...page, [key]: on }));
    } catch {
      // Keep the confirmed value until a retry succeeds.
    } finally {
      setSavingVisibility(false);
    }
  };

  return (
    <Drawer open={open} onClose={onClose} title="Page settings" subtitle="Everything else is edited right on your page." width="max-w-md">
      <section aria-labelledby="settings-address">
        <h3 id="settings-address" className="mb-2 text-[13.5px] font-semibold">
          Page address
        </h3>
        <HandleEditor open={open} onSaved={onClose} />
      </section>

      <section aria-labelledby="settings-badge" className="mt-7">
        <h3 id="settings-badge" className="flex items-center gap-1.5 text-[13.5px] font-semibold">
          Profile badge
          <IdentityBadge verified={payload.verified} officialOrganization={organization} />
        </h3>
        <p className="mt-1 break-words text-[12.5px] text-ink-3 dark:text-zinc-400">
          {organization
            ? `The gold Verified organization badge marks this as the official page for ${organization}. No paid plan is required.`
            : "Blue Premium badges show a paid plan, not proof of identity. Gold Verified organization badges require an approved brand claim."}
        </p>
        {!organization && !payload.verified && (
          <Link to={PLANS_ROUTE} className="text-[13px] font-medium underline">
            Get Premium
          </Link>
        )}
      </section>

      <section aria-labelledby="settings-visibility" className="mt-7">
        <h3 id="settings-visibility" className="text-[13.5px] font-semibold">
          Who can see it
        </h3>
        <label className="mt-2 flex cursor-pointer items-start gap-3 rounded-xl border border-dashline bg-canvas-2 p-3.5 dark:border-zinc-700 dark:bg-zinc-900">
          <input
            type="checkbox"
            className="peer sr-only"
            checked={isPublic}
            disabled={savingVisibility}
            aria-busy={savingVisibility}
            onChange={(event) => void setPublic(event.target.checked)}
          />
          <span
            aria-hidden="true"
            className="mt-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full bg-black/15 p-0.5 transition peer-checked:bg-ink peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-violetBrand dark:bg-white/15 dark:peer-checked:bg-zinc-100"
          >
            <span className={cx("h-4 w-4 rounded-full bg-white shadow transition dark:bg-zinc-900", isPublic && "translate-x-4")} />
          </span>
          <span>
            <span className="block text-[13.5px] font-medium">{isPublic ? "Anyone with the link" : "Only you"}</span>
            <span className="block text-[12.5px] text-ink-3 dark:text-zinc-400">
              {isPublic
                ? "Your page, posts and Support card are open to everyone."
                : "Visitors see a \"this page is private\" note. You still see and edit everything."}
            </span>
          </span>
        </label>
        {(["show_followers", "show_photo_history"] as const).map((key) => (
          <label key={key} className="mt-2 flex cursor-pointer items-start gap-3 rounded-xl border border-dashline bg-canvas-2 p-3.5 dark:border-zinc-700 dark:bg-zinc-900">
            <input
              type="checkbox"
              className="peer sr-only"
              checked={payload[key] !== false}
              disabled={savingVisibility}
              aria-busy={savingVisibility}
              onChange={(event) => void setVisibility(key, event.target.checked)}
            />
            <span
              aria-hidden="true"
              className="mt-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full bg-black/15 p-0.5 transition peer-checked:bg-ink peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-violetBrand dark:bg-white/15 dark:peer-checked:bg-zinc-100"
            >
              <span className={cx("h-4 w-4 rounded-full bg-white shadow transition dark:bg-zinc-900", payload[key] !== false && "translate-x-4")} />
            </span>
            <span>
              <span className="block text-[13.5px] font-medium">
                {key === "show_followers" ? "Show how many people follow you" : "Show previous profile photos"}
              </span>
              <span className="block text-[12.5px] text-ink-3 dark:text-zinc-400">
                {key === "show_photo_history"
                  ? payload[key] !== false
                    ? "Anyone can browse your earlier photos when your page is public."
                    : "Only you can browse earlier photos."
                  : payload[key] !== false
                    ? "Visitors see your follower count. Only you see who they are."
                    : "Only you see the count, and who follows you."}
              </span>
            </span>
          </label>
        ))}
      </section>

      <HiddenWordsSettings onReview={onReviewHeld} />

      <section aria-labelledby="settings-more" className="mt-7">
        <h3 id="settings-more" className="text-[13.5px] font-semibold">
          Money and plan
        </h3>
        <ul className="mt-2 divide-y divide-dashline rounded-xl border border-dashline bg-canvas-2 dark:divide-zinc-800 dark:border-zinc-700 dark:bg-zinc-900">
          <SettingsLink to={EARNINGS_ROUTE} title="Earnings" hint="Payouts through Stripe, what you've earned, and your supporters." />
          {payload.members_enabled && <SettingsLink to={MEMBERS_ROUTE} title="Members" hint="Who pays you every month or year, and since when." />}
          <SettingsLink to={BILLING_ROUTE} title="Plan & billing" hint="Your thin.ly plan, which sets your fee and how many tiers you can offer." />
        </ul>
      </section>
    </Drawer>
  );
}

function SettingsLink({ to, title, hint }: { to: string; title: string; hint: string }) {
  return (
    <li>
      <Link to={to} className="flex items-center justify-between gap-3 px-3.5 py-3 transition hover:bg-black/[0.03]">
        <span>
          <span className="block text-[13.5px] font-medium">{title}</span>
          <span className="block text-[12.5px] text-ink-3 dark:text-zinc-400">{hint}</span>
        </span>
        <ArrowUpRight className="h-4 w-4 shrink-0 text-ink-3" aria-hidden="true" />
      </Link>
    </li>
  );
}
