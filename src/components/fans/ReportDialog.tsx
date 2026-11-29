// "Report this page" and, from phase 4, "Report" on a comment
// (CREATOR_PAGES.md §11). Anyone can report, signed in or not: someone who
// sees something harmful shouldn't need an account to say so.
import { FormEvent, useEffect, useState } from "react";
import {
  FanApiError,
  REPORT_REASONS,
  reportPage,
  type ReportReason,
} from "@/apis/fans";
import { PostApiError } from "@/apis/posts";
import { reportComment } from "@/apis/social";
import { Btn, ErrorNote, Modal } from "@/components/copilot/ui";
import { cx, inputClass } from "@/components/copilot/classes";

export default function ReportDialog({
  open,
  onClose,
  handle,
  token,
  commentId,
  layer,
}: {
  open: boolean;
  onClose: () => void;
  /** The page, or whoever wrote the comment. */
  handle: string;
  token?: string;
  /** Report this comment rather than the page. */
  commentId?: number;
  /** Stacking, to open over the post viewer. */
  layer?: string;
}) {
  const aboutComment = commentId !== undefined;
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (open) {
      setReason(null);
      setDetails("");
      setError(null);
      setSent(false);
    }
  }, [open]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!reason) return setError("Choose what's wrong.");
    setBusy(true);
    setError(null);
    try {
      if (commentId !== undefined) {
        await reportComment(token, commentId, reason, details.trim() || undefined);
      } else {
        await reportPage(token, {
          handle,
          reason,
          details: details.trim() || undefined,
        });
      }
      setSent(true);
    } catch (err) {
      setError(
        err instanceof FanApiError || err instanceof PostApiError
          ? err.message
          : "Something went wrong. Try again.",
      );
    } finally {
      setBusy(false);
    }
  };

  // One dialog whose content changes after sending. Swapping in a second
  // dialog left the page ignoring the next tap once it closed.
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={sent ? "Thanks for telling us" : aboutComment ? "Report this comment" : `Report @${handle}`}
      layer={layer}
      footer={
        sent ? (
          <Btn variant="primary" onClick={onClose}>
            Done
          </Btn>
        ) : undefined
      }
    >
      {sent ? (
        <>
          <p className="text-[14px] text-ink-2 dark:text-zinc-300">
            {aboutComment ? "A person at thin.ly will look at the comment." : `A person at thin.ly will look at @${handle}.`}{" "}
            {reason === "child_safety" ||
            reason === "self_harm" ||
            reason === "violence"
              ? "Reports like this go to the team straight away."
              : aboutComment
                ? "We don't tell anyone who reported it."
                : "We don't tell the page who reported it."}
          </p>
          {reason === "self_harm" && (
            <p className="mt-3 text-[13.5px] text-ink-2 dark:text-zinc-300">
              If someone is in danger right now, call your local emergency
              number. In the US you can call or text 988.
            </p>
          )}
        </>
      ) : (
        <form onSubmit={submit} className="space-y-3">
          <fieldset>
            <legend className="text-[13.5px] text-ink-3 dark:text-zinc-400">
              {aboutComment ? "What's wrong with this comment?" : "What's wrong with this page?"}
            </legend>
            <div className="mt-2 max-h-[46vh] space-y-1 overflow-y-auto pr-1">
              {REPORT_REASONS.map((option) => (
                <label
                  key={option.value}
                  className={cx(
                    "flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-[14px] transition",
                    reason === option.value
                      ? "bg-lilac-2 dark:bg-violetBrand/20"
                      : "hover:bg-ink/[0.04] dark:hover:bg-white/5",
                  )}
                >
                  <input
                    type="radio"
                    name="reason"
                    value={option.value}
                    checked={reason === option.value}
                    onChange={() => setReason(option.value)}
                    className="accent-violetBrand dark:[color-scheme:dark]"
                  />
                  {option.label}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="block">
            <span className="text-[13px] font-medium">
              Anything we should know?{" "}
              <span className="font-normal text-ink-3">(optional)</span>
            </span>
            <textarea
              rows={3}
              maxLength={2000}
              value={details}
              onChange={(event) => setDetails(event.target.value)}
              className={`${inputClass} mt-1 resize-none`}
            />
          </label>
          {error && <ErrorNote message={error} />}
          <div className="flex justify-end gap-2">
            <Btn variant="ghost" onClick={onClose}>
              Cancel
            </Btn>
            <Btn type="submit" variant="primary" loading={busy}>
              Send report
            </Btn>
          </div>
        </form>
      )}
    </Modal>
  );
}
