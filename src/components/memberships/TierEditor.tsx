// Making or changing a membership tier, and retiring or removing one. Opened
// from the Membership card on the creator's own page.
import { deleteTier, MembershipApiError, saveTier } from "@/apis/memberships";
import { cx, inputClass } from "@/components/copilot/classes";
import { Btn, ChoiceChip, ErrorNote, Field, Modal } from "@/components/copilot/ui";
import type { StudioTier, TierInterval, TierListing } from "@/types/memberships";
import { currencySymbol, money, parseMoney, plural } from "@/utils/money";
import { useState } from "react";

const MAX_BENEFITS = 8;

// A new price is for people who join from now on; members keep what they
// signed up for.
export function TierEditor({
  token,
  tier,
  currency,
  onClose,
  onSaved,
}: {
  token: string;
  tier: StudioTier | null;
  currency: string;
  onClose: () => void;
  onSaved: (listing: TierListing, name: string, created: boolean) => void;
}) {
  const [name, setName] = useState(tier?.name ?? "");
  const [price, setPrice] = useState(tier ? String(tier.price_cents / 100) : "5");
  const [billing, setBilling] = useState<TierInterval>(tier?.interval ?? "month");
  const [benefits, setBenefits] = useState((tier?.benefits ?? []).join("\n"));
  const [welcome, setWelcome] = useState(tier?.welcome_note ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lines = benefits
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  const priceCents = parseMoney(price);
  const priceChanged = Boolean(tier && tier.members > 0 && (priceCents !== tier.price_cents || billing !== tier.interval));

  const save = async () => {
    if (!name.trim()) return setError("Give the tier a name.");
    if (lines.length > MAX_BENEFITS) return setError(`Up to ${MAX_BENEFITS} things members get.`);
    if (priceCents < 100 || priceCents > 100_000) return setError(`The price can be ${money(100, currency)} to ${money(100_000, currency)}.`);
    setSaving(true);
    setError(null);
    try {
      const result = await saveTier(token, tier?.id ?? null, {
        name: name.trim(),
        price_cents: priceCents,
        interval: billing,
        benefits: lines,
        welcome_note: welcome.trim(),
      });
      onSaved(result, name.trim(), !tier);
    } catch (err) {
      setError(err instanceof MembershipApiError ? err.message : "That didn't save. Try again.");
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={tier ? `Edit ${tier.name}` : "New tier"}
      layer="z-[96]"
      footer={
        <>
          <Btn variant="ghost" onClick={onClose}>
            Cancel
          </Btn>
          <Btn variant="primary" loading={saving} onClick={save}>
            {tier ? "Save" : "Add tier"}
          </Btn>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Name" htmlFor="tier-name">
          <input
            id="tier-name"
            data-autofocus
            maxLength={40}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Inner circle"
            className={inputClass}
          />
        </Field>
        <div>
          <span className="mb-1.5 block text-[13px] font-medium">Price</span>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center rounded-xl border border-dashline bg-canvas-2 px-3 focus-within:border-ink dark:border-zinc-700 dark:bg-zinc-900">
              <span className="text-ink-3">{currencySymbol(currency)}</span>
              <span className="sr-only">Price</span>
              <input
                inputMode="decimal"
                value={price}
                onChange={(e) => setPrice(e.target.value.replace(/[^\d.]/g, ""))}
                className="w-20 bg-transparent px-1.5 py-2.5 text-[14px] outline-none"
              />
            </label>
            <div className="flex gap-1.5" role="radiogroup" aria-label="Billed">
              <ChoiceChip selected={billing === "month"} onSelect={() => setBilling("month")}>
                Every month
              </ChoiceChip>
              <ChoiceChip selected={billing === "year"} onSelect={() => setBilling("year")}>
                Every year
              </ChoiceChip>
            </div>
          </div>
          <p className="mt-1.5 text-[12.5px] text-ink-3 dark:text-zinc-400">
            {priceChanged
              ? "The new price is for people who join from now on. Your current members keep theirs."
              : `Between ${money(100, currency)} and ${money(100_000, currency)}.`}
          </p>
        </div>
        <Field label="What members get" htmlFor="tier-benefits" hint={`One per line, up to ${MAX_BENEFITS}. Shown on your page with the tier.`}>
          <textarea
            id="tier-benefits"
            rows={4}
            value={benefits}
            onChange={(e) => setBenefits(e.target.value)}
            placeholder={"Members-only posts\nBehind the scenes every week\nYour name in the credits"}
            className={cx(inputClass, "resize-y")}
          />
        </Field>
        <Field label="Welcome note" htmlFor="tier-welcome" optional hint="In the email they get when they join, and on your page right after.">
          <textarea
            id="tier-welcome"
            rows={3}
            maxLength={2000}
            value={welcome}
            onChange={(e) => setWelcome(e.target.value)}
            placeholder="Thank you for joining! Here's what happens next…"
            className={cx(inputClass, "resize-y")}
          />
        </Field>
        {error && <ErrorNote message={error} />}
      </div>
    </Modal>
  );
}

export function RemoveTier({
  token,
  tier,
  onClose,
  onDone,
}: {
  token: string;
  tier: StudioTier;
  onClose: () => void;
  onDone: (listing: TierListing, retired: boolean) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const retire = tier.members > 0 || tier.posts > 0;

  const go = async () => {
    setBusy(true);
    setError(null);
    try {
      onDone(await deleteTier(token, tier.id), retire);
    } catch (err) {
      setError(err instanceof MembershipApiError ? err.message : "That didn't work. Try again.");
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={retire ? `Retire ${tier.name}?` : `Remove ${tier.name}?`}
      layer="z-[96]"
      footer={
        <>
          <Btn variant="ghost" onClick={onClose}>
            Keep it
          </Btn>
          <Btn variant="danger" loading={busy} onClick={go}>
            {retire ? "Retire tier" : "Remove tier"}
          </Btn>
        </>
      }
    >
      <p className="text-[14px] leading-relaxed text-ink-2 dark:text-zinc-300">
        {retire
          ? [
              "Nobody new can join it.",
              tier.members > 0 ? `Its ${plural(tier.members, "member")} keep it and keep paying until they cancel.` : null,
              tier.posts > 0 ? `${plural(tier.posts, "post")} kept for it stay at its price.` : null,
              "You can bring it back later.",
            ]
              .filter(Boolean)
              .join(" ")
          : "It comes off your page. Nobody has joined it, so nobody is affected."}
      </p>
      {error && (
        <div className="mt-3">
          <ErrorNote message={error} />
        </div>
      )}
    </Modal>
  );
}
