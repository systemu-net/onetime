// What the Earnings page says about the money. The server keeps one-time
// support and members' money apart (the top-level `earnings` figures are
// one-time support; `earnings.members` is members on their own), so the page
// shows each figure next to their sum, never one passed off as the other.
// "Where your supporters came from" counts both: a member is one supporter
// there, at what they have paid so far. No imports: the unit tests load it as
// it is.

type Money = (cents: number, currency: string) => string;

/** The part of GET /api/v1/support's `earnings` these words are made from. */
export interface EarningsFigures {
  total_cents: number;
  last_30_days_cents: number;
  previous_30_days_cents: number;
  supporters_count: number;
  members?: { count: number; paid_cents: number; last_30_days_cents: number; previous_30_days_cents: number };
}

export interface EarningsSummary {
  /** Members have paid: name both figures, not just their sum. */
  withMembers: boolean;
  /** One-time support and members together. */
  total_cents: number;
  last_30_days_cents: number;
  /** The last 30 days against the 30 before; null with nothing before. */
  change: number | null;
  /** Under "Earned so far": one line, or one per figure. */
  totalLines: string[];
  /** Under "Last 30 days", after the comparison: members' share, if any. */
  last30Note: string | null;
}

const NO_MEMBERS = { count: 0, paid_cents: 0, last_30_days_cents: 0, previous_30_days_cents: 0 };

export function earningsSummary(earnings: EarningsFigures, currency: string, money: Money): EarningsSummary {
  const members = earnings.members ?? NO_MEMBERS;
  const withMembers = members.count > 0;
  const last = earnings.last_30_days_cents + members.last_30_days_cents;
  const before = earnings.previous_30_days_cents + members.previous_30_days_cents;

  let totalLines = [plural(earnings.supporters_count, "supporter")];
  if (withMembers) {
    totalLines = [`${money(members.paid_cents, currency)} from ${plural(members.count, "member")}`];
    if (earnings.supporters_count > 0) {
      totalLines.unshift(`${money(earnings.total_cents, currency)} from ${plural(earnings.supporters_count, "supporter")}`);
    }
  }

  let last30Note: string | null = null;
  if (members.last_30_days_cents > 0) {
    last30Note = members.last_30_days_cents >= last ? "All of it from members" : `${money(members.last_30_days_cents, currency)} of it from members`;
  }

  return {
    withMembers,
    total_cents: earnings.total_cents + members.paid_cents,
    last_30_days_cents: last,
    change: before > 0 ? last / before - 1 : null,
    totalLines,
    last30Note,
  };
}

/** The title and hint over the sources list. */
export function sourcesHeading(withMembers: boolean): { title: string; hint: string } {
  if (!withMembers) {
    return {
      title: "Where your supporters came from",
      hint: "Every payment is traced back to the link that brought the person to your page.",
    };
  }
  return {
    title: "Where your supporters and members came from",
    hint: "Each one is traced back to the link that brought them to your page. A member counts once, with all they've paid so far.",
  };
}

/** Who paid through one source: "3 supporters", or "2 supporters · 1 member". */
export function sourcePeople(source: { supporters: number; members?: number }): string {
  const members = Math.min(Math.max(source.members ?? 0, 0), source.supporters);
  if (members === 0) return plural(source.supporters, "supporter");

  const oneTime = source.supporters - members;
  return oneTime > 0 ? `${plural(oneTime, "supporter")} · ${plural(members, "member")}` : plural(members, "member");
}

function plural(count: number, noun: string): string {
  return `${count.toLocaleString("en-US")} ${count === 1 ? noun : `${noun}s`}`;
}
