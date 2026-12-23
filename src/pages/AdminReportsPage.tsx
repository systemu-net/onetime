// thin.ly staff: reports about pages, oldest open one first
// (CREATOR_PAGES.md §11). Urgent reasons are also emailed to admins at once.
import { ExternalLink, ShieldAlert } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { FanApiError, fetchAdminReports, REPORT_REASONS, resolveReport, type AdminReport } from "@/apis/fans";
import { decideHeldPhoto, fetchHeldPhotos, PostApiError, type HeldPhoto } from "@/apis/posts";
import { Btn, BtnLink, ErrorNote, Pill, Skeleton } from "@/components/copilot/ui";
import { cx, inputClass } from "@/components/copilot/classes";
import { useFanSession } from "@/components/fans/useFanSession";
import MainLayout from "@/components/layouts/MainLayout";
import { ADMIN_BRAND_CLAIMS_ROUTE } from "@/routes";

const TABS: { key: AdminReport["status"]; label: string }[] = [
  { key: "open", label: "Open" },
  { key: "actioned", label: "Acted on" },
  { key: "dismissed", label: "Dismissed" },
];

const reasonLabel = (reason: string) => REPORT_REASONS.find((option) => option.value === reason)?.label ?? reason;

export default function AdminReportsPage() {
  const { token } = useFanSession();
  const [tab, setTab] = useState<AdminReport["status"]>("open");
  const [reports, setReports] = useState<AdminReport[] | null>(null);
  const [open, setOpen] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    setReports(null);
    try {
      const data = await fetchAdminReports(token, tab);
      setReports(data.reports);
      setOpen(data.open);
    } catch (err) {
      setError(err instanceof FanApiError ? err.message : "Couldn't load reports.");
    }
  }, [token, tab]);

  useEffect(() => {
    void load();
  }, [load]);

  const settle = async (report: AdminReport, status: AdminReport["status"], note: string, makePrivate = false) => {
    if (!token) return;
    try {
      await resolveReport(token, report.id, { status, note, make_page_private: makePrivate });
      setReports((rows) => rows?.filter((row) => row.id !== report.id) ?? null);
      if (tab === "open") setOpen((count) => Math.max(0, count - 1));
    } catch (err) {
      setError(err instanceof FanApiError ? err.message : "Couldn't save that.");
    }
  };

  return (
    <MainLayout>
      <div className="tly-ui mx-auto max-w-4xl space-y-6 px-4 py-8 font-sans text-ink sm:px-6 dark:text-zinc-100">
        <header>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h1 className="font-display text-[28px] font-bold tracking-[-0.02em]">Reports</h1>
            <BtnLink to={ADMIN_BRAND_CLAIMS_ROUTE} variant="soft" size="sm">Review brand claims</BtnLink>
          </div>
          <p className="mt-1 text-[14px] text-ink-3 dark:text-zinc-400">
            {open === 0 ? "Nothing waiting." : `${open} waiting for a person.`} Child-safety, self-harm and violence reports are emailed to
            admins as they arrive.
          </p>
        </header>

        <nav className="flex gap-2" aria-label="Report status">
          {TABS.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={cx(
                "rounded-full px-3.5 py-1.5 text-[13.5px] font-medium transition",
                tab === item.key ? "bg-ink text-canvas-2 dark:bg-white dark:text-ink" : "bg-canvas-2 text-ink-2 hover:bg-ink/[0.06] dark:bg-zinc-900 dark:text-zinc-300",
              )}
            >
              {item.label}
              {item.key === "open" && open > 0 && ` · ${open}`}
            </button>
          ))}
        </nav>

        {error && <ErrorNote message={error} />}

        {reports === null ? (
          <div className="space-y-3">
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
          </div>
        ) : reports.length === 0 ? (
          <p className="rounded-bento border border-dashed border-dashline p-6 text-[14px] text-ink-3 dark:border-zinc-800">
            No {TABS.find((item) => item.key === tab)?.label.toLowerCase()} reports.
          </p>
        ) : (
          <ul className="space-y-3">
            {reports.map((report) => (
              <ReportCard key={report.id} report={report} onSettle={settle} />
            ))}
          </ul>
        )}

        {token && <HeldPhotos token={token} />}
      </div>
    </MainLayout>
  );
}

// Photos the moderation check held back (CREATOR_PAGES.md §9). Nobody but
// staff sees them, and their posts can't go out until they're allowed.
function HeldPhotos({ token }: { token: string }) {
  const [photos, setPhotos] = useState<HeldPhoto[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<number | null>(null);

  useEffect(() => {
    fetchHeldPhotos(token)
      .then((data) => setPhotos(data.photos))
      .catch(() => setPhotos([]));
  }, [token]);

  const decide = async (photo: HeldPhoto, decision: "allow" | "remove") => {
    setBusy(photo.id);
    setError(null);
    try {
      await decideHeldPhoto(token, photo.id, decision);
      setPhotos((list) => list?.filter((p) => p.id !== photo.id) ?? null);
    } catch (err) {
      setError(err instanceof PostApiError ? err.message : "Couldn't save that.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <section aria-labelledby="held-title" className="space-y-3 pt-4">
      <h2 id="held-title" className="font-display text-[22px] font-bold tracking-[-0.02em]">
        Held photos
      </h2>
      <p className="text-[14px] text-ink-3 dark:text-zinc-400">
        The automatic check held these back. Allow one and its post can go out; remove it and the creator is told it can't be posted.
      </p>
      {error && <ErrorNote message={error} />}
      {photos === null ? (
        <Skeleton className="h-28" />
      ) : photos.length === 0 ? (
        <p className="rounded-bento border border-dashed border-dashline p-6 text-[14px] text-ink-3 dark:border-zinc-800">No photos waiting.</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {photos.map((photo) => (
            <li key={photo.id} className="flex gap-3 rounded-bento bg-canvas-2 p-3 ring-1 ring-black/5 dark:bg-zinc-900 dark:ring-white/10">
              {photo.preview && <img src={photo.preview} alt="Held photo" className="h-28 w-24 rounded-lg object-cover" />}
              <div className="min-w-0 flex-1 space-y-1.5 text-[13px]">
                {photo.creator && (
                  <a href={photo.creator.href} target="_blank" rel="noreferrer" className="font-medium underline">
                    @{photo.creator.handle}
                  </a>
                )}
                <div className="flex flex-wrap gap-1">
                  {photo.labels.map((label) => (
                    <Pill key={`${label.name}${label.confidence}`} tone="warn">
                      {label.name} · {Math.round(label.confidence)}%
                    </Pill>
                  ))}
                </div>
                <div className="flex gap-1.5 pt-1">
                  <Btn size="sm" variant="soft" onClick={() => decide(photo, "allow")} loading={busy === photo.id}>
                    Allow
                  </Btn>
                  <Btn size="sm" variant="danger" onClick={() => decide(photo, "remove")} disabled={busy === photo.id}>
                    Remove
                  </Btn>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ReportCard({
  report,
  onSettle,
}: {
  report: AdminReport;
  onSettle: (report: AdminReport, status: AdminReport["status"], note: string, makePrivate?: boolean) => Promise<void>;
}) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  // Phase 4: a reported comment. Acting on it takes the comment down.
  const comment = report.subject.type === "Comment";
  const post = report.subject.type === "Post";
  const run = async (key: string, status: AdminReport["status"], makePrivate = false) => {
    setBusy(key);
    await onSettle(report, status, note, makePrivate);
    setBusy(null);
  };

  return (
    <li className={cx("rounded-bento bg-canvas-2 p-5 dark:bg-zinc-900", report.urgent && "ring-2 ring-coral")}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            {report.urgent && <ShieldAlert className="h-4 w-4 text-coral" aria-hidden="true" />}
            <Pill tone={report.urgent ? "bad" : "neutral"}>{reasonLabel(report.reason)}</Pill>
            {report.open_reports_on_subject > 1 && <Pill tone="warn">{report.open_reports_on_subject} open reports</Pill>}
            {(comment || post) && <Pill tone="neutral">{post ? "post" : "comment"}</Pill>}
            {comment && report.subject.state === "held" ? (
              <Pill tone="neutral">held by the creator's hidden words</Pill>
            ) : (
              report.subject.public === false && <Pill tone="neutral">{comment || post ? "already removed" : "page is private"}</Pill>
            )}
          </div>
          <div className="mt-2 font-semibold">
            {report.subject.href ? (
              <a href={report.subject.href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:underline">
                {report.subject.label} <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            ) : (
              report.subject.label
            )}
          </div>
          <div className="mt-1 text-[12.5px] text-ink-3 dark:text-zinc-400">
            {new Date(report.created_at).toLocaleString()} · {report.reporter ? `from ${report.reporter}` : "anonymous"}
          </div>
        </div>
      </div>
      {report.details && <p className="mt-3 whitespace-pre-wrap rounded-xl bg-canvas p-3 text-[14px] dark:bg-zinc-950">{report.details}</p>}

      {report.status === "open" ? (
        <div className="mt-4 space-y-3">
          <input
            value={note}
            onChange={(event) => setNote(event.target.value)}
            maxLength={2000}
            placeholder="Note for the team (optional)"
            className={inputClass}
          />
          <div className="flex flex-wrap gap-2">
            {comment || post ? (
              <Btn variant="danger" size="sm" loading={busy === "actioned"} onClick={() => void run("actioned", "actioned")}>
                {post ? "Remove post" : "Remove the comment"}
              </Btn>
            ) : (
              <>
                <Btn variant="danger" size="sm" loading={busy === "private"} onClick={() => void run("private", "actioned", true)}>
                  Make the page private
                </Btn>
                <Btn variant="soft" size="sm" loading={busy === "actioned"} onClick={() => void run("actioned", "actioned")}>
                  Acted on it
                </Btn>
              </>
            )}
            <Btn variant="ghost" size="sm" loading={busy === "dismissed"} onClick={() => void run("dismissed", "dismissed")}>
              Dismiss
            </Btn>
          </div>
        </div>
      ) : (
        <p className="mt-3 text-[13px] text-ink-3 dark:text-zinc-400">
          {report.status === "actioned" ? "Acted on" : "Dismissed"} by {report.resolved_by ?? "staff"}
          {report.resolved_at && ` · ${new Date(report.resolved_at).toLocaleDateString()}`}
          {report.resolution_note && ` — ${report.resolution_note}`}
        </p>
      )}
    </li>
  );
}
