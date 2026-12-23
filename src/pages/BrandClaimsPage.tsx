import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  type BrandClaim,
  type ClaimAccount,
  cancelBrandClaim,
  createBrandClaim,
  fetchBrandClaims,
  verifyBrandClaim,
} from "@/apis/brandClaims";
import { requestSignInCode } from "@/apis/fans";
import { inputClass } from "@/components/copilot/classes";
import { Btn, CopyButton, ErrorNote, Pill, type PillTone } from "@/components/copilot/ui";
import { useFanSession } from "@/components/fans/useFanSession";
import MainLayout from "@/components/layouts/MainLayout";
import { brandClaimsPath, profilePath } from "@/routes";
import { claimedHandle, handleProblem } from "@/utils/handles";

const STATUS: Record<BrandClaim["status"], { label: string; tone: PillTone }> = {
  pending_dns: { label: "Waiting for DNS", tone: "warn" },
  pending_review: { label: "Pending review", tone: "info" },
  approved: { label: "Approved", tone: "good" },
  rejected: { label: "Rejected", tone: "bad" },
  revoked: { label: "Revoked", tone: "bad" },
  expired: { label: "Expired", tone: "neutral" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};

export default function BrandClaimsPage() {
  const { token } = useFanSession();
  const [account, setAccount] = useState<ClaimAccount | null>(null);
  const { search } = useLocation();
  const [handle, setHandle] = useState(() => claimedHandle(search) ?? "");
  const [claims, setClaims] = useState<BrandClaim[] | null>(null);
  const [reload, setReload] = useState(0);
  const [busy, setBusy] = useState<number | "create" | "email" | null>(null);
  const pending = claims?.some(({ status }) => status === "pending_dns" || status === "pending_review");
  const active = pending || claims?.some(({ status }) => status === "approved");
  const [error, setError] = useState<{ message: string; id?: number } | null>(null);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!token) return;
    let current = true;
    setClaims(null);
    setAccount(null);
    setError(null);
    setNotice("");
    fetchBrandClaims(token)
      .then((data) => {
        if (!current) return;
        setAccount(data.account);
        setClaims(data.claims);
      })
      .catch((err: Error) => current && setError({ message: err.message }));
    return () => { current = false; };
  }, [token, reload]);

  const sendVerification = async () => {
    if (!account || busy !== null) return;
    setBusy("email");
    setError(null);
    setNotice("");
    try {
      await requestSignInCode({ email: account.email, returnTo: brandClaimsPath(handle) });
      setNotice("Open the sign-in link in your work inbox, then return here and refresh.");
    } catch (err) {
      setError({ message: (err as Error).message });
    } finally {
      setBusy(null);
    }
  };

  const create = async (requested: string) => {
    if (!token || !claims || busy !== null) return;
    const canonical = requested.trim().toLowerCase().replace(/^@/, "");
    setNotice("");
    if (handleProblem(canonical)) {
      setError({ message: "Use 2 to 30 letters, numbers, dots, dashes or underscores." });
      return;
    }
    setBusy("create");
    setError(null);
    try {
      const next = await createBrandClaim(token, canonical);
      setClaims([next, ...claims.filter((row) => row.id !== next.id)]);
      setHandle("");
      setNotice(`Claim started for @${next.handle}. ${STATUS[next.status].label}.`);
    } catch (err) {
      setError({ message: (err as Error).message });
    } finally {
      setBusy(null);
    }
  };

  const update = async (claim: BrandClaim, action: "verify" | "cancel") => {
    if (!token || !claims || busy !== null) return;
    if (action === "cancel" && !window.confirm(`Cancel your claim for @${claim.handle}?`)) return;
    setBusy(claim.id);
    setError(null);
    setNotice(action === "cancel" ? "Cancelling claim..." : "Checking DNS...");
    try {
      let next: BrandClaim;
      if (action === "cancel") {
        await cancelBrandClaim(token, claim.id);
        next = { ...claim, status: "cancelled", dns_name: undefined, dns_value: undefined };
      } else {
        next = await verifyBrandClaim(token, claim.id);
      }
      setClaims(claims.map((row) => row.id === next.id ? next : row));
      setNotice(`@${next.handle}: ${STATUS[next.status].label}.`);
    } catch (err) {
      setNotice("");
      setError({ id: claim.id, message: (err as Error).message });
    } finally {
      setBusy(null);
    }
  };

  return (
    <MainLayout>
      <div className="tly-ui mx-auto max-w-3xl space-y-6 px-4 py-8 font-sans text-[14px] text-ink [overflow-wrap:anywhere] sm:px-6 dark:text-zinc-100">
        <header className="space-y-2">
          <h1 className="font-display text-[28px] font-bold">Brand claims</h1>
          {!active && <p>Verify your work email and company domain. A thin.ly reviewer will confirm your authority to represent the organization.</p>}
          {account && <p className="text-ink-3 dark:text-zinc-400">{account.email} · {account.email_verified ? "Email verified" : "Email not verified"}</p>}
        </header>

        {account && !account.email_verified && (
          <Btn onClick={sendVerification} loading={busy === "email"} disabled={busy !== null}>Email me a verification link</Btn>
        )}
        {!active && account?.email_verified && <form onSubmit={(event) => { event.preventDefault(); void create(handle); }} className="space-y-2">
          <label htmlFor="brand-handle" className="font-medium">Protected brand handle</label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              id="brand-handle"
              className={inputClass}
              placeholder="@yourbrand"
              value={handle}
              onChange={(event) => setHandle(event.target.value)}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              disabled={busy === "create"}
              required
            />
            <Btn type="submit" loading={busy === "create"} disabled={!claims || busy !== null}>Start claim</Btn>
          </div>
          <p className="text-[13px] text-ink-3 dark:text-zinc-400">
            Approval renames @{account.handle}. Links to the old address will stop working. No other account is transferred.
          </p>
        </form>}
        {error && error.id === undefined && <ErrorNote message={error.message} />}

        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-[20px] font-bold">Your claims</h2>
          <Btn size="sm" variant="soft" disabled={busy !== null || (!claims && !error)} onClick={() => setReload(reload + 1)}>
            {error && !claims ? "Try again" : "Refresh"}
          </Btn>
        </div>
        <p role="status" className="empty:hidden">{!claims && !error ? "Loading claims..." : notice}</p>
        {claims?.length === 0 && <p>No brand claims yet.</p>}
        <ul className="space-y-3">
          {claims?.map((claim) => {
            const dns = claim.status === "pending_dns";
            const review = claim.status === "pending_review";
            const status = STATUS[claim.status];
            return (
              <li key={claim.id} className="space-y-3 rounded-lg bg-canvas-2 p-5 shadow-bento-sm dark:bg-zinc-900">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-[16px] font-semibold">{claim.brand_name} (@{claim.handle}){claim.renewal && (dns || review) ? " renewal" : ""}</h3>
                  <Pill tone={status.tone}>{status.label}</Pill>
                </div>
                <p className="text-[13px] text-ink-3 dark:text-zinc-400">
                  {claim.domain} · Started {new Date(claim.created_at).toLocaleDateString()}
                  {(dns || review || claim.status === "approved") && claim.expires_at && ` · Expires ${new Date(claim.expires_at).toLocaleString()}`}
                </p>
                {dns && <DnsRecord claim={claim} />}
                {review && <p>DNS verified. Keep the TXT record in place. Staff will recheck it and manually review your authorization.</p>}
                {claim.status === "approved" && (
                  <>
                    <p>Changing your email ends verification. Renew in the last 30 days to keep this address. If approval expires, your profile gets a new address.</p>
                    {claim.renewable && !pending && (
                      <div><Btn loading={busy === "create"} disabled={busy !== null} onClick={() => create(claim.handle)}>Start renewal</Btn></div>
                    )}
                    <Link className="inline-block font-medium underline" to={profilePath(claim.profile_handle)}>View @{claim.profile_handle}</Link>
                  </>
                )}
                {error?.id === claim.id && <ErrorNote message={error.message} />}
                {(dns || review) && (
                  <div role="group" aria-label={`Claim for @${claim.handle}`} className="flex flex-wrap gap-2" aria-busy={busy === claim.id}>
                    {dns && <Btn size="sm" disabled={busy !== null} onClick={() => update(claim, "verify")}>Verify DNS</Btn>}
                    <Btn size="sm" variant="danger" disabled={busy !== null} onClick={() => update(claim, "cancel")}>Cancel claim</Btn>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </MainLayout>
  );
}

function DnsRecord({ claim }: { claim: BrandClaim }) {
  if (!claim.dns_name || !claim.dns_value) return <p>TXT record unavailable. Refresh your claims to try again.</p>;
  return (
    <>
      <p>Ask your DNS administrator to add this TXT record to {claim.domain}. Verify once it is public and keep it in place for the reviewer to recheck.</p>
      <dl className="space-y-2">
        {[["Name", claim.dns_name], ["Value", claim.dns_value]].map(([label, value]) => (
          <div key={label} className="flex flex-wrap items-center gap-2">
            <dt className="w-12 font-medium">{label}</dt>
            <dd className="flex min-w-0 flex-1 items-center gap-2">
              <code className="select-all break-all">{value}</code>
              <CopyButton text={value} label={`Copy TXT ${label.toLowerCase()}`} iconOnly variant="ghost" />
            </dd>
          </div>
        ))}
      </dl>
    </>
  );
}
