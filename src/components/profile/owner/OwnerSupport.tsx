// The Support card on the owner's page. Live: the card as visitors see it
// (it never takes the owner's money) with "Edit card", which turns it into its
// editor right there. Not live yet: what's needed first, from setting up
// payments to switching the card on.
import { fetchSupport, updateSupportPage } from "@/apis/support";
import { Btn, BtnLink, CopyButton } from "@/components/copilot/ui";
import { EARNINGS_ROUTE } from "@/routes";
import SupportCard from "@/components/support/SupportCard";
import SupportCardEditor from "@/components/support/SupportCardEditor";
import SupportPlaceholder from "@/components/support/SupportPlaceholder";
import type { SupportDashboard, SupportPageSettings } from "@/types/support";
import { Pencil } from "lucide-react";
import { createQueue } from "./saveQueue";
import { useEffect, useRef, useState } from "react";
import { useOwnerPage } from "./ownerContext";
import { toast } from "@/components/social/toast";

export default function OwnerSupport({ displayName }: { displayName: string }) {
  const { token, save, refreshPublic, payload } = useOwnerPage();
  const [dashboard, setDashboard] = useState<SupportDashboard | null>(null);
  const [editing, setEditing] = useState(false);

  const queue = useRef(createQueue()).current;
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    setFailed(false);
    fetchSupport(token)
      .then((value) => {
        if (active) setDashboard(value);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [token, retry]);

  const update = (change: Partial<SupportPageSettings>, what: string) =>
    save(what, () =>
      queue.run(async () => {
        const next = await updateSupportPage(token, change);
        setDashboard(next);
        await refreshPublic(["support", "members_live"]).catch(() => toast("Card saved. Reload to refresh your page."));
      }),
    );

  if (failed) {
    return (
      <SupportPlaceholder
        title="Support settings unavailable"
        body="We couldn't load your payment settings."
        action={<Btn onClick={() => setRetry((attempt) => attempt + 1)}>Try again</Btn>}
      />
    );
  }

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
          <div data-owner className="flex flex-wrap items-center justify-between gap-2">
            <Btn size="sm" variant="soft" onClick={() => setEditing(true)} disabled={!dashboard}>
              <Pencil size={14} aria-hidden /> Edit card
            </Btn>
            <CopyButton text={`${payload.public_url}#support`} label="Copy support link" />
          </div>
        }
      />
    );
  }

  if (!dashboard) return <div id="support" className="tlp-skel h-44" aria-label="Loading support settings" />;

  const privatePage = payload.is_public === false;
  const canPublish = !privatePage && ready && !dashboard.page.enabled;
  return (
    <SupportPlaceholder
      emoji={dashboard.page.unit_emoji}
      title={dashboard.page.headline || "Fund your next project"}
      body={
        privatePage
          ? "Your page is private. You can prepare your support card before going public."
          : canPublish
            ? "Payments are ready. Publish your support card when you're ready to accept contributions."
            : !dashboard.platform_enabled
              ? "Payments are currently unavailable. You can still prepare your card."
              : "Choose a price and a goal, then connect Stripe to start receiving support."
      }
      action={
        <span className="flex flex-wrap gap-2">
          <Btn size="sm" onClick={() => setEditing(true)}>
            <Pencil size={14} aria-hidden /> Edit support card
          </Btn>
          {canPublish ? (
            <Btn size="sm" variant="soft" onClick={() => void update({ enabled: true }, "Support card").catch(() => {})}>
              Publish card
            </Btn>
          ) : (
            !ready &&
            dashboard.platform_enabled && (
              <BtnLink size="sm" variant="soft" to={EARNINGS_ROUTE}>
                Set up payments
              </BtnLink>
            )
          )}
        </span>
      }
    />
  );
}
