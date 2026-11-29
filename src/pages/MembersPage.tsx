// Members (CREATOR_PAGES.md §3, phase 3): the people who pay a creator every
// month or year — which tier, since when, what they've paid in all and where
// they came from — and the creator's tiers at a glance. Tiers themselves are
// made and changed on the creator's page, in its Membership card.
import { listMembers, listTiers, MembershipApiError } from "@/apis/memberships";
import { Btn, BtnLink, ChoiceChip, ErrorNote, Eyebrow, Pill, SectionTitle, Skeleton, Surface } from "@/components/copilot/ui";
import MainLayout from "@/components/layouts/MainLayout";
import EarningsTabs from "@/components/memberships/EarningsTabs";
import { useNotification } from "@/Notifications";
import { EARNINGS_ROUTE, PLANS_ROUTE, profilePath } from "@/routes";
import type { MemberList, MemberRow, StudioTier, TierListing } from "@/types/memberships";
import { money, moneyPer, plural } from "@/utils/money";
import { fullDate } from "@/utils/timeAgo";
import { getCachedUser } from "@/utils/userCache";
import { Check, Crown, Pencil } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useCookies } from "react-cookie";
import { Link } from "react-router-dom";

function shortDate(iso: string | null) {
  return iso ? new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "—";
}

export default function MembersPage() {
  const [cookies] = useCookies(["token"]);
  const token = cookies.token as string;
  const { addNotification } = useNotification();

  const [listing, setListing] = useState<TierListing | null>(null);
  const [switchedOff, setSwitchedOff] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<"current" | "ended">("current");
  const [members, setMembers] = useState<MemberList | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  // Tiers are edited on the creator's page, in its Membership card.
  const handle = getCachedUser()?.handle;
  const tiersOnPage = handle ? `${profilePath(handle)}#members` : EARNINGS_ROUTE;

  const failed = useCallback((err: unknown, fallback: string) => {
    if (err instanceof MembershipApiError && err.status === 403) setSwitchedOff(true);
    else setError(err instanceof MembershipApiError ? err.message : fallback);
  }, []);

  useEffect(() => {
    if (!token) return;
    listTiers(token)
      .then(setListing)
      .catch((err) => failed(err, "Could not load your tiers."));
  }, [token, failed]);

  useEffect(() => {
    if (!token) return;
    setMembers(null);
    listMembers(token, status)
      .then(setMembers)
      .catch((err) => failed(err, "Could not load your members."));
  }, [token, status, failed]);

  const more = async () => {
    if (!members?.next_page) return;
    setLoadingMore(true);
    try {
      const next = await listMembers(token, status, members.next_page);
      setMembers((list) => (list ? { ...next, members: [...list.members, ...next.members.filter((m) => !list.members.some((x) => x.id === m.id))] } : next));
    } catch (err) {
      addNotification(err instanceof MembershipApiError ? err.message : "Could not load more members.", "error");
    } finally {
      setLoadingMore(false);
    }
  };

  if (switchedOff) {
    return (
      <MainLayout>
        <div className="tly-ui mx-auto w-full max-w-[720px] px-4 py-10 font-sans text-ink sm:px-7 dark:text-zinc-100">
          <Surface className="p-6">
            <h1 className="font-display text-[24px] font-bold tracking-[-0.02em]">Memberships aren't on for your page yet</h1>
            <p className="mt-2 text-[14px] leading-relaxed text-ink-3 dark:text-zinc-400">
              We're opening them creator by creator. Until then, people can support you one time from your page.
            </p>
            <BtnLink to={EARNINGS_ROUTE} variant="soft" className="mt-4">
              Back to Earnings
            </BtnLink>
          </Surface>
        </div>
      </MainLayout>
    );
  }

  if (!listing) {
    return (
      <MainLayout>
        <div className="mx-auto w-full max-w-[1200px] space-y-3.5 px-4 py-6 sm:px-7">
          <Skeleton className="h-10 w-64" />
          {error ? <ErrorNote message={error} /> : <Skeleton className="h-64 rounded-bento" />}
        </div>
      </MainLayout>
    );
  }

  const active = listing.tiers.filter((tier) => tier.active);
  const retired = listing.tiers.filter((tier) => !tier.active);
  const unlimited = listing.limit >= 1000;
  const atLimit = active.length >= listing.limit;
  const totals = members?.totals;
  const currency = totals?.currency ?? listing.currency;

  return (
    <MainLayout>
      <div className="tly-ui min-h-full bg-canvas font-sans text-ink dark:bg-zinc-950 dark:text-zinc-100">
        <div className="mx-auto w-full max-w-[1200px] px-4 pb-12 pt-2 sm:px-7">
          <EarningsTabs current="members" />
          <header className="mb-6 max-w-2xl">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              {listing.live ? (
                <Pill tone="good" dot>
                  Taking members
                </Pill>
              ) : (
                <Pill>Not taking members yet</Pill>
              )}
            </div>
            <h1 className="font-display text-[34px] font-bold leading-[1.05] tracking-[-0.03em]">Members</h1>
            <p className="mt-2 text-[15px] leading-relaxed text-ink-3 dark:text-zinc-400">
              People who pay you every month or year. They see your members-only posts and get an email when you post one.
            </p>
          </header>

          {!listing.live && (
            <Surface tone="sun" className="mb-3.5 px-6 py-4 text-[13.5px] leading-relaxed">
              <span className="font-semibold">Joining opens once Support is live on your page.</span> Set your tiers up now; the
              Join buttons work as soon as it is.{" "}
              <Link to={EARNINGS_ROUTE} className="font-semibold underline">
                Go to Support
              </Link>
            </Surface>
          )}

          {error && (
            <div className="mb-3.5">
              <ErrorNote message={error} />
            </div>
          )}

          {/* ── Numbers ──────────────────────────────────────────────────── */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            <Surface tone="mint" className="px-5 py-4">
              <Eyebrow>Members now</Eyebrow>
              <div className="mt-1 font-display text-[32px] font-extrabold leading-none tracking-[-0.03em]">
                {totals ? totals.members.toLocaleString() : "—"}
              </div>
              <p className="mt-1.5 text-[12px] text-ink-2/80">Including anyone whose last payment didn't go through yet</p>
            </Surface>
            <Surface tone="peach" className="px-5 py-4">
              <Eyebrow>Every month</Eyebrow>
              <div className="mt-1 font-display text-[32px] font-extrabold leading-none tracking-[-0.03em]">
                {totals ? money(totals.monthly_cents, currency) : "—"}
              </div>
              <p className="mt-1.5 text-[12px] text-ink-2/80">Before fees. A yearly member counts as a twelfth of their price.</p>
            </Surface>
            <Surface tone="lilac" className="px-5 py-4">
              <Eyebrow>Paid in all</Eyebrow>
              <div className="mt-1 font-display text-[32px] font-extrabold leading-none tracking-[-0.03em]">
                {totals ? money(totals.paid_cents, currency) : "—"}
              </div>
              <p className="mt-1.5 text-[12px] text-ink-2/80">By every member so far, less refunds</p>
            </Surface>
          </div>

          {/* ── Tiers ────────────────────────────────────────────────────── */}
          <section className="mt-8" aria-label="Your tiers">
            <SectionTitle
              title="Your tiers"
              hint={
                unlimited
                  ? "As many as you like on your plan."
                  : `${active.length} of ${plural(listing.limit, "tier")} on your ${listing.plan.charAt(0).toUpperCase()}${listing.plan.slice(1)} plan.`
              }
              action={
                <BtnLink to={tiersOnPage} variant="primary" size="sm">
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Edit tiers on your page
                </BtnLink>
              }
            />
            {atLimit && !unlimited && (
              <p className="mb-3 text-[13px] text-ink-3 dark:text-zinc-400">
                Your plan includes {plural(listing.limit, "tier")}.{" "}
                <Link to={PLANS_ROUTE} className="font-semibold text-ink underline dark:text-zinc-100">
                  See plans
                </Link>{" "}
                for more.
              </p>
            )}

            {active.length === 0 ? (
              <Surface className="px-6 py-8 text-center">
                <Crown className="mx-auto h-8 w-8 text-ink-3" aria-hidden="true" />
                <h3 className="mt-2 font-display text-[19px] font-bold">Make your first tier</h3>
                <p className="mx-auto mt-1 max-w-md text-[13.5px] text-ink-3 dark:text-zinc-400">
                  A name, a price, and what members get. You make it right on your page, in its Membership card, where people join.
                </p>
                <BtnLink to={tiersOnPage} variant="brand" className="mt-4">
                  Go to your page
                </BtnLink>
              </Surface>
            ) : (
              <div className="grid gap-3.5 md:grid-cols-2 xl:grid-cols-3">
                {active.map((tier) => (
                  <TierCard key={tier.id} tier={tier} />
                ))}
              </div>
            )}

            {retired.length > 0 && (
              <div className="mt-4">
                <Eyebrow className="mb-2">Retired — members keep them, nobody new can join</Eyebrow>
                <ul className="divide-y divide-dashline rounded-bento bg-canvas-2 shadow-bento-sm dark:divide-zinc-800 dark:bg-zinc-900">
                  {retired.map((tier) => (
                    <li key={tier.id} className="px-5 py-3 text-[13.5px]">
                      <b>{tier.name}</b> · {moneyPer(tier.price_cents, tier.currency, tier.interval)} · {plural(tier.members, "member")}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {/* ── Members ──────────────────────────────────────────────────── */}
          <section className="mt-8" aria-label="Your members">
            <SectionTitle
              title="Who's a member"
              hint="Newest first. Members can change or cancel from their thin.ly account."
              action={
                <div className="flex gap-1.5" role="radiogroup" aria-label="Show">
                  <ChoiceChip selected={status === "current"} onSelect={() => setStatus("current")}>
                    Now
                  </ChoiceChip>
                  <ChoiceChip selected={status === "ended"} onSelect={() => setStatus("ended")}>
                    Ended
                  </ChoiceChip>
                </div>
              }
            />
            {/* The rows carry their own padding. */}
            <Surface className="!p-0">
              {!members ? (
                <div className="space-y-2 p-5">
                  <Skeleton className="h-10" />
                  <Skeleton className="h-10" />
                </div>
              ) : members.members.length === 0 ? (
                <p className="px-6 py-8 text-center text-[13.5px] text-ink-3 dark:text-zinc-400">
                  {status === "current"
                    ? "No members yet. Share a members-only post: everyone sees a blurred preview and how to join."
                    : "Nobody has left. Members who cancel show here once their last paid month ends."}
                </p>
              ) : (
                <>
                  <div
                    className="hidden grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,0.8fr)_minmax(0,0.7fr)_minmax(0,1fr)] gap-3 border-b border-dashline px-5 py-2.5 font-mono text-[10.5px] uppercase tracking-[0.08em] text-ink-3 md:grid dark:border-zinc-800"
                    aria-hidden="true"
                  >
                    <span>Member</span>
                    <span>Tier</span>
                    <span>Since</span>
                    <span>Paid in all</span>
                    <span>Came from</span>
                  </div>
                  <ul className="divide-y divide-dashline dark:divide-zinc-800">
                    {members.members.map((member) => (
                      <MemberLine key={member.id} member={member} />
                    ))}
                  </ul>
                  {members.next_page && (
                    <div className="border-t border-dashline px-5 py-3 text-center dark:border-zinc-800">
                      <Btn variant="ghost" size="sm" loading={loadingMore} onClick={more}>
                        Show more
                      </Btn>
                    </div>
                  )}
                </>
              )}
            </Surface>
          </section>
        </div>
      </div>

    </MainLayout>
  );
}

function TierCard({ tier }: { tier: StudioTier }) {
  return (
    <Surface as="article" className="flex flex-col p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate font-display text-[19px] font-bold tracking-[-0.02em]">{tier.name}</h3>
          <p className="mt-0.5 text-[14px]">
            <b>{money(tier.price_cents, tier.currency)}</b>
            <span className="text-ink-3 dark:text-zinc-400"> / {tier.interval === "year" ? "year" : "month"}</span>
          </p>
        </div>
        <Pill tone={tier.members > 0 ? "good" : "neutral"}>{plural(tier.members, "member")}</Pill>
      </div>
      {tier.benefits.length > 0 ? (
        <ul className="mt-3 space-y-1.5 text-[13.5px] text-ink-2 dark:text-zinc-300">
          {tier.benefits.map((benefit) => (
            <li key={benefit} className="flex gap-2">
              <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-mint-d" aria-hidden="true" /> {benefit}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-[13px] text-ink-3 dark:text-zinc-400">No benefits listed yet.</p>
      )}
      {tier.posts > 0 && (
        <p className="mt-3 text-[12.5px] text-ink-3 dark:text-zinc-400">{plural(tier.posts, "post")} kept for this tier and above</p>
      )}
    </Surface>
  );
}

function statusLine(member: MemberRow) {
  if (member.status === "canceled") return { tone: "neutral" as const, text: `Ended ${shortDate(member.ended_at)}` };
  if (member.status === "past_due") return { tone: "warn" as const, text: "Payment didn't go through — Stripe is retrying" };
  if (member.cancel_at_period_end) return { tone: "info" as const, text: `Ends ${shortDate(member.current_period_end)}` };
  return null;
}

function MemberLine({ member }: { member: MemberRow }) {
  const note = statusLine(member);
  return (
    <li className="grid gap-1 px-5 py-3 text-[13.5px] md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,0.8fr)_minmax(0,0.7fr)_minmax(0,1fr)] md:items-center md:gap-3">
      <div className="min-w-0">
        <div className="truncate font-semibold">
          {member.handle ? (
            <Link to={`/@${member.handle}`} className="hover:underline">
              {member.name}
            </Link>
          ) : (
            member.name
          )}
        </div>
        <div className="truncate text-[12.5px] text-ink-3 dark:text-zinc-400">{member.email}</div>
        {note && (
          <Pill tone={note.tone} className="mt-1">
            {note.text}
          </Pill>
        )}
      </div>
      <div className="text-ink-2 dark:text-zinc-300">
        <span className="md:hidden text-ink-3">Tier: </span>
        {member.label} · {moneyPer(member.amount_cents, member.currency, member.interval)}
      </div>
      <div className="text-ink-2 dark:text-zinc-300" title={fullDate(member.started_at)}>
        <span className="md:hidden text-ink-3">Since </span>
        {shortDate(member.started_at)}
      </div>
      <div className="font-mono text-[13px]">
        <span className="font-sans text-ink-3 md:hidden">Paid </span>
        {money(member.total_paid_cents, member.currency)}
      </div>
      <div className="truncate text-ink-3 dark:text-zinc-400">
        <span className="md:hidden">From </span>
        {member.source.label}
      </div>
    </li>
  );
}

