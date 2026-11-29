// The Support card on the owner's page. Live: the card as visitors see it
// (it never takes the owner's money) with "Edit card", which turns it into its
// editor right there. Not live yet: what's needed first, from setting up
// payments to switching the card on.
import { fetchSupport, updateSupportPage } from "@/apis/support";
import SupportCard from "@/components/support/SupportCard";
import SupportCardEditor from "@/components/support/SupportCardEditor";
import SupportPlaceholder from "@/components/support/SupportPlaceholder";
import type { SupportDashboard, SupportPageSettings } from "@/types/support";
import { Pencil } from "lucide-react";
import { useEffect, useState } from "react";
import { useOwnerPage } from "./ownerContext";

export default function OwnerSupport({ displayName }: { displayName: string }) {
  const { token, save, refreshPublic, payload } = useOwnerPage();
  const [dashboard, setDashboard] = useState<SupportDashboard | null>(null);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    fetchSupport(token)
      .then(setDashboard)
      .catch(() => {});
  }, [token]);

  const update = async (change: Partial<SupportPageSettings>, what: string) => {
    const next = await save(what, () => updateSupportPage(token, change));
    setDashboard(next);
    await refreshPublic(["support", "members_live"]).catch(() => {});
  };

  const ready = Boolean(dashboard?.platform_enabled && dashboard.account.ready);

  if (editing && dashboard) {
    return <SupportCardEditor page={dashboard.page} ready={ready} onSave={update} onDone={() => setEditing(false)} />;
  }

  if (payload.support) {
    return (
      <SupportCard
        handle={payload.handle}
        displayName={displayName}
        support={payload.support}
        placement="column"
        ownerView
        headerAction={
          <button
            type="button"
            data-owner
            onClick={() => setEditing(true)}
            disabled={!dashboard}
            className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[12px] font-semibold text-ink ring-1 ring-black/10 hover:ring-black/25"
          >
            <Pencil className="h-3 w-3" aria-hidden="true" /> Edit card
          </button>
        }
      />
    );
  }

  if (payload.is_public === false) {
    return <SupportPlaceholder body="Your page is private, so the Support card stays hidden until you open it to visitors (Page settings)." />;
  }

  if (dashboard && ready && !dashboard.page.enabled) {
    return (
      <SupportPlaceholder
        emoji={dashboard.page.unit_emoji}
        title="Your Support card is off"
        body="Payments are set up. Show the card on your page when you're ready, or change how it looks first."
        action={
          <span className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void update({ enabled: true }, "Support card").catch(() => {})}
              className="rounded-full bg-ink px-4 py-2 text-[13.5px] font-semibold text-white hover:bg-ink-2"
            >
              Show it on my page
            </button>
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="rounded-full bg-white px-4 py-2 text-[13.5px] font-semibold text-ink ring-1 ring-black/10 hover:ring-black/25"
            >
              Edit the card first
            </button>
          </span>
        }
      />
    );
  }

  return <SupportPlaceholder />;
}
