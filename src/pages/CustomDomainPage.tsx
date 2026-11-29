// Your domain: put your own name on every short link — go.yourbrand.com/spring
// instead of thin.ly/spring.
//
// It guides instead of asking:
// - it suggests the name from what thin.ly already knows (the website on your
//   page);
// - it shows one DNS record to copy;
// - it names your DNS provider and its one gotcha;
// - it checks by itself until the domain is live, and says in plain words what
//   is still missing.
// Links already shared on thin.ly keep working, always.

import { useNotification } from "@/Notifications";
import { ApiError } from "@/apis/copilot";
import {
  addDomain,
  applyDomainToAllLinks,
  checkDomain,
  type CustomDomain,
  type DnsRecord,
  type DomainProblem,
  type DomainsOverview,
  fetchDomains,
  removeDomain,
  updateDomain,
} from "@/apis/customDomains";
import { SHORT_URL } from "@/apis/config";
import { cx, inputClass } from "@/components/copilot/classes";
import { Btn, BtnLink, CopyButton, Modal, Pill, type PillTone, Skeleton } from "@/components/copilot/ui";
import MainLayout from "@/components/layouts/MainLayout";
import { LINKS_ROUTE, PLANS_ROUTE } from "@/routes";
import { normalizeWebAddress } from "@/utils/webAddress";
import { ArrowRight, Check, ExternalLink, Globe, Loader2, RefreshCw } from "lucide-react";
import { type FormEvent, type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { useCookies } from "react-cookie";

const STATUS: Record<CustomDomain["status"], { label: string; tone: PillTone }> = {
  pending: { label: "Waiting for DNS", tone: "warn" },
  securing: { label: "Securing", tone: "info" },
  live: { label: "Live", tone: "good" },
  broken: { label: "Not reachable", tone: "bad" },
};

const POLL_EVERY = 15_000;
const POLL_TIMES = 40; // ~10 minutes while the page is open; the server keeps checking after that

const shortHost = SHORT_URL.replace(/^https?:\/\//, "");

function ago(iso: string | null): string {
  if (!iso) return "not yet";
  const seconds = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 1000));
  if (seconds < 45) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  return hours < 24 ? `${hours} h ago` : new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

/** What's still missing, in words a person can act on. */
function problemText(domain: CustomDomain, target: string): string | null {
  const problem: DomainProblem = domain.check.problem;
  const expected = domain.records.find((r) => r.type === "CNAME")?.value ?? target;
  switch (problem) {
    case "not_found":
      return "thin.ly can't see the record yet. New records usually show up within minutes — sometimes an hour, rarely up to 48.";
    case "wrong_target":
      return `${domain.hostname} points to ${domain.check.cname} instead of ${expected}. Change the record's value to the one above.`;
    case "needs_txt":
      return "It points to thin.ly — now prove it's yours: add the TXT record above.";
    case "wrong_address":
      return `${domain.hostname} points to ${(domain.check.addresses ?? []).join(", ")} — it needs to point to thin.ly with the record above.`;
    case "proxied":
      return "Cloudflare is proxying this name, which hides the record from thin.ly. In Cloudflare, switch the record to “DNS only” (grey cloud).";
    case "taken":
      return "This domain is connected to another thin.ly account. If it's yours, write to support@thin.ly and we'll sort it out.";
    case "securing":
      return domain.check.certificate === "issued"
        ? `The security certificate for ${domain.hostname} is ready — switching on HTTPS. Usually a few minutes.`
        : `DNS is right. thin.ly is getting the security certificate for ${domain.hostname} — usually a few minutes.`;
    case "certificate_blocked": {
      const caa = domain.check.caa;
      const who = caa && caa.issuers.length > 0 ? `only ${caa.issuers.join(" and ")}` : "nobody";
      return `${caa?.name ?? domain.hostname} has a CAA record that lets ${who} issue security certificates. Add the record above so thin.ly's certificate provider (Amazon) can too — your existing records stay as they are.`;
    }
    case "certificate_failed":
      return `DNS is right, but getting the security certificate for ${domain.hostname} didn't work this time. thin.ly asks again by itself — if it isn't live within a day, write to support@thin.ly and we'll sort it out.`;
    case "connected_elsewhere":
      return `${domain.hostname} is still attached to another service — an earlier website or link tool, for example. Remove the domain there, then press Check now. Your DNS record is already right.`;
    default:
      return null;
  }
}

export default function CustomDomainPage() {
  const [cookies] = useCookies(["token"]);
  const token = cookies.token as string;
  const { addNotification } = useNotification();
  const [overview, setOverview] = useState<DomainsOverview | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      setOverview(await fetchDomains(token));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const replace = useCallback((domain: CustomDomain) => {
    setOverview((current) =>
      current ? { ...current, domains: current.domains.map((d) => (d.id === domain.id ? domain : d)) } : current,
    );
  }, []);

  const toast = useCallback(
    (message: string, type: "success" | "info" | "error" | "warning" = "info") => addNotification(message, type),
    [addNotification],
  );

  const canAddMore = overview ? overview.plan.limit === 0 || overview.plan.used < overview.plan.limit : false;

  return (
    <MainLayout>
      <div className="tly-ui min-h-full bg-canvas font-sans text-ink dark:bg-zinc-950 dark:text-zinc-100">
        <div className="mx-auto w-full max-w-[960px] px-4 pb-16 pt-2 sm:px-7">
          <header className="mb-6">
            <h1 className="font-display text-[32px] font-bold leading-[1.05] tracking-[-0.03em] sm:text-[38px]">Your domain</h1>
            <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-ink-2 dark:text-zinc-300">
              Put your own name on every short link. People trust a link that carries your name — and every one you
              share keeps working, on your domain and on {shortHost}.
            </p>
          </header>

          {overview === null ? (
            failed ? (
              <div className="rounded-bento bg-canvas-2 p-6 shadow-bento-sm dark:bg-zinc-900">
                <p>Couldn't load your domain settings.</p>
                <Btn size="sm" variant="soft" className="mt-3" onClick={() => void load()}>
                  Try again
                </Btn>
              </div>
            ) : (
              <Skeleton className="h-[320px] w-full rounded-bento" />
            )
          ) : !overview.enabled ? (
            <div className="rounded-bento bg-sky-2 p-6 shadow-bento-sm dark:bg-sky-d/20">
              <p className="font-display text-[18px] font-bold">Own domains are being switched on</p>
              <p className="mt-1 text-[14px] text-ink-2 dark:text-zinc-300">They'll be here very soon — we'll email you.</p>
            </div>
          ) : (
            <div className="space-y-6">
              {overview.domains.map((domain) => (
                <DomainCard
                  key={domain.id}
                  token={token}
                  domain={domain}
                  overview={overview}
                  onChange={replace}
                  onReload={load}
                  toast={toast}
                />
              ))}
              {(overview.domains.length === 0 || canAddMore) && (
                <AddDomain token={token} overview={overview} compact={overview.domains.length > 0} onAdded={load} />
              )}
            </div>
          )}
        </div>
      </div>
    </MainLayout>
  );
}

// ── Adding a domain ──────────────────────────────────────────────────────────

function AddDomain({
  token,
  overview,
  compact,
  onAdded,
}: {
  token: string;
  overview: DomainsOverview;
  compact: boolean;
  onAdded: () => Promise<void>;
}) {
  const [hostname, setHostname] = useState(compact ? "" : (overview.suggestion ?? ""));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ message: string; upgrade: boolean } | null>(null);
  const preview = hostname.trim().replace(/^https?:\/\//i, "").split("/")[0].toLowerCase() || overview.suggestion || "go.yourbrand.com";
  const needsUpgrade = overview.plan.limit === 0;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!hostname.trim()) {
      setError({ message: "Type the name you'd like, for example go.yourbrand.com.", upgrade: false });
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await addDomain(token, hostname);
      await onAdded();
    } catch (e) {
      const err = e as ApiError;
      setError({ message: err.message, upgrade: Boolean(err.upgrade) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      aria-labelledby="add-domain-heading"
      className={cx("rounded-bento shadow-bento-sm", compact ? "bg-canvas-2 p-5 dark:bg-zinc-900" : "bg-ink p-6 text-canvas-2 dark:bg-zinc-900 sm:p-8")}
    >
      <h2 id="add-domain-heading" className={cx("font-display font-bold tracking-[-0.02em]", compact ? "text-[18px]" : "text-[24px]")}>
        {compact ? "Add another domain" : "Put your name on every link"}
      </h2>

      {!compact && (
        <div className="mt-5 grid gap-3 sm:grid-cols-2" aria-label="Your next link, before and after">
          <div className="rounded-2xl bg-white/[0.06] p-4">
            <div className="text-[12px] uppercase tracking-[0.08em] text-white/45">Today</div>
            <div className="mt-1 truncate font-mono text-[16px] text-white/60">
              {shortHost}/{overview.example_code}
            </div>
          </div>
          <div className="rounded-2xl bg-white/[0.12] p-4 ring-1 ring-lilac/40">
            <div className="text-[12px] uppercase tracking-[0.08em] text-lilac">With your domain</div>
            <div className="mt-1 truncate font-mono text-[16px] font-semibold text-white" title={`${preview}/${overview.example_code}`}>
              {preview}/{overview.example_code}
            </div>
          </div>
        </div>
      )}

      <form onSubmit={submit} className="mt-5 flex flex-col gap-2 sm:flex-row">
        <label htmlFor="domain-name" className="sr-only">
          Your domain
        </label>
        <input
          id="domain-name"
          type="text"
          inputMode="url"
          autoComplete="off"
          spellCheck={false}
          value={hostname}
          onChange={(e) => {
            setHostname(e.target.value);
            if (error) setError(null);
          }}
          onFocus={(e) => e.currentTarget.select()}
          placeholder={overview.suggestion ?? "go.yourbrand.com"}
          className={cx(
            "min-w-0 flex-1 rounded-full px-5 py-3 font-mono text-[14px] outline-none transition",
            compact
              ? inputClass
              : "border border-white/15 bg-white/[0.08] text-white placeholder:text-white/45 focus:border-lilac focus:bg-white/[0.12]",
          )}
        />
        <button
          type="submit"
          disabled={busy}
          className="inline-flex items-center justify-center gap-1.5 rounded-full bg-gradient-to-br from-violetBrand to-violetBrand-2 px-6 py-3 text-[14.5px] font-semibold text-white transition hover:shadow-[0_8px_24px_rgba(124,58,237,0.45)] disabled:opacity-60"
        >
          {busy ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
          {busy ? "Adding…" : "Add domain"}
        </button>
      </form>

      <p className={cx("mt-2.5 text-[13px]", compact ? "text-ink-3 dark:text-zinc-400" : "text-white/60")}>
        Use a subdomain such as <span className="font-mono">go.</span>, <span className="font-mono">link.</span> or{" "}
        <span className="font-mono">get.</span> — your website stays exactly as it is.
        {needsUpgrade && <> Own domains come with the {cap(overview.plan.first_tier)} plan.</>}
      </p>

      {error && (
        <div
          role="alert"
          className={cx(
            "mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3 text-[13.5px]",
            error.upgrade ? "bg-lilac-2 text-ink" : "bg-coral-2 text-coral-d",
          )}
        >
          <span>{error.message}</span>
          {error.upgrade && (
            <BtnLink to={PLANS_ROUTE} size="sm" variant="brand">
              See plans <ArrowRight className="size-3.5" aria-hidden="true" />
            </BtnLink>
          )}
        </div>
      )}

      {!compact && (
        <ol className="mt-6 grid gap-3 text-[13px] text-white/70 sm:grid-cols-3">
          {[
            ["1", "Add the name", "the one people will see"],
            ["2", "Add one DNS record", "copy it from here to your DNS provider"],
            ["3", "thin.ly does the rest", "secures it with HTTPS and tells you when it's live"],
          ].map(([n, title, text]) => (
            <li key={n} className="flex gap-3">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-white/10 text-[12px] font-bold text-white">{n}</span>
              <span>
                <span className="block font-semibold text-white">{title}</span>
                {text}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// ── One domain: where it stands and what to do next ──────────────────────────

function DomainCard({
  token,
  domain,
  overview,
  onChange,
  onReload,
  toast,
}: {
  token: string;
  domain: CustomDomain;
  overview: DomainsOverview;
  onChange: (domain: CustomDomain) => void;
  onReload: () => Promise<void>;
  toast: (message: string, type?: "success" | "info" | "error" | "warning") => void;
}) {
  const [checking, setChecking] = useState(false);
  const [polls, setPolls] = useState(0);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [working, setWorking] = useState(false);
  const status = STATUS[domain.status];
  const live = domain.status === "live";
  const dnsDone = Boolean(domain.pointed_at && domain.owned_at) && domain.check.problem !== "taken";
  const secureDone = Boolean(domain.secured_at) && domain.status !== "broken";
  const problem = problemText(domain, overview.target);
  const caaRecord = blockingCaaRecord(domain);
  const busyRef = useRef(false);

  const check = useCallback(
    async (manual = false) => {
      if (busyRef.current) return;
      busyRef.current = true;
      setChecking(true);
      try {
        const next = await checkDomain(token, domain.id);
        onChange(next);
        if (manual && next.status !== "live") toast("Checked — not there yet. thin.ly keeps looking for you.", "info");
        if (next.status === "live" && domain.status !== "live") toast(`${next.hostname} is live — your links carry your name now.`, "success");
      } catch (e) {
        if (manual) toast((e as Error).message, "error");
      } finally {
        busyRef.current = false;
        setChecking(false);
      }
    },
    [token, domain.id, domain.status, onChange, toast],
  );

  // While it isn't live and the page is open: look now, then every 15 seconds for ~10 minutes.
  useEffect(() => {
    if (live || polls >= POLL_TIMES) return;
    const timer = window.setTimeout(
      () => {
        if (document.visibilityState === "visible") void check();
        setPolls((n) => n + 1);
      },
      polls === 0 ? 300 : POLL_EVERY,
    );
    return () => window.clearTimeout(timer);
  }, [live, polls, check]);

  const linksElsewhere = Math.max(0, overview.links_total - domain.links_count);

  const applyAll = async () => {
    setWorking(true);
    try {
      const { moved } = await applyDomainToAllLinks(token, domain.id);
      toast(moved === 0 ? "All your links already use it." : `Done — ${moved} ${moved === 1 ? "link now reads" : "links now read"} ${domain.hostname}/…`, "success");
      await onReload();
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setWorking(false);
    }
  };

  const remove = async () => {
    setWorking(true);
    try {
      await removeDomain(token, domain.id);
      toast(`Removed ${domain.hostname}. Your links are back on ${shortHost} — they keep working.`, "success");
      setConfirmRemove(false);
      await onReload();
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setWorking(false);
    }
  };

  return (
    <section aria-label={domain.hostname} className="rounded-bento bg-canvas-2 shadow-bento-sm dark:bg-zinc-900">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-dashline px-5 py-4 dark:border-zinc-800 sm:px-6">
        <div className="flex min-w-0 items-center gap-2.5">
          <Globe className="size-5 shrink-0 text-violetBrand" aria-hidden="true" />
          <h2 className="min-w-0 break-all font-display text-[20px] font-bold tracking-[-0.02em] sm:truncate sm:break-normal">{domain.hostname}</h2>
          <Pill tone={status.tone} dot>
            {status.label}
          </Pill>
          {domain.default && overview.domains.length > 1 && <Pill tone="brand">New links use it</Pill>}
        </div>
        <div className="flex items-center gap-2 text-[12.5px] text-ink-3 dark:text-zinc-400">
          <span aria-live="polite">Checked {ago(domain.last_checked_at)}</span>
          <Btn size="sm" variant="soft" onClick={() => void check(true)} disabled={checking} aria-label={`Check ${domain.hostname} now`}>
            <RefreshCw className={cx("size-3.5", checking && "animate-spin")} aria-hidden="true" />
            {checking ? "Checking…" : "Check now"}
          </Btn>
        </div>
      </header>

      {domain.status === "broken" && (
        <div role="alert" className="mx-5 mt-4 rounded-xl bg-coral-2 px-4 py-3 text-[13.5px] text-coral-d sm:mx-6 dark:bg-coral-d/25 dark:text-coral-2">
          {domain.hostname} stopped pointing to thin.ly. Your links show their {shortHost} address until it's fixed — put the
          record below back and it works again by itself.
        </div>
      )}

      <ol className="px-5 py-2 sm:px-6">
        <Step done title="Added" when={domain.created_at} />
        <Step
          done={dnsDone && domain.status !== "broken"}
          current={!dnsDone || domain.status === "broken"}
          title="Your DNS record"
          when={dnsDone ? domain.pointed_at : null}
        >
          {(!dnsDone || domain.status === "broken") && (
            <>
              <p className="text-[13.5px] text-ink-2 dark:text-zinc-300">
                {domain.check.provider ? (
                  <>
                    Your DNS is at <strong>{domain.check.provider.name}</strong>
                    {domain.check.provider.url && (
                      <>
                        {" "}
                        —{" "}
                        <a href={domain.check.provider.url} target="_blank" rel="noreferrer" className="font-medium text-violetBrand underline-offset-2 hover:underline dark:text-lilac">
                          open its DNS settings <ExternalLink className="inline size-3" aria-hidden="true" />
                        </a>
                      </>
                    )}
                    . Add {domain.records.length === 1 ? "this record" : "these records"}:
                  </>
                ) : (
                  <>Where you manage DNS for this domain, add {domain.records.length === 1 ? "this record" : "these records"}:</>
                )}
              </p>
              <Records records={domain.records} hostname={domain.hostname} />
              {domain.check.provider?.tip && <p className="mt-2 text-[12.5px] text-ink-3 dark:text-zinc-400">{domain.check.provider.tip}</p>}
            </>
          )}
        </Step>
        <Step
          done={secureDone}
          current={dnsDone && !secureDone && domain.status !== "broken"}
          title="Secure connection (HTTPS)"
          when={secureDone ? domain.secured_at : null}
        >
          {caaRecord && (
            <>
              <p className="text-[13.5px] text-ink-2 dark:text-zinc-300">
                Add this record to <strong>{caaRecord.zone}</strong>, next to the ones already there:
              </p>
              <Records records={[caaRecord.record]} hostname={caaRecord.zone} />
            </>
          )}
        </Step>
        <Step done={live} current={false} title="Live" when={live ? domain.live_since : null} last>
          {live && (
            <p className="text-[13.5px] text-ink-2 dark:text-zinc-300">
              New links read{" "}
              <span className="font-mono font-semibold text-violetBrand dark:text-lilac">
                {domain.hostname}/{overview.example_code}
              </span>
              . Links already shared as {shortHost}/… keep working.
            </p>
          )}
        </Step>
      </ol>

      {problem && !live && (
        <p
          role="status"
          className={cx(
            "mx-5 mb-4 rounded-xl px-4 py-3 text-[13.5px] sm:mx-6",
            domain.check.problem === "securing" ? "bg-sky-2 text-ink dark:bg-sky-d/20 dark:text-zinc-200" : "bg-sun-2 text-ink dark:bg-sun-d/20 dark:text-zinc-200",
          )}
        >
          {problem}
          {polls >= POLL_TIMES && " thin.ly keeps checking in the background and emails you when it's live."}
        </p>
      )}

      {live && (
        <div className="grid gap-4 border-t border-dashline px-5 py-5 dark:border-zinc-800 sm:px-6 md:grid-cols-2">
          <div className="rounded-2xl bg-canvas p-4 dark:bg-zinc-950">
            <h3 className="font-display text-[15.5px] font-bold">Your links</h3>
            <p className="mt-1 text-[13px] text-ink-3 dark:text-zinc-400">
              {domain.links_count} {domain.links_count === 1 ? "link reads" : "links read"} {domain.hostname}/…
              {linksElsewhere > 0 ? `; ${linksElsewhere} still show ${shortHost}.` : " — all of them."}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {linksElsewhere > 0 && (
                <Btn size="sm" variant="brand" loading={working} onClick={() => void applyAll()}>
                  Show all {linksElsewhere} with {domain.hostname}
                </Btn>
              )}
              <BtnLink to={LINKS_ROUTE} size="sm" variant="soft">
                Open Links
              </BtnLink>
            </div>
          </div>
          <DomainSettings token={token} domain={domain} overview={overview} onChange={onChange} toast={toast} />
        </div>
      )}

      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-dashline px-5 py-3 dark:border-zinc-800 sm:px-6">
        <span className="text-[12px] text-ink-4 dark:text-zinc-500">
          {live ? "thin.ly re-checks it a few times a day and tells you if anything changes." : "thin.ly checks by itself and emails you when it's live."}
        </span>
        <Btn size="sm" variant="ghost" className="text-coral-d dark:text-coral" onClick={() => setConfirmRemove(true)}>
          Remove domain
        </Btn>
      </footer>

      <Modal
        open={confirmRemove}
        onClose={() => setConfirmRemove(false)}
        title={`Remove ${domain.hostname}?`}
        footer={
          <>
            <Btn variant="ghost" onClick={() => setConfirmRemove(false)}>
              Keep it
            </Btn>
            <Btn variant="danger" loading={working} onClick={() => void remove()}>
              Remove
            </Btn>
          </>
        }
      >
        <p className="text-[14px] leading-relaxed text-ink-2 dark:text-zinc-300">
          {live || domain.status === "broken"
            ? `Links people already have as ${domain.hostname}/… will stop opening. `
            : ""}
          Every link stays on your account and keeps working at {shortHost}/…. You can add the domain again any time.
        </p>
      </Modal>
    </section>
  );
}

function Step({
  done,
  current = false,
  title,
  when,
  last = false,
  children,
}: {
  done: boolean;
  current?: boolean;
  title: string;
  when?: string | null;
  last?: boolean;
  children?: ReactNode;
}) {
  return (
    <li className="grid grid-cols-[1.75rem_minmax(0,1fr)] gap-x-3 sm:gap-x-4">
      <div className="relative flex justify-center" aria-hidden="true">
        {!last && <span className="absolute bottom-0 top-9 w-px bg-ink/15 dark:bg-white/15" />}
        <span
          className={cx(
            "relative mt-4 flex size-6 items-center justify-center rounded-full text-[11px] font-bold",
            done && "bg-mint-d text-white",
            !done && current && "bg-violetBrand text-white ring-4 ring-violetBrand/15",
            !done && !current && "border-2 border-ink/20 bg-canvas-2 dark:border-white/25 dark:bg-zinc-900",
          )}
        >
          {done ? <Check className="size-3.5" strokeWidth={3} /> : current ? <Loader2 className="size-3.5 animate-spin" /> : null}
        </span>
      </div>
      <div className={cx("min-w-0 py-3.5", !last && "border-b border-dashline dark:border-zinc-800")}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <span className={cx("text-[15px] font-semibold", !done && !current && "text-ink-3 dark:text-zinc-500")}>{title}</span>
          {done && when && <span className="text-[12px] text-ink-4 dark:text-zinc-500">{ago(when)}</span>}
        </div>
        {children && <div className="mt-2">{children}</div>}
      </div>
    </li>
  );
}

/**
 * When a CAA record keeps the certificate's issuer out: the record that lets it
 * in, and the zone (registered domain) it goes into.
 */
function blockingCaaRecord(domain: CustomDomain): { record: DnsRecord; zone: string } | null {
  const caa = domain.check.caa;
  if (domain.check.problem !== "certificate_blocked" || !caa) return null;
  const zone = caa.record_name === "@" ? caa.name : caa.name.slice(caa.record_name.length + 1);
  return { record: { type: "CAA", name: caa.record_name, value: `0 issue "${caa.allow}"` }, zone };
}

/** The record's whole name, for providers that want it spelled out. */
function fullName(record: CustomDomain["records"][number], hostname: string): string {
  if (record.name === "@" || record.type === "CNAME") return hostname;
  return `${record.name}.${hostname}`;
}

function Records({ records, hostname }: { records: CustomDomain["records"]; hostname: string }) {
  return (
    <div className="mt-3 overflow-hidden rounded-xl ring-1 ring-ink/10 dark:ring-white/10">
      <div className="hidden grid-cols-[72px_minmax(0,0.7fr)_minmax(0,1.6fr)_auto] gap-3 bg-ink/[0.04] px-4 py-2 text-[11.5px] font-medium uppercase tracking-[0.06em] text-ink-3 sm:grid dark:bg-white/5 dark:text-zinc-400">
        <span>Type</span>
        <span>Name</span>
        <span>Value</span>
        <span className="sr-only">Copy</span>
      </div>
      {records.map((record) => (
        <div
          key={`${record.type}-${record.value}`}
          className="grid grid-cols-1 gap-1.5 border-t border-dashline px-4 py-3 first:border-t-0 sm:grid-cols-[72px_minmax(0,0.7fr)_minmax(0,1.6fr)_auto] sm:items-center sm:gap-3 dark:border-zinc-800"
        >
          <span className="font-mono text-[13px] font-semibold">{record.type}</span>
          <span className="flex min-w-0 items-center gap-1.5">
            <span className="truncate font-mono text-[13px]" title={fullName(record, hostname)}>
              {record.name}
            </span>
            <CopyButton text={record.name} label={`Copy name ${record.name}`} iconOnly size="sm" variant="ghost" />
          </span>
          <span className="flex min-w-0 items-center gap-1.5">
            <span className="break-all font-mono text-[13px] text-violetBrand dark:text-lilac">{record.value}</span>
            <CopyButton text={record.value} label="Copy value" iconOnly size="sm" variant="ghost" />
          </span>
          <span className="hidden sm:block" />
        </div>
      ))}
      <p className="border-t border-dashline px-4 py-2 text-[12px] text-ink-4 dark:border-zinc-800 dark:text-zinc-500">
        Some providers want the whole name instead — {records.map((r) => fullName(r, hostname)).filter((v, i, all) => all.indexOf(v) === i).join(", ")}.
        Leave TTL as it is.
      </p>
    </div>
  );
}

function DomainSettings({
  token,
  domain,
  overview,
  onChange,
  toast,
}: {
  token: string;
  domain: CustomDomain;
  overview: DomainsOverview;
  onChange: (domain: CustomDomain) => void;
  toast: (message: string, type?: "success" | "info" | "error" | "warning") => void;
}) {
  const [rootUrl, setRootUrl] = useState(domain.root_url ?? "");
  const [notFoundUrl, setNotFoundUrl] = useState(domain.not_found_url ?? "");
  const [saving, setSaving] = useState(false);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const root = rootUrl.trim() ? normalizeWebAddress(rootUrl) : "";
    const missing = notFoundUrl.trim() ? normalizeWebAddress(notFoundUrl) : "";
    if (root === null || missing === null) {
      toast("Use full web addresses, like yourbrand.com/shop.", "error");
      return;
    }
    setSaving(true);
    try {
      const next = await updateDomain(token, domain.id, { root_url: root || null, not_found_url: missing || null });
      onChange(next);
      setRootUrl(next.root_url ?? "");
      setNotFoundUrl(next.not_found_url ?? "");
      toast("Saved", "success");
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setSaving(false);
    }
  };

  const makeDefault = async () => {
    try {
      onChange(await updateDomain(token, domain.id, { default: true }));
      toast(`New links now use ${domain.hostname}.`, "success");
    } catch (e) {
      toast((e as Error).message, "error");
    }
  };

  return (
    <form onSubmit={save} className="rounded-2xl bg-canvas p-4 dark:bg-zinc-950">
      <h3 className="font-display text-[15.5px] font-bold">Where people land</h3>
      <label className="mt-3 block">
        <span className="mb-1 block text-[12.5px] font-medium text-ink-2 dark:text-zinc-300">Someone opens {domain.hostname} itself</span>
        <input
          className={cx(inputClass, "font-mono text-[13px]")}
          value={rootUrl}
          onChange={(e) => setRootUrl(e.target.value)}
          placeholder="Your thin.ly page"
        />
      </label>
      <label className="mt-3 block">
        <span className="mb-1 block text-[12.5px] font-medium text-ink-2 dark:text-zinc-300">Someone mistypes a link</span>
        <input
          className={cx(inputClass, "font-mono text-[13px]")}
          value={notFoundUrl}
          onChange={(e) => setNotFoundUrl(e.target.value)}
          placeholder="A friendly “link not found” page"
        />
      </label>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Btn type="submit" size="sm" loading={saving}>
          Save
        </Btn>
        {!domain.default && overview.domains.length > 1 && (
          <Btn size="sm" variant="soft" onClick={() => void makeDefault()}>
            Use for new links
          </Btn>
        )}
      </div>
    </form>
  );
}
