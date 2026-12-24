// One of the creator's posts as they manage it: the photo, caption, when it
// goes or went out, what it brought (views, link clicks, supporters, money)
// and the things you do to it. Used in the drafts / scheduled / archived
// lists on the owner's page.
import { cx } from "@/components/copilot/classes";
import { Btn, BtnLink, Pill } from "@/components/copilot/ui";
import { postEditPath, postPath } from "@/routes";
import type { StudioPost } from "@/types/posts";
import { count, money } from "@/utils/money";
import { Crown, Eye, Heart, Images, MousePointerClick, Pencil, Pin, Play, Share2 } from "lucide-react";
import { mediaUrl } from "@/apis/posts";
import { Link } from "react-router-dom";

function when(post: StudioPost): string {
  const format = (iso: string) => new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  if (post.status === "scheduled" && post.scheduled_at) return `Goes out ${format(post.scheduled_at)}`;
  if (post.status === "draft" && post.schedule_when_ready_at) return `Goes out ${format(post.schedule_when_ready_at)} once its photos are ready`;
  if (post.status === "published" && post.published_at) return `Posted ${format(post.published_at)}`;
  return `Edited ${format(post.updated_at)}`;
}

function Stat({ icon: Icon, value, label }: { icon: typeof Eye; value: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1" title={label}>
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      <span className="sr-only">{label}:</span>
      {value}
    </span>
  );
}

export default function StudioPostCard({
  post,
  handle,
  currency,
  busy,
  onPin,
  onArchive,
  onShare,
  onDelete,
}: {
  post: StudioPost;
  handle: string;
  currency: string;
  busy: boolean;
  onPin?: () => void;
  onArchive?: () => void;
  onShare?: () => void;
  onDelete: () => void;
}) {
  const photo = post.photos[0];
  const src = photo?.urls.grid || photo?.urls.w640;
  const published = post.status === "published";
  return (
    <li className={cx("overflow-hidden rounded-bento bg-white shadow-bento-sm ring-1 ring-black/5 dark:bg-zinc-900 dark:ring-white/10", busy && "opacity-60")}>
      <Link
        to={published && post.code ? postPath(handle, post.code) : postEditPath(post.id)}
        className="relative block aspect-[4/5] bg-black/5"
        style={{ background: photo?.dominant_color ?? undefined }}
      >
        {src && <img src={mediaUrl(src)} alt={photo?.alt_text || ""} loading="lazy" className="h-full w-full object-cover" />}
        {photo?.kind === "video" && (
          <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded bg-black/75 px-2 py-1 text-xs text-white">
            <Play size={12} fill="currentColor" aria-hidden />
            {photo.status === "held" ? "In review" : photo.status === "failed" ? "Video unavailable" : photo.status === "ready" ? "Video" : "Processing"}
          </span>
        )}
        {!photo && (
          <span className="absolute inset-0 grid items-center bg-lilac-2 px-[10%] font-display text-lg font-semibold text-ink dark:bg-zinc-800 dark:text-zinc-100">
            <span className="line-clamp-5 [overflow-wrap:anywhere]" dir="auto">{post.caption || "Empty draft"}</span>
          </span>
        )}
        <span className="absolute right-2 top-2 flex gap-1 text-white drop-shadow">
          {post.pinned && <Pin className="h-4 w-4" fill="currentColor" aria-label="Pinned" />}
          {post.photos.length > 1 && <Images className="h-4 w-4" aria-label={`${post.photos.length} photos`} />}
        </span>
        {post.audience === "members" && (
          <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-ink/70 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur-sm">
            <Crown className="h-3 w-3" aria-hidden="true" /> Members only
          </span>
        )}
      </Link>
      <div className="space-y-2 p-3">
        {photo && (
          <p className="line-clamp-2 min-h-[2.6em] text-[13px] leading-snug text-ink-2 dark:text-zinc-300">
            {post.caption || <span className="text-ink-4">No caption</span>}
          </p>
        )}
        <div className="text-[11.5px] text-ink-3 dark:text-zinc-400">{when(post)}</div>
        {published && (
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-[12px] text-ink-2 dark:text-zinc-300">
            {photo?.kind === "video" && (
              <span className="basis-full">{count(post.stats.video_plays ?? 0)} plays · {count(post.stats.video_completions ?? 0)} completions</span>
            )}
            <Stat icon={Eye} value={count(post.stats.views)} label="Views" />
            <Stat icon={MousePointerClick} value={count(post.stats.clicks)} label="Link clicks" />
            <Stat icon={Heart} value={count(post.stats.supporters)} label="Supporters" />
            {post.stats.revenue_cents > 0 && <Pill tone="good">{money(post.stats.revenue_cents, currency)}</Pill>}
          </div>
        )}
        <div className="flex flex-wrap gap-1 pt-1">
          <BtnLink to={postEditPath(post.id)} variant="ghost" size="sm">
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Edit
          </BtnLink>
          {published && onShare && (
            <Btn variant="ghost" size="sm" onClick={onShare}>
              <Share2 className="h-3.5 w-3.5" aria-hidden="true" /> Share
            </Btn>
          )}
          {published && onPin && (
            <Btn variant="ghost" size="sm" onClick={onPin} disabled={busy}>
              <Pin className="h-3.5 w-3.5" aria-hidden="true" /> {post.pinned ? "Unpin" : "Pin"}
            </Btn>
          )}
          {(published || post.status === "archived") && onArchive && (
            <Btn variant="ghost" size="sm" onClick={onArchive} disabled={busy}>
              {post.status === "archived" ? "Put back" : "Archive"}
            </Btn>
          )}
          <Btn variant="ghost" size="sm" onClick={onDelete} disabled={busy} className="text-coral-d">
            Delete
          </Btn>
        </div>
      </div>
    </li>
  );
}
