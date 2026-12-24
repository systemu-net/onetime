// A post opened from the calendar (CREATOR_PAGES.md, Phase 6): its photo,
// caption and numbers, and what can be done from here. A scheduled post can
// move to another day and time (the way to do it without dragging) or back to
// the drafts; an archived one can go back on the page; any post can be edited.
import { updatePost } from "@/apis/posts";
import { cx, inputClass } from "@/components/copilot/classes";
import { Btn, BtnLink, Modal } from "@/components/copilot/ui";
import { socialError } from "@/components/social/toast";
import { postEditPath, postPath } from "@/routes";
import type { CalendarPost } from "@/types/posts";
import { count, money } from "@/utils/money";
import { Crown, Pin } from "lucide-react";
import { useEffect, useState } from "react";
import { futureInput, localInput } from "./calendarDates";
import { whenLabel } from "./calendarLabels";

export default function PostDetails({
  post,
  handle,
  currency,
  token,
  onClose,
  onChanged,
}: {
  /** Open while there's a post. */
  post: CalendarPost | null;
  handle: string;
  currency: string;
  token: string;
  onClose: () => void;
  /** After a change, with what to tell them. */
  onChanged: (message: string) => void;
}) {
  // Kept while the window closes, so it doesn't empty as it fades.
  const [shown, setShown] = useState(post);
  useEffect(() => {
    if (post) setShown(post);
  }, [post]);

  return (
    <Modal open={Boolean(post)} onClose={onClose} title={shown ? heading(shown) : ""}>
      {shown && <Details key={shown.id} post={shown} handle={handle} currency={currency} token={token} onChanged={onChanged} />}
    </Modal>
  );
}

function heading(post: CalendarPost): string {
  const when = whenLabel(new Date(post.at));
  if (post.status === "scheduled") return `Goes out ${when}`;
  if (post.status === "archived") return "Archived";
  return `Posted ${when}`;
}

function Details({
  post,
  handle,
  currency,
  token,
  onChanged,
}: {
  post: CalendarPost;
  handle: string;
  currency: string;
  token: string;
  onChanged: (message: string) => void;
}) {
  const [when, setWhen] = useState(() => localInput(new Date(post.at)));
  const [busy, setBusy] = useState<"time" | "draft" | "restore" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const scheduled = post.status === "scheduled";

  const change = async (what: "time" | "draft" | "restore") => {
    setError(null);
    let body: Parameters<typeof updatePost>[2];
    let done: string;
    if (what === "time") {
      const date = futureInput(when, new Date());
      if (!date) {
        setError("Pick a time at least five minutes from now.");
        return;
      }
      body = { status: "scheduled", scheduled_at: date.toISOString() };
      done = `It goes out ${whenLabel(date)}.`;
    } else if (what === "draft") {
      body = { status: "draft" };
      done = "Moved to your drafts.";
    } else {
      body = { status: "published" };
      done = "It's back on your page.";
    }
    setBusy(what);
    try {
      await updatePost(token, post.id, body);
      onChanged(done);
    } catch (err) {
      setError(socialError(err, "That didn't save. Try again."));
    } finally {
      setBusy(null);
    }
  };

  const stats = post.stats;
  const numbers: [string, string][] = [
    ["Views", count(stats.views)],
    ...(stats.video_plays !== undefined ? [
      ["Video plays", count(stats.video_plays)] as [string, string],
      ["Completions", count(stats.video_completions ?? 0)] as [string, string],
    ] : []),
    ["Link clicks", count(stats.clicks)],
    ["Likes", count(stats.likes)],
    ["Comments", count(stats.comments)],
    ["Supporters", count(stats.supporters)],
    ...(stats.revenue_cents > 0 ? [["Earned", money(stats.revenue_cents, currency)] as [string, string]] : []),
  ];

  return (
    <div className="grid gap-4">
      {post.cover && (
        <div className="relative aspect-[16/10] overflow-hidden rounded-xl bg-ink/5" style={{ backgroundColor: post.cover.color ?? undefined }}>
          {post.cover.src && <img src={post.cover.src} alt={post.cover.alt} className="absolute inset-0 h-full w-full object-cover" />}
        </div>
      )}

      <div>
        <p className={cx("line-clamp-6 whitespace-pre-line text-[14px] leading-relaxed", !post.caption?.trim() && "text-ink-3")}>
          {post.caption?.trim() || "No caption"}
        </p>
        <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-ink-3 dark:text-zinc-400">
          <span>{post.photos_count === 0 ? "Text post" : post.photos_count === 1 ? "1 photo" : `${post.photos_count} photos`}</span>
          {post.members_only && (
            <span className="inline-flex items-center gap-1">
              <Crown className="h-3.5 w-3.5 text-sun-d" aria-hidden="true" /> For members
            </span>
          )}
          {post.pinned && (
            <span className="inline-flex items-center gap-1">
              <Pin className="h-3.5 w-3.5" aria-hidden="true" /> Pinned
            </span>
          )}
          {post.status === "archived" && <span>Off your page. It went out {whenLabel(new Date(post.at))}.</span>}
        </p>
      </div>

      {!scheduled && (
        <dl className="grid grid-cols-3 gap-2">
          {numbers.map(([label, value]) => (
            <div key={label} className="rounded-xl bg-ink/[0.04] px-3 py-2 dark:bg-white/5">
              <dt className="text-[11px] text-ink-3 dark:text-zinc-400">{label}</dt>
              <dd className="font-display text-[17px] font-bold tracking-[-0.01em]">{value}</dd>
            </div>
          ))}
        </dl>
      )}

      {scheduled && (
        <label className="block">
          <span className="text-[13px] font-medium">Change the day and time</span>
          <span className="mt-1.5 flex flex-wrap gap-2">
            <input
              type="datetime-local"
              value={when}
              min={localInput(new Date(Date.now() + 5 * 60_000))}
              onChange={(event) => setWhen(event.target.value)}
              className={cx(inputClass, "min-w-0 flex-1")}
            />
            <Btn variant="primary" onClick={() => void change("time")} loading={busy === "time"} disabled={busy !== null || when === localInput(new Date(post.at))}>
              Save
            </Btn>
          </span>
        </label>
      )}

      {error && (
        <p role="alert" className="text-[13px] text-coral-d">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2 border-t border-dashline pt-4 dark:border-zinc-800">
        {post.status === "published" && post.code && (
          <BtnLink to={postPath(handle, post.code)} variant="primary">
            Open
          </BtnLink>
        )}
        {post.status === "archived" && (
          <Btn variant="primary" onClick={() => void change("restore")} loading={busy === "restore"} disabled={busy !== null}>
            Put it back on your page
          </Btn>
        )}
        <BtnLink to={postEditPath(post.id)} variant="soft">
          Edit post
        </BtnLink>
        {scheduled && (
          <Btn variant="ghost" onClick={() => void change("draft")} loading={busy === "draft"} disabled={busy !== null} className="ml-auto">
            Move to drafts
          </Btn>
        )}
      </div>
    </div>
  );
}
