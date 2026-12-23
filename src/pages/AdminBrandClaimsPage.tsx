import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { type BrandClaim, type Decision, type ReviewStatus, decideBrandClaim, fetchAdminBrandClaims } from "@/apis/brandClaims";
import { cx, inputClass } from "@/components/copilot/classes";
import { Btn, BtnLink, ErrorNote, Modal } from "@/components/copilot/ui";
import { useFanSession } from "@/components/fans/useFanSession";
import MainLayout from "@/components/layouts/MainLayout";
import { ADMIN_REPORTS_ROUTE, profilePath } from "@/routes";

const FILTERS: { status: ReviewStatus; label: string }[] = [
  { status: "pending_review", label: "Pending review" },
  { status: "approved", label: "Approved" },
  { status: "rejected", label: "Rejected" },
  { status: "revoked", label: "Revoked" },
  { status: "expired", label: "Expired" },
];

const ACTION = { approve: "Approve", reject: "Reject", revoke: "Revoke" };
type Selection = { claim: BrandClaim; decision: Decision };

export default function AdminBrandClaimsPage() {
  const { token, user } = useFanSession();
  const [filter, setFilter] = useState<{ status: ReviewStatus; page: number }>({ status: "pending_review", page: 1 });
  const [data, setData] = useState<Awaited<ReturnType<typeof fetchAdminBrandClaims>> | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [selection, setSelection] = useState<Selection | null>(null);
  const { status, page } = filter;

  useEffect(() => {
    if (!token) return;
    let current = true;
    setError("");
    setData(null);
    fetchAdminBrandClaims(token, filter.status, filter.page)
      .then((result) => current && setData(result))
      .catch((err: Error) => current && setError(err.message));
    return () => { current = false; };
  }, [token, filter]);

  const show = (status: ReviewStatus, page = 1) => {
    setNotice("");
    setFilter({ status, page });
  };

  const decided = (claim: BrandClaim) => {
    setSelection(null);
    setNotice(`@${claim.handle}: ${claim.status}.`);
    // A decision moves the row to another queue. Refill this page so no claim gets skipped.
    const last = data?.claims.length === 1 && !data.next_page;
    setFilter({ status, page: last ? Math.max(1, page - 1) : page });
  };

  return (
    <MainLayout>
      <div className="tly-ui mx-auto max-w-4xl space-y-5 px-4 py-8 font-sans text-[14px] text-ink [overflow-wrap:anywhere] sm:px-6 dark:text-zinc-100">
        <header className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h1 className="font-display text-[28px] font-bold">Brand claim review</h1>
            <BtnLink to={ADMIN_REPORTS_ROUTE} variant="soft" size="sm">Reports</BtnLink>
          </div>
          <p>Check the applicant&apos;s verified work email against the approved domain. Confirm their authority to represent
            the brand through an independent company contact. DNS control alone is not authorization.</p>
          <p>Approval rechecks the TXT record and renames the applicant&apos;s existing profile. It never transfers another account.
            You cannot approve your own claim.</p>
        </header>

        <nav aria-label="Claim status" className="flex flex-wrap gap-2">
          {FILTERS.map((item) => (
            <Btn
              key={item.status}
              size="sm"
              variant={status === item.status ? "primary" : "soft"}
              aria-pressed={status === item.status}
              onClick={() => show(item.status)}
            >
              {item.label}
            </Btn>
          ))}
        </nav>

        <p role="status" className="empty:hidden">{notice || (!data && !error ? "Loading claims..." : "")}</p>
        {error && (
          <div className="space-y-2">
            <ErrorNote message={error} />
            <Btn size="sm" variant="soft" onClick={() => show(status, page)}>Try again</Btn>
          </div>
        )}
        {data && (
          <>
            {data.claims.length === 0 && <p>No claims with this status.</p>}
            <ul className="space-y-3">
              {data.claims.map((claim) => {
                const approvalBlock = !user?.email || !claim.applicant_email
                  ? "Both email addresses are needed for approval."
                  : user.handle === claim.profile_handle || user.email.toLowerCase() === claim.applicant_email.toLowerCase()
                    ? "Another admin must approve your claim."
                    : null;
                return (
                  <li key={claim.id} className="space-y-3 rounded-lg bg-canvas-2 p-5 shadow-bento-sm dark:bg-zinc-900">
                    <h2 className="text-[16px] font-semibold">{claim.brand_name} (@{claim.handle}){claim.renewal ? " renewal" : ""}</h2>
                    <p>
                      {claim.applicant_email && <>{claim.applicant_email} ·{" "}</>}
                      <Link to={profilePath(claim.profile_handle)} className="underline">@{claim.profile_handle}</Link>
                      {" · "}{claim.domain}
                    </p>
                    <p className="text-[13px] text-ink-3 dark:text-zinc-400">
                      Submitted {new Date(claim.created_at).toLocaleString()}
                      {claim.verified_at && ` · DNS verified ${new Date(claim.verified_at).toLocaleString()}`}
                      {claim.expires_at && ` · Expiry ${new Date(claim.expires_at).toLocaleString()}`}
                    </p>
                    {claim.review_note && <p className="whitespace-pre-wrap">Staff note: {claim.review_note}</p>}
                    {claim.status === "pending_review" && (
                      <div className="flex flex-wrap items-center gap-2">
                        <Btn size="sm" disabled={!!approvalBlock} onClick={() => setSelection({ claim, decision: "approve" })}>Approve</Btn>
                        <Btn size="sm" variant="danger" onClick={() => setSelection({ claim, decision: "reject" })}>Reject</Btn>
                        {approvalBlock && <span>{approvalBlock}</span>}
                      </div>
                    )}
                    {claim.status === "approved" && (
                      <Btn size="sm" variant="danger" onClick={() => setSelection({ claim, decision: "revoke" })}>Revoke</Btn>
                    )}
                  </li>
                );
              })}
            </ul>
            {(page > 1 || data.next_page !== null) && (
              <nav aria-label="Claim pages" className="flex items-center justify-between gap-2">
                <Btn size="sm" variant="soft" disabled={page === 1} onClick={() => show(status, page - 1)}>Previous</Btn>
                Page {page}
                <Btn size="sm" variant="soft" disabled={!data.next_page} onClick={() => show(status, data.next_page ?? page)}>Next</Btn>
              </nav>
            )}
          </>
        )}
        {token && selection && <DecisionDialog {...selection} token={token} onClose={() => setSelection(null)} onDone={decided} />}
      </div>
    </MainLayout>
  );
}

function DecisionDialog({ claim, decision, token, onClose, onDone }: Selection & {
  token: string;
  onClose: () => void;
  onDone: (claim: BrandClaim) => void;
}) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const approve = decision === "approve";

  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      onDone(await decideBrandClaim(token, claim.id, decision, note.trim()));
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={() => !busy && onClose()}
      title={<span className="break-words">{ACTION[decision]} @{claim.handle}?</span>}
      footer={
        <>
          <Btn variant="ghost" disabled={busy} onClick={onClose}>Cancel</Btn>
          <Btn variant={approve ? "primary" : "danger"} disabled={!note.trim()} loading={busy} onClick={submit}>
            Confirm {decision === "approve" ? "approval" : decision === "reject" ? "rejection" : "revocation"}
          </Btn>
        </>
      }
    >
      <p className="break-words text-[14px]">
        {approve
          ? `Confirm that @${claim.profile_handle} is authorized to represent ${claim.brand_name}. ${claim.renewal ? "Verification will renew for one year." : "Their address will change to @" + claim.handle + "."}`
          : `This will ${decision} the claim for ${claim.brand_name} by @${claim.profile_handle}.`}
      </p>
      <label className="my-3 block text-[14px] font-medium">
        Staff note (required)
        <textarea className={cx(inputClass, "mt-1")} rows={3} value={note} required maxLength={1000} disabled={busy} onChange={(event) => setNote(event.target.value)} />
      </label>
      {error && <ErrorNote message={error} />}
    </Modal>
  );
}
