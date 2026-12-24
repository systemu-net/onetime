// thin.ly staff: reports about pages, oldest open one first
// (CREATOR_PAGES.md §11). Urgent reasons are also emailed to admins at once.
import { ExternalLink, Eye, RefreshCw, ShieldAlert } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { FanApiError, fetchAdminReports, REPORT_REASONS, resolveReport, type AdminReport } from "@/apis/fans";
import { decideHeldPhoto, fetchHeldPhotos, mediaUrl, PostApiError, previewHeldPhoto, type HeldPhoto, type PhotoDecision } from "@/apis/posts";
import { watchedThrough } from "@/components/posts/video";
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

        {token && <HeldPhotos key={token} token={token} />}
      </div>
    </MainLayout>
  );
}

// Media the moderation check held back (CREATOR_PAGES.md §9). Nobody but
// staff sees them, and their posts can't go out until they're allowed.
function HeldPhotos({ token }: { token: string }) {
  const [photos, setPhotos] = useState<HeldPhoto[] | null>(null);
  const [remaining, setRemaining] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [opened, setOpened] = useState<HeldPhoto | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    let current = true;
    fetchHeldPhotos(token)
      .then((data) => {
        if (!current) return;
        setPhotos(data.photos);
        setRemaining(data.held);
      })
      .catch(() => { if (current) setError("Couldn't load the media queue. Refresh to try again."); });
    return () => { current = false; };
  }, [token, refresh]);

  const reload = () => {
    setError(null);
    setOpened(null);
    setPhotos(null);
    setRefresh((value) => value + 1);
  };

  const open = async (photo: HeldPhoto) => {
    setOpened(null);
    setLoaded(false);
    setBusy(true);
    setError(null);
    try {
      const detail = photo.manual_review || photo.kind === "video" ? await previewHeldPhoto(token, photo.id) : photo;
      if (detail.preview) setOpened(detail);
      else setError("Preview unavailable. Refresh the queue and try again.");
    } catch (err) {
      setError(err instanceof PostApiError ? err.message : "Couldn't open this preview.");
    } finally {
      setBusy(false);
    }
  };

  const decide = async (photo: HeldPhoto, decision: PhotoDecision) => {
    if (decision === "escalate" && !window.confirm("Escalate to child safety? This blocks the upload, preserves the original and alerts the on-call team.")) return;
    const removal = photo.manual_review
      ? "Reject and delete this upload? For child-safety concerns, cancel and escalate instead."
      : "Reject and delete this upload?";
    if (decision === "remove" && !window.confirm(removal)) return;
    setBusy(true);
    setError(null);
    try {
      await decideHeldPhoto(token, photo.id, decision, photo.review_token);
      setOpened(null);
      if (photos?.length === 1 && remaining > 1) {
        reload();
      } else {
        setPhotos((list) => list?.filter((p) => p.id !== photo.id) ?? null);
        setRemaining((count) => Math.max(0, count - 1));
      }
    } catch (err) {
      setError(err instanceof PostApiError ? err.message : "Couldn't save that.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="held-title" className="space-y-3 pt-4">
      <div className="flex items-center justify-between">
        <h2 id="held-title" className="font-display text-[22px] font-bold">
          Held photos and videos {photos && remaining > 0 && <Pill>{remaining} waiting</Pill>}
        </h2>
        <Btn variant="ghost" size="sm" onClick={reload} disabled={busy} title="Refresh media queue" aria-label="Refresh media queue">
          <RefreshCw size={16} aria-hidden="true" />
        </Btn>
      </div>
      {error && <ErrorNote message={error} />}
      {photos === null ? (
        !error && <Skeleton className="h-28" />
      ) : photos.length === 0 ? (
        <p className="rounded-bento border border-dashed border-dashline p-6 text-[14px] text-ink-3 dark:border-zinc-800">No uploads waiting.</p>
      ) : (
        <ul className="divide-y divide-dashline dark:divide-zinc-800">
          {photos.map((photo) => (
            <li key={photo.id} className="space-y-3 py-3 text-[14px]">
              <div className="flex flex-wrap items-center gap-2">
                {photo.creator && (
                  <a href={photo.creator.href} target="_blank" rel="noreferrer" className="break-all font-medium underline">
                    @{photo.creator.handle}
                  </a>
                )}
                {photo.manual_review && <Pill tone={photo.flagged ? "warn" : "neutral"}>{photo.flagged ? "Flagged for review" : "Manual review"}</Pill>}
                {photo.held_at && <time className="text-xs text-ink-3 dark:text-zinc-400" dateTime={photo.held_at}>{new Date(photo.held_at).toLocaleString()}</time>}
                <Btn variant="soft" size="sm" className="ml-auto" disabled={busy} aria-expanded={opened?.id === photo.id}
                  onClick={() => opened?.id === photo.id ? setOpened(null) : open(photo)}>
                  <Eye size={15} aria-hidden="true" /> {opened?.id === photo.id ? "Hide" : photo.kind === "video" ? "Review video" : "Review photo"}
                </Btn>
              </div>
              {photo.labels.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {photo.labels.map((label) => (
                    <Pill key={`${label.name}${label.confidence}`} tone="warn" className="!whitespace-normal">
                      {label.name} · {Math.round(label.confidence)}%
                    </Pill>
                  ))}
                </div>
              )}
              {opened?.id === photo.id && opened.preview && (
                <>
                  {opened.kind === "video" ? (
                    <>
                      <video key={opened.preview} src={mediaUrl(opened.preview)} controls playsInline preload="metadata"
                        aria-label="Video awaiting review" className="max-h-[55dvh] w-full rounded-lg bg-black"
                        onEnded={({ currentTarget }) => setLoaded(watchedThrough(currentTarget, 0.995))}
                        onError={() => { setOpened(null); setError("Preview unavailable. Refresh the queue and try again."); }} />
                      {!loaded && <p>Review the full video, including sound, before allowing it.</p>}
                    </>
                  ) : (
                    <img src={opened.preview} alt="Photo awaiting review" referrerPolicy="no-referrer" draggable={false}
                      className="max-h-[55dvh] w-full rounded-lg bg-black/5 object-contain"
                      onLoad={() => setLoaded(true)}
                      onError={() => { setOpened(null); setError("Preview unavailable. Refresh the queue and try again."); }} />
                  )}
                  <div className="flex flex-wrap items-center gap-2">
                    <Btn size="sm" disabled={busy || !loaded || ((opened.manual_review || opened.kind === "video") && !opened.review_token)} onClick={() => decide(opened, "allow")}>
                      Allow
                    </Btn>
                    <Btn size="sm" variant="soft" disabled={busy} onClick={() => decide(opened, "remove")}>Remove</Btn>
                    {opened.manual_review && (
                      <Btn size="sm" variant="danger" disabled={busy} onClick={() => decide(opened, "escalate")}>
                        <ShieldAlert size={16} aria-hidden="true" /> Escalate
                      </Btn>
                    )}
                  </div>
                </>
              )}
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
