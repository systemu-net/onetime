// Earnings — the creator's side of thin.ly Support.
//
// Three jobs: get paid (connect Stripe once), decide what support looks like
// on the page (a unit, a price, an optional goal), and — the part other tip
// jars don't have — see which link, channel or campaign each supporter, and
// each member, came through.

import { ApiError } from "@/apis/copilot";
import { fetchSupport, fetchSupporters, refreshStripeConnect, startStripeConnect, updateSupporter } from "@/apis/support";
import { cx } from "@/components/copilot/classes";
import { Btn, BtnLink, CopyButton, ErrorNote, Eyebrow, Meter, Pill, SectionTitle, Skeleton, Surface } from "@/components/copilot/ui";
import MainLayout from "@/components/layouts/MainLayout";
import EarningsTabs from "@/components/memberships/EarningsTabs";
import {
  ClampedText,
  CommentThread,
  LetterAvatar,
  OwnerReply,
  type Owner,
  RepliesToggle,
  SupportChip,
} from "@/components/support/comments";
import { earningsSummary, sourcePeople, sourcesHeading } from "@/components/support/earningsSummary";
import { fullDate, timeAgo } from "@/utils/timeAgo";
import { useNotification } from "@/Notifications";
import { CAMPAIGN_NEW_ROUTE, MEMBERS_ROUTE, PLANS_ROUTE } from "@/routes";
import type { SupportDashboard, Supporter } from "@/types/support";
import { money, percent } from "@/utils/money";
import { getCachedUser } from "@/utils/userCache";
import { Menu, MenuButton, MenuItem, MenuItems } from "@headlessui/react";
import { ArrowUpRight, Ban, Check, ChevronDown, EllipsisVertical, Eye, EyeOff, Wallet } from "lucide-react";
import { block as blockAccount, FanApiError, unblock as unblockAccount } from "@/apis/fans";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useCookies } from "react-cookie";
import { Link, useSearchParams } from "react-router-dom";

const SOURCE_LABEL: Record<string, string> = {
  channel: "Campaign",
  link: "Short link",
  utm: "Tagged link",
  referrer: "Website",
  direct: "Direct",
};

export default function EarningsPage() {
  const [cookies] = useCookies(["token"]);
  const token = cookies.token as string;
  const [params, setParams] = useSearchParams();
  const { addNotification } = useNotification();

  const [data, setData] = useState<SupportDashboard | null>(null);
  const [supporters, setSupporters] = useState<Supporter[] | null>(null);
  const [supportersTotal, setSupportersTotal] = useState(0);
  const [nextSupporters, setNextSupporters] = useState<number | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  // You, as you appear when replying under a supporter.
  const owner = useMemo<Owner>(() => {
    const user = getCachedUser();
    return { label: user?.handle ? `@${user.handle}` : "You", avatarUrl: user?.avatar_url ?? null };
  }, []);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      setData(await fetchSupport(token));
      const list = await fetchSupporters(token);
      setSupporters(list.supporters);
      setSupportersTotal(list.pagination.count);
      setNextSupporters(list.pagination.next);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load earnings.");
    }
  }, [token]);

  // Returning from Stripe's onboarding: re-read the account before showing it.
  useEffect(() => {
    const back = params.get("connect");
    if (!token) return;
    if (back) {
      refreshStripeConnect(token)
        .catch(() => null)
        .finally(() => {
          setParams({}, { replace: true });
          load();
        });
    } else {
      load();
    }
    // Runs once per visit; `params` is only read for the first render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const connect = async () => {
    setBusy("connect");
    setError(null);
    try {
      const { url } = await startStripeConnect(token);
      window.location.assign(url);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not start Stripe setup.");
      setBusy(null);
    }
  };

  const moreSupporters = async () => {
    if (!nextSupporters) return;
    setLoadingMore(true);
    try {
      const list = await fetchSupporters(token, nextSupporters);
      setSupporters((current) => {
        const seen = new Set((current ?? []).map((s) => s.id));
        return [...(current ?? []), ...list.supporters.filter((s) => !seen.has(s.id))];
      });
      setSupportersTotal(list.pagination.count);
      setNextSupporters(list.pagination.next);
    } catch (err) {
      addNotification(err instanceof ApiError ? err.message : "Could not load more supporters.", "error");
    } finally {
      setLoadingMore(false);
    }
  };

  const patchSupporter = async (id: number, changes: { reply?: string; hidden?: boolean }) => {
    try {
      const updated = await updateSupporter(token, id, changes);
      setSupporters((list) => (list ?? []).map((s) => (s.id === id ? updated : s)));
    } catch (err) {
      addNotification(err instanceof ApiError ? err.message : "Could not update.", "error");
    }
  };

  // Blocking someone who supported you while signed in (CREATOR_PAGES.md §11):
  // they can't support you again and leave your page's wall.
  const toggleBlock = async (supporter: Supporter) => {
    try {
      if (supporter.block_id) {
        await unblockAccount(token, supporter.block_id);
        setSupporters((list) => (list ?? []).map((s) => (s.id === supporter.id ? { ...s, block_id: null } : s)));
        addNotification(`Unblocked ${supporter.name || "them"}.`, "success");
      } else {
        const row = await blockAccount(token, { support_id: supporter.id });
        setSupporters((list) => (list ?? []).map((s) => (s.id === supporter.id ? { ...s, block_id: row.id } : s)));
        addNotification(`Blocked ${supporter.name || "them"}. They can't support you again, and they're off your page.`, "success");
      }
    } catch (err) {
      addNotification(err instanceof FanApiError ? err.message : "Could not update.", "error");
    }
  };

  if (!data) {
    return (
      <MainLayout>
        <div className="mx-auto w-full max-w-[1200px] space-y-3.5 px-4 py-6 sm:px-7">
          <Skeleton className="h-10 w-64" />
          {error ? <ErrorNote message={error} /> : <Skeleton className="h-64 rounded-bento" />}
        </div>
      </MainLayout>
    );
  }

  const { account, fee, earnings, page } = data;
  const currency = page.currency;
  const ready = account.ready === true;
  // One-time support and members' money: each named, and their sum.
  const summary = earningsSummary(earnings, currency, money);
  const { change } = summary;
  const sourcesTitle = sourcesHeading(summary.withMembers);
  const topSource = Math.max(1, ...data.sources.map((s) => s.amount_cents));
  // The creator's page, where the Support card is edited.
  const pagePath = page.public_url.replace(/^https?:\/\/[^/]+/, "");

  return (
    <MainLayout>
      <div className="tly-ui min-h-full bg-canvas font-sans text-ink dark:bg-zinc-950 dark:text-zinc-100">
        <div className="mx-auto w-full max-w-[1200px] px-4 pb-12 pt-2 sm:px-7">
          <EarningsTabs current="support" />
          <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                {data.live ? (
                  <Pill tone="good" dot>
                    Taking support
                  </Pill>
                ) : (
                  <Pill>Not live yet</Pill>
                )}
                <Pill tone="brand">{fee.percent}% platform fee</Pill>
              </div>
              <h1 className="font-display text-[34px] font-bold leading-[1.05] tracking-[-0.03em]">Earnings</h1>
              <p className="mt-2 text-[15px] leading-relaxed text-ink-3 dark:text-zinc-400">
                Let the people who follow your links support you — one tap, no account — and see exactly which link
                brought each of them.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <CopyButton text={page.public_url} label="Copy page link" />
              <BtnLink to={`${page.public_url.replace(/^https?:\/\/[^/]+/, "")}?view=public`} variant="soft">
                View my page <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </BtnLink>
            </div>
          </header>

          {!data.platform_enabled && (
            <Surface tone="sun" className="mb-3.5 px-6 py-4 text-[13.5px] leading-relaxed">
              <span className="font-semibold">Payments are not switched on for this thin.ly server yet.</span> You can
              set your page up now; supporters will be able to pay as soon as they are.
            </Surface>
          )}

          {error && (
            <div className="mb-3.5">
              <ErrorNote message={error} />
            </div>
          )}

          {/* ── Setup ────────────────────────────────────────────────────── */}
          {!data.live && (
            <Surface tone="ink" className="mb-3.5 overflow-hidden px-6 py-6">
              <div className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-[radial-gradient(circle,rgba(124,58,237,0.28),transparent_70%)]" />
              <div className="relative">
                <Eyebrow className="text-white">Three steps to your first supporter</Eyebrow>
                <ol className="mt-4 grid gap-3 md:grid-cols-3">
                  <Step
                    n={1}
                    done={ready}
                    title="Connect Stripe"
                    body="Support goes straight into your own Stripe account. We never hold your money."
                  >
                    {ready ? null : (
                      <Btn variant="brand" size="sm" onClick={connect} loading={busy === "connect"} disabled={!data.platform_enabled}>
                        <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
                        {account.connected ? "Finish Stripe setup" : "Connect Stripe"}
                      </Btn>
                    )}
                  </Step>
                  <Step
                    n={2}
                    done={ready && page.unit_price_cents > 0}
                    title="Set your price"
                    body={`A ${page.unit_name} is ${money(page.unit_price_cents, currency)}. Change it, or add a goal, on your page.`}
                  />
                  <Step n={3} done={page.enabled} title="Switch it on" body="The Support card shows on your page, next to your posts.">
                    {ready && data.platform_enabled && (
                      <BtnLink to={`${pagePath}#support`} variant="onDark" size="sm">
                        Go to your page
                      </BtnLink>
                    )}
                  </Step>
                </ol>
              </div>
            </Surface>
          )}

          {/* ── Numbers ──────────────────────────────────────────────────── */}
          <div className="grid grid-cols-2 gap-3.5 xl:grid-cols-4">
            <Surface tone="mint" className="px-5 py-4">
              <Eyebrow>Earned so far</Eyebrow>
              <div className="mt-1 font-display text-[32px] font-extrabold leading-none tracking-[-0.03em]">
                {money(summary.total_cents, currency)}
              </div>
              <div className="mt-1.5 space-y-0.5 text-[12px] text-ink-2/80">
                {summary.totalLines.map((line) => (
                  <p key={line}>{line}</p>
                ))}
              </div>
            </Surface>
            <Surface tone="peach" className="px-5 py-4">
              <Eyebrow>Last 30 days</Eyebrow>
              <div className="mt-1 font-display text-[32px] font-extrabold leading-none tracking-[-0.03em]">
                {money(summary.last_30_days_cents, currency)}
              </div>
              <div className="mt-1.5 space-y-0.5 text-[12px] text-ink-2/80">
                <p>{change === null ? "No earlier period to compare" : `${change >= 0 ? "+" : ""}${percent(change)} vs the 30 days before`}</p>
                {summary.last30Note && <p>{summary.last30Note}</p>}
              </div>
            </Surface>
            <Surface tone="lilac" className="px-5 py-4">
              <Eyebrow>Your fee</Eyebrow>
              <div className="mt-1 font-display text-[32px] font-extrabold leading-none tracking-[-0.03em]">{fee.percent}%</div>
              <p className="mt-1.5 text-[12px] text-ink-2/80">
                {fee.next ? (
                  <>
                    Drops to {fee.next.percent}% on{" "}
                    <Link to={PLANS_ROUTE} className="font-semibold capitalize underline">
                      {fee.next.tier}
                    </Link>
                  </>
                ) : (
                  "The lowest there is."
                )}
              </p>
            </Surface>
            <Surface tone="sky" className="px-5 py-4">
              <Eyebrow>Goal</Eyebrow>
              {page.goal_amount_cents ? (
                <>
                  <div className="mt-1 font-display text-[32px] font-extrabold leading-none tracking-[-0.03em]">
                    {percent(earnings.goal_raised_cents / page.goal_amount_cents)}
                  </div>
                  <Meter className="mt-2" value={earnings.goal_raised_cents / page.goal_amount_cents} tone="ink" track="bg-white/60" label="Goal progress" />
                </>
              ) : (
                <>
                  <div className="mt-1 font-display text-[32px] font-extrabold leading-none tracking-[-0.03em] text-ink/40">—</div>
                  <p className="mt-1.5 text-[12px] text-ink-2/80">Add one below to give people a reason.</p>
                </>
              )}
            </Surface>
          </div>

          <div className="mt-3.5 grid gap-3.5 xl:grid-cols-[minmax(0,1fr)_minmax(0,420px)] xl:items-start">
            <div className="flex flex-col gap-3.5">
              {/* ── Sources ──────────────────────────────────────────────── */}
              <Surface className="px-6 py-5">
                <SectionTitle title={sourcesTitle.title} hint={sourcesTitle.hint} />
                {data.sources.length === 0 ? (
                  <div className="rounded-xl bg-canvas px-5 py-6 text-[13.5px] leading-relaxed text-ink-3 dark:bg-zinc-800/60 dark:text-zinc-400">
                    Nothing yet. Share your page through thin.ly links — one per place you post — and this fills in
                    with what each of them earned.
                    <div className="mt-3">
                      <BtnLink to={CAMPAIGN_NEW_ROUTE} variant="soft" size="sm">
                        Plan a campaign for my page
                      </BtnLink>
                    </div>
                  </div>
                ) : (
                  <ul className="space-y-3.5">
                    {data.sources.map((source) => (
                      <li key={`${source.kind}-${source.label}`}>
                        <div className="flex items-baseline justify-between gap-3">
                          <span className="min-w-0 truncate text-[14px] font-semibold">{source.label}</span>
                          <span className="shrink-0 font-display text-[16px] font-bold">{money(source.amount_cents, currency)}</span>
                        </div>
                        {/* Every bar spans the full row, so their lengths compare. */}
                        <div className="mt-1 h-2 overflow-hidden rounded-full bg-ink/[0.06] dark:bg-white/10">
                          <div className="h-full rounded-full bg-gradient-to-r from-violetBrand to-violetBrand-2" style={{ width: `${Math.max(3, (source.amount_cents / topSource) * 100)}%` }} />
                        </div>
                        <div className="mt-1 font-mono text-[11px] text-ink-3 dark:text-zinc-400">
                          {SOURCE_LABEL[source.kind] ?? source.kind} · {sourcePeople(source)}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </Surface>

              {/* ── Supporters ───────────────────────────────────────────── */}
              <Surface className="px-6 py-5">
                <SectionTitle
                  title={supporters && supportersTotal > 0 ? `${supportersTotal.toLocaleString()} ${supportersTotal === 1 ? "supporter" : "supporters"}` : "Supporters"}
                  hint="Reply and it shows under their message on your page."
                />
                {supporters === null ? (
                  <Skeleton className="h-24 w-full" />
                ) : supporters.length === 0 ? (
                  <p className="rounded-xl bg-canvas px-4 py-8 text-center text-[13.5px] text-ink-3 dark:bg-zinc-800/60 dark:text-zinc-400">
                    {summary.withMembers ? (
                      <>
                        One-time supporters will appear here. Your members are under{" "}
                        <Link to={MEMBERS_ROUTE} className="font-semibold text-ink underline dark:text-zinc-100">
                          Members
                        </Link>
                        .
                      </>
                    ) : (
                      "Your first supporter will appear here."
                    )}
                  </p>
                ) : (
                  <>
                    <ul className="mt-2 space-y-6">
                      {supporters.map((supporter) => (
                        <SupporterRow
                          key={supporter.id}
                          supporter={supporter}
                          unit={page.unit_name}
                          emoji={page.unit_emoji}
                          owner={owner}
                          onPatch={patchSupporter}
                          onBlock={toggleBlock}
                        />
                      ))}
                    </ul>
                    {nextSupporters !== null && (
                      <button
                        type="button"
                        onClick={moreSupporters}
                        disabled={loadingMore}
                        className="mt-5 inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[14px] font-semibold text-violetBrand transition hover:bg-lilac-2 disabled:opacity-60 dark:text-violetBrand-2 dark:hover:bg-violetBrand/15"
                      >
                        <ChevronDown className="h-4 w-4" aria-hidden="true" />
                        {loadingMore ? "Loading…" : "Show more"}
                      </button>
                    )}
                  </>
                )}
              </Surface>
            </div>

            {/* ── The card on the page: edited where visitors see it ───── */}
            <Surface className="px-6 py-5">
              <Eyebrow>Your Support card</Eyebrow>
              <div className="mt-3 flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-coral-2 text-[22px]" aria-hidden="true">
                  {page.unit_emoji}
                </span>
                <div className="min-w-0">
                  <div className="truncate font-display text-[17px] font-bold">{page.headline || "Support"}</div>
                  <div className="text-[13px] text-ink-3 dark:text-zinc-400">
                    A {page.unit_name} is {money(page.unit_price_cents, currency)} ·{" "}
                    {page.enabled ? (data.live ? "on your page" : "switched on, waiting for Stripe") : "not on your page yet"}
                  </div>
                </div>
              </div>
              {page.goal_title && page.goal_amount_cents ? (
                <p className="mt-3 text-[13px] text-ink-2 dark:text-zinc-300">
                  Goal: {page.goal_title} · {money(page.goal_amount_cents, currency)}
                </p>
              ) : null}
              <BtnLink to={`${pagePath}#support`} className="mt-4 w-full">
                Edit on your page
              </BtnLink>
              <p className="mt-3 text-[12px] leading-relaxed text-ink-3 dark:text-zinc-400">
                You change the card right where visitors see it: what people buy you, the price, a goal, the thank-you note. thin.ly
                keeps {fee.percent}% of each payment; Stripe's own processing fee is charged to your Stripe account. Refunds and payouts
                are managed in your Stripe dashboard.
              </p>
            </Surface>
          </div>
        </div>
      </div>
    </MainLayout>
  );
}

function Step({ n, done, title, body, children }: { n: number; done: boolean; title: string; body: string; children?: React.ReactNode }) {
  return (
    <li className="rounded-2xl bg-white/[0.06] p-4">
      <div className="mb-2 flex items-center gap-2">
        <span className={cx("flex h-6 w-6 items-center justify-center rounded-full font-mono text-[11px]", done ? "bg-mint text-ink" : "bg-white/15 text-white")}>
          {done ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : n}
        </span>
        <span className="font-display text-[16px] font-bold">{title}</span>
      </div>
      <p className="text-[13px] leading-relaxed text-white/70">{body}</p>
      {children && !done && <div className="mt-3">{children}</div>}
    </li>
  );
}

function SupporterRow({
  supporter,
  unit,
  emoji,
  owner,
  onPatch,
  onBlock,
}: {
  supporter: Supporter;
  unit: string;
  emoji: string;
  owner: Owner;
  onPatch: (id: number, changes: { reply?: string; hidden?: boolean }) => Promise<void>;
  onBlock: (supporter: Supporter) => Promise<void>;
}) {
  const [replying, setReplying] = useState(false);
  const [draft, setDraft] = useState(supporter.reply ?? "");
  const [saving, setSaving] = useState(false);
  const name = supporter.name || "Someone";
  const editing = Boolean(supporter.reply);
  const changed = draft.trim() !== (supporter.reply ?? "").trim();

  const send = async () => {
    setSaving(true);
    await onPatch(supporter.id, { reply: draft.trim() });
    setSaving(false);
    setReplying(false);
  };

  const cancel = () => {
    setDraft(supporter.reply ?? "");
    setReplying(false);
  };

  const composer = (
    <div className="mt-3 flex gap-3">
      <LetterAvatar name={owner.name ?? owner.label} src={owner.avatarUrl} size={24} />
      <div className="min-w-0 flex-1">
        <textarea
          autoFocus
          rows={Math.min(6, Math.max(1, draft.split("\n").length))}
          maxLength={500}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Add a reply…"
          aria-label={`Reply to ${name}`}
          className="w-full resize-none border-0 border-b border-zinc-300 bg-transparent px-0 pb-1 text-[14px] leading-5 text-ink outline-none placeholder:text-ink-4 focus:border-ink focus:ring-0 dark:border-zinc-600 dark:text-zinc-100 dark:focus:border-zinc-200"
        />
        <div className="mt-2 flex justify-end gap-2">
          <button
            type="button"
            onClick={cancel}
            className="rounded-full px-4 py-2 text-[14px] font-medium text-ink transition hover:bg-black/5 dark:text-zinc-100 dark:hover:bg-white/10"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={send}
            disabled={saving || !changed || (!editing && !draft.trim())}
            className="rounded-full bg-violetBrand px-4 py-2 text-[14px] font-medium text-white transition hover:bg-violetBrand/90 disabled:bg-zinc-200 disabled:text-zinc-400 dark:disabled:bg-zinc-800 dark:disabled:text-zinc-500"
          >
            {saving ? "Saving…" : editing && !draft.trim() ? "Remove reply" : editing ? "Save" : "Reply"}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <CommentThread
      tone="auto"
      defaultOpen
      avatar={
        <span className={cx(supporter.hidden && "opacity-50")}>
          <LetterAvatar name={name} anonymous={!supporter.name} size={40} />
        </span>
      }
      replies={
        supporter.reply && !replying ? (
          <OwnerReply
            tone="auto"
            owner={owner}
            text={supporter.reply}
            at={supporter.replied_at}
            actions={
              <button
                type="button"
                onClick={() => setReplying(true)}
                className="mt-1 rounded-full px-2 py-1 -ml-2 text-[12px] font-semibold text-ink-2 transition hover:bg-black/5 dark:text-zinc-300 dark:hover:bg-white/10"
              >
                Edit
              </button>
            }
          />
        ) : null
      }
      toggle={(open, onToggle) => <RepliesToggle tone="auto" owner={owner} open={open} onToggle={onToggle} />}
    >
      <div className={cx(supporter.hidden && "opacity-60")}>
        <div className="flex items-start gap-2">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-[13px] font-semibold">{name}</span>
            {supporter.paid_at && (
              <time dateTime={supporter.paid_at} title={fullDate(supporter.paid_at)} className="text-[12px] text-ink-3 dark:text-zinc-400">
                {timeAgo(supporter.paid_at)}
              </time>
            )}
            <SupportChip tone="auto" emoji={emoji} quantity={supporter.quantity} unit={unit} amount={money(supporter.amount_cents, supporter.currency)} />
          </div>
          <Menu>
            <MenuButton
              aria-label={`More actions for ${name}`}
              className="-mr-2 -mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink-2 transition hover:bg-black/5 focus:outline-none data-[focus]:outline data-[focus]:outline-2 data-[focus]:outline-violetBrand dark:text-zinc-300 dark:hover:bg-white/10"
            >
              <EllipsisVertical className="h-4 w-4" aria-hidden="true" />
            </MenuButton>
            <MenuItems
              anchor="bottom end"
              className="tly-ui z-50 mt-1 w-56 rounded-xl bg-white py-2 font-sans text-ink shadow-[0_8px_30px_rgba(0,0,0,0.14)] ring-1 ring-black/5 focus:outline-none dark:bg-zinc-900 dark:text-zinc-100 dark:ring-white/10"
            >
              <MenuItem>
                <button
                  type="button"
                  onClick={() => onPatch(supporter.id, { hidden: !supporter.hidden })}
                  className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-[14px] data-[focus]:bg-zinc-100 dark:data-[focus]:bg-zinc-800"
                >
                  {supporter.hidden ? <Eye className="h-4 w-4" aria-hidden="true" /> : <EyeOff className="h-4 w-4" aria-hidden="true" />}
                  {supporter.hidden ? "Show on my page" : "Hide from my page"}
                </button>
              </MenuItem>
              {supporter.has_account && (
                <MenuItem>
                  <button
                    type="button"
                    onClick={() => void onBlock(supporter)}
                    className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-[14px] text-coral-d data-[focus]:bg-zinc-100 dark:text-coral-2 dark:data-[focus]:bg-zinc-800"
                  >
                    <Ban className="h-4 w-4" aria-hidden="true" />
                    {supporter.block_id ? `Unblock ${name}` : `Block ${name}`}
                  </button>
                </MenuItem>
              )}
            </MenuItems>
          </Menu>
        </div>

        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11.5px] text-ink-3 dark:text-zinc-400">
          <Pill tone="brand">via {supporter.source.label}</Pill>
          {supporter.private && <Pill>Private — shown as “Someone”</Pill>}
          {supporter.hidden && <Pill tone="warn">Hidden from your page</Pill>}
          {supporter.block_id && <Pill tone="bad">Blocked</Pill>}
          {supporter.status === "refunded" && <Pill tone="bad">Refunded</Pill>}
          {supporter.email && <span className="font-mono">{supporter.email}</span>}
        </div>

        {supporter.message ? (
          <ClampedText tone="auto" text={supporter.message} className="mt-2" />
        ) : (
          <p className="mt-2 text-[13px] italic text-ink-3 dark:text-zinc-500">No message</p>
        )}

        {replying ? (
          composer
        ) : (
          !supporter.reply && (
            <button
              type="button"
              onClick={() => setReplying(true)}
              className="mt-1.5 -ml-3 rounded-full px-3 py-1.5 text-[12px] font-semibold text-ink transition hover:bg-black/5 dark:text-zinc-100 dark:hover:bg-white/10"
            >
              Reply
            </button>
          )
        )}
      </div>
    </CommentThread>
  );
}
