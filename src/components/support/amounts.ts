import type { SupportCardInfo } from "../../types/support";

// Parse the full input. A partial parse or rounding can change the amount
// the supporter intended to pay.
export function customAmount(text: string): number {
  const match = /^(\d+)(?:[.,](\d{0,2}))?$/.exec(text.trim());
  if (!match) return 0;
  const cents = Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  return Number.isSafeInteger(cents) ? cents : 0;
}

// The unit price and quantities can be edited independently. Only offer
// combinations that checkout can charge, including on older cards.
export function availablePicks(card: SupportCardInfo): number[] {
  const picks = card.suggested_quantities.filter((q) => {
    const amount = q * card.unit_price_cents;
    return amount >= card.min_amount_cents && amount <= card.max_amount_cents;
  });
  return picks.length ? picks : [1];
}

export function goalProgress(goal: NonNullable<SupportCardInfo["goal"]>) {
  const reached = goal.raised_cents >= goal.amount_cents;
  const percentage = Math.floor((goal.raised_cents * 100) / goal.amount_cents);
  // The API's rounded fraction can already be 1 when a few cents are missing.
  return { reached, percentage: Math.min(percentage, 100) };
}
