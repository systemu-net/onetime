// Text and optional photos. Photos upload the moment they're added; alt text is suggested as they
// arrive; "Write a caption" asks Claude for one. Post now, schedule it, or keep
// it as a draft. Sharing is available from the post menu on the creator's page.
//
// The same page edits a post: /posts/:id/edit.
import { listTiers } from "@/apis/memberships";
import { createPost, describePhotos, getPost, PostApiError, PHOTO_ACCEPT, suggestCaption, updatePost } from "@/apis/posts";
import { VideoStage } from "@/components/posts/composer/VideoStage";
import { selectionError } from "@/components/posts/studio/timeline";
import { MAX_VIDEO_SECONDS, VIDEO_ACCEPT } from "@/components/posts/video";
import MainLayout from "@/components/layouts/MainLayout";
import { cx, inputClass } from "@/components/copilot/classes";
import { Btn, ErrorNote, Modal, Pill, Surface } from "@/components/copilot/ui";
import { LetterAvatar } from "@/components/support/comments";
import { useOptionalOwnerPage } from "@/components/profile/owner/ownerContext";
import { type ComposerPhoto, MAX_PHOTOS, photoSrc, photoState, usePhotoUploads } from "@/components/posts/composer/usePhotoUploads";
import { futureInput } from "@/components/posts/calendar/calendarDates";
import { capMessage, capReached, schedulingCap } from "@/components/posts/calendar/schedulingCap";
import { DASHBOARD_ROUTE, EARNINGS_ROUTE, PLANS_ROUTE, profilePath } from "@/routes";
import type { StudioTier } from "@/types/memberships";
import type { ComposeRequest, PostAspect, PostStatus, StudioPost } from "@/types/posts";
import type { CommentsMode } from "@/types/social";
import { moneyPer } from "@/utils/money";
import { getCachedUser } from "@/utils/userCache";
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from "@headlessui/react";
import { ArrowLeft, ArrowRight, CalendarClock, ChevronDown, Clapperboard, Globe, Heart, ImagePlus, Loader2, Lock, MessageCircle, Sparkles, Trash2, TriangleAlert, X } from "lucide-react";
import { type DragEvent, type MouseEvent, type ReactNode, lazy, Suspense, useEffect, useId, useMemo, useRef, useState } from "react";
import { useCookies } from "react-cookie";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";

const VideoStudio = lazy(() => import("@/components/posts/studio/VideoStudio"));
const MadeForYou = lazy(() => import("@/components/posts/studio/MadeForYou"));
const CAPTION_LIMIT = 2200;
const ASPECTS: { value: PostAspect; label: string; ratio: string }[] = [
  { value: "4:5", label: "Portrait", ratio: "4 / 5" },
  { value: "9:16", label: "Vertical", ratio: "9 / 16" },
  { value: "1:1", label: "Square", ratio: "1 / 1" },
  { value: "1.91:1", label: "Landscape", ratio: "1.91 / 1" },
];

function localInputValue(date: Date) {
  const pad = (n: number) => `${n}`.padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

// A fresh composer for every visit, so "New post" after posting starts clean.
export default function ComposerPage() {
  const { key } = useLocation();
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const handle = getCachedUser()?.handle;
  const myPage = handle ? profilePath(handle) : DASHBOARD_ROUTE;
  return (
    <MainLayout>
      <Composer
        key={key}
        myPage={myPage}
        editingId={id ? Number(id) : null}
        membersOnly={!id && params.get("audience") === "members"}
        at={params.get("at")}
        onClose={() => navigate(myPage)}
        onSaved={(post) => {
          // Published posts appear on the profile; other posts live in their owner's lists.
          navigate(post.status === "published" ? myPage : `${myPage}?status=${post.status}`, { replace: true });
        }}
      />
    </MainLayout>
  );
}

type PostComposerDialogProps = {
  onClose: () => void;
  onSaved: (post: StudioPost) => void;
  membersOnly?: boolean;
};

export function PostComposerDialog(props: PostComposerDialogProps) {
  return <Composer {...props} />;
}

type ComposerProps = PostComposerDialogProps & {
  myPage?: string;
  editingId?: number | null;
  at?: string | null;
};

function Composer({ myPage, editingId, at, membersOnly, onClose, onSaved }: ComposerProps) {
  const dialog = myPage === undefined;
  const editorId = useId();
  const captionId = dialog ? editorId : "caption";
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [studio, setStudio] = useState(false);
  const [mixed, setMixed] = useState<File[]>();
  const previousMix = useRef<File[]>();
  const [dismissed, setDismissed] = useState("");
  const previousAspect = useRef<PostAspect>("4:5");
  const [cookies] = useCookies(["token", "plan"]);
  const owner = useOptionalOwnerPage();
  const profile = dialog ? owner?.payload : undefined;
  const token = (owner?.token ?? cookies.token) as string;
  const user = getCachedUser();
  const uploadsEnabled = (profile ?? user)?.photo_uploads_enabled === true;
  const videoEnabled = (profile ?? user)?.video_uploads_enabled === true;
  const handle = profile?.handle ?? user?.handle ?? "";
  const viewportRef = useRef<HTMLDivElement>(null);

  // Mobile keyboards can shrink the visual viewport without changing 100dvh.
  useEffect(() => {
    const viewport = window.visualViewport;
    const frame = viewportRef.current;
    if (!viewport || !frame) return;
    const resize = () => {
      if (viewport.scale !== 1) return;
      frame.style.height = `${viewport.height}px`;
      frame.style.top = `${viewport.offsetTop}px`;
    };
    resize();
    viewport.addEventListener("resize", resize);
    viewport.addEventListener("scroll", resize);
    return () => {
      viewport.removeEventListener("resize", resize);
      viewport.removeEventListener("scroll", resize);
    };
  }, []);
  const { photos, add, retry, remove, move, setAlt, setSubject, setFocal, load, discardUnposted, replaceMedia, discardReplaced } = usePhotoUploads(token, videoEnabled);
  const video = photos[0]?.video;

  const [editing, setEditing] = useState<StudioPost | null>(null);
  const [loadingPost, setLoadingPost] = useState(Boolean(editingId));
  const [selected, setSelected] = useState(0);
  const [caption, setCaption] = useState("");
  const [publicPreview, setPublicPreview] = useState("");
  const [aspect, setAspect] = useState<PostAspect>("4:5");
  const [askSupport, setAskSupport] = useState(false);
  const [showCount, setShowCount] = useState(false);
  // Who can comment (phase 4): everyone, supporters and members, or nobody.
  const [commentsMode, setCommentsMode] = useState<CommentsMode>("everyone");
  // Who sees it (phase 3): everyone, all members, or one tier and above.
  const [audience, setAudience] = useState<"public" | "members">(membersOnly ? "members" : "public");
  const [minTierId, setMinTierId] = useState<number | null>(null);
  const [tiers, setTiers] = useState<StudioTier[] | null>(null);
  const [membershipsLive, setMembershipsLive] = useState<boolean | undefined>(profile?.members_live);
  // From the calendar (Phase 6): a new post set for the day picked there
  // (?at=2026-11-30T09:00), ready to schedule.
  const [planned] = useState(() => (editingId ? null : futureInput(at, new Date())));
  const [scheduling, setScheduling] = useState(planned !== null);
  const [scheduleAt, setScheduleAt] = useState(() => localInputValue(planned ?? new Date(Date.now() + 2 * 3600_000)));
  const [saving, setSaving] = useState<PostStatus | null>(null);
  const [error, setError] = useState<{ message: string; upgrade?: boolean } | null>(null);
  const [showEmptyError, setShowEmptyError] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const [writing, setWriting] = useState(false);
  const [tags, setTags] = useState<string[]>([]);
  const [aiLeft, setAiLeft] = useState<number | null>(null);
  const [aiOff, setAiOff] = useState(false);
  const described = useRef(new Set<number>());
  const fileInput = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [dragFrom, setDragFrom] = useState<number | null>(null);

  // Editing: load the post into the composer.
  useEffect(() => {
    if (!editingId) return;
    getPost(token, editingId)
      .then((post) => {
        setEditing(post);
        load(post.photos);
        post.photos.forEach((photo) => described.current.add(photo.id));
        setCaption(post.caption ?? "");
        setPublicPreview(post.public_preview ?? "");
        setAspect(post.aspect);
        setAskSupport(post.ask_for_support);
        setShowCount(post.show_support_count);
        setCommentsMode(post.comments_mode ?? "everyone");
        setAudience(post.audience ?? "public");
        setMinTierId(post.min_tier_id ?? null);
        if (post.scheduled_at) setScheduleAt(localInputValue(new Date(post.scheduled_at)));
      })
      .catch(() => setError({ message: "That post couldn't be loaded." }))
      .finally(() => setLoadingPost(false));
  }, [editingId, token, load]);

  // The creator's tiers, for "Who sees it", when memberships are on for them.
  const membersOn = Boolean((profile?.members_enabled ?? user?.members_enabled) || membersOnly || audience === "members");
  useEffect(() => {
    if (!membersOn) return;
    listTiers(token)
      .then((listing) => {
        setTiers(listing.tiers);
        setMembershipsLive(listing.live);
      })
      .catch(() => setTiers([]));
  }, [membersOn, token]);

  // Alt text for the photos once they're all ready: one request for every
  // photo that needs it. It doesn't use up the AI allowance (alt text is
  // accessibility).
  useEffect(() => {
    if (aiOff || photos.some((p) => p.video)) return;
    if (photos.some((p) => ["uploading", "preparing"].includes(photoState(p)))) return;
    const waiting = photos.filter((p) => photoState(p) === "ready" && p.media && !p.altText && !described.current.has(p.media.id));
    if (waiting.length === 0) return;
    waiting.forEach((p) => described.current.add(p.media!.id));
    describePhotos(token, waiting.map((p) => p.media!.id))
      .then(({ alt_texts, subjects, available }) => {
        if (!available) setAiOff(true);
        waiting.forEach((p) => {
          const text = alt_texts[String(p.media!.id)];
          const subject = subjects?.[String(p.media!.id)];
          if (subject) setSubject(p.key, subject);
          if (text) setAlt(p.key, text, true);
        });
      })
      .catch(() => {});
  }, [photos, token, aiOff, setAlt, setSubject]);

  useEffect(() => {
    if (selected > photos.length - 1) setSelected(Math.max(0, photos.length - 1));
  }, [photos.length, selected]);

  const states = photos.map(photoState);
  const empty = photos.length === 0 && !caption.trim();
  const preparing = states.some((s) => s === "uploading" || s === "preparing");
  const problem = states.includes("failed") || states.includes("held");
  const photoProblem = states.includes("failed")
    ? "Remove the photo that couldn't be used."
    : states.includes("held")
      ? editing && editing.status !== "draft"
        ? "This photo needs approval before you can update the post."
        : "Photo review pending. Save a draft and return after approval to publish."
      : null;
  // Keep the reload warning through the save request. A successful save
  // unmounts the composer and removes the listener.
  const unsavedVideo = Boolean(mixed || (video && !photos[0].attached));
  useEffect(() => {
    if (!unsavedVideo) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsavedVideo]);

  const current: ComposerPhoto | undefined = photos[selected];
  const selection = photos.map(p => p.key).join(":");
  const suggest = mixed || (selection && selection !== dismissed && uploadsEnabled && !preparing && !problem &&
    photos.every(p => p.file && !p.studioExport && !p.attached && (!p.video || !p.originals) &&
      ["image/png", "image/jpeg", "image/webp", VIDEO_ACCEPT].includes(p.file.type)));
  const status: PostStatus = editing?.status ?? "draft";
  const live = status === "published" || status === "archived";
  // The plan's cap on posts waiting to go out (Free: 10). Moving a post
  // that's already waiting takes no new place, so it never applies to one.
  const cap = status === "scheduled" ? null : schedulingCap(cookies.plan);
  const capped = capReached(cap);

  const onFiles = (files: FileList | null) => {
    if (!uploadsEnabled || !files?.length) return;
    const batch = Array.from(files);
    if (videoEnabled && !photos.length && batch.length > 1 && batch.some(f => f.type === VIDEO_ACCEPT)) {
      const issue = selectionError([], batch);
      setNotice(issue);
      if (!issue) setMixed(batch);
      return;
    }
    const message = add(files);
    setNotice(message);
    if (photos.length === 0) setSelected(0);
  };

  const applySuggestion = (file: File) => {
    const movie = file.type === VIDEO_ACCEPT;
    if (saving || !uploadsEnabled || (movie && !videoEnabled)) return "Uploads are unavailable.";
    const issue = mixed ? add([file], true) : replaceMedia(file, movie ? photos.map(p => p.key) : [current.key]);
    if (issue) return issue;
    if (movie) {
      previousMix.current = mixed;
      previousAspect.current = aspect;
      setAspect("9:16");
      setSelected(0);
      setMixed(undefined);
    }
    setNotice(null);
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    if (event.dataTransfer.files?.length) onFiles(event.dataTransfer.files);
  };

  const writeCaption = async () => {
    const ready = photos.filter((p) => photoState(p) === "ready" && p.media).map((p) => p.media!.id);
    if (ready.length === 0) return setError({ message: "Add a photo first, and wait for it to be ready." });
    setWriting(true);
    setError(null);
    try {
      const suggestion = await suggestCaption(token, ready, caption);
      setCaption(suggestion.caption);
      setTags(suggestion.tags);
      setAiLeft(suggestion.ai.remaining);
    } catch (err) {
      const e = err instanceof PostApiError ? err : null;
      setError({ message: e?.message ?? "Couldn't write a caption right now.", upgrade: e?.upgrade });
    } finally {
      setWriting(false);
    }
  };

  const addTag = (tag: string) => {
    setCaption((text) => (new RegExp(`#${tag}\\b`, "i").test(text) ? text : `${text.trimEnd()}${text.trim() ? " " : ""}#${tag}`));
  };

  const save = async (target: PostStatus) => {
    if (saving || confirmDiscard || studio || mixed) return;
    setError(null);
    setShowEmptyError(empty);
    if (empty) return;
    if (photos.some((p) => !p.media) || states.includes("uploading")) return setError({ message: "Your upload is still in progress." });
    const scheduledAt = target === "scheduled" ? futureInput(scheduleAt, new Date()) : null;
    if (target === "scheduled" && !scheduledAt) return setError({ message: "Choose a time at least five minutes from now." });
    const body: ComposeRequest = {
      caption,
      aspect,
      ask_for_support: askSupport,
      show_support_count: showCount,
      comments_mode: commentsMode,
      ...(membersOn ? { audience, min_tier_id: audience === "members" ? minTierId : null } : {}),
      ...(audience === "members" ? { public_preview: publicPreview.trim() || null } : {}),
      photo_ids: photos.map((p) => p.media!.id),
      alt_texts: Object.fromEntries(photos.map((p) => [String(p.media!.id), p.altText])),
      status: target,
      ...(scheduledAt ? { scheduled_at: scheduledAt.toISOString() } : {}),
    };
    setSaving(target);
    let post: StudioPost;
    try {
      post = editing ? await updatePost(token, editing.id, body) : await createPost(token, body);
    } catch (err) {
      setError({ message: err instanceof PostApiError ? err.message : "That didn't save. Try again." });
      setSaving(null);
      return;
    }
    discardReplaced();
    onSaved(post);
  };

  const discard = () => {
    if (saving) return;
    discardUnposted();
    onClose();
  };

  const dirty = mixed || !empty || scheduling || askSupport || showCount || commentsMode !== "everyone" ||
    audience !== (membersOnly ? "members" : "public") || minTierId !== null || Boolean(publicPreview.trim());
  const cancel = () => {
    if (saving || confirmDiscard || studio) return;
    if (dialog && dirty) {
      setConfirmDiscard(true);
    } else {
      discard();
    }
  };

  const EditorSurface = dialog ? "div" : Surface;
  const author = (profile ? profile.display_name : user?.name)?.trim() || handle;
  const editor = (
    <div className="min-w-0 space-y-4">
      <EditorSurface className={dialog ? "" : "p-4 sm:p-5"}>
        <div className="flex items-center justify-between gap-3">
          {dialog && (
            <div className="flex min-w-0 items-center gap-3">
              <LetterAvatar name={author} src={profile ? profile.avatar_url : user?.avatar_url} size={40} />
              <div className="min-w-0 leading-snug">
                <div className="truncate text-[15px] font-semibold">{author || "Your page"}</div>
                {handle && <div className="truncate text-[13px] text-ink-3 dark:text-zinc-400">@{handle}</div>}
              </div>
            </div>
          )}
          <label htmlFor={captionId} className={dialog ? "sr-only" : "text-[13px] font-medium"}>
            {photos.length || mixed ? "Caption" : "Post text"}
          </label>
          <span className={cx("shrink-0 font-mono text-[11px]", caption.length > CAPTION_LIMIT ? "text-coral-d dark:text-coral" : "text-ink-3 dark:text-zinc-400")}>
            {caption.length}/{CAPTION_LIMIT}
          </span>
        </div>
        <textarea
          id={captionId}
          data-autofocus={dialog || undefined}
          rows={mixed || photos.length ? 3 : 8}
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          placeholder="What would you like to share?"
          className={dialog
            ? cx(
                mixed || photos.length ? "h-16" : "h-[clamp(9rem,30dvh,20rem)] sm:h-44",
                "mt-4 block w-full resize-none border-0 bg-transparent p-0 text-[17px] leading-relaxed text-inherit outline-none placeholder:text-ink-3 focus-visible:ring-1 focus-visible:ring-zinc-200 focus-visible:ring-offset-4 dark:placeholder:text-zinc-400 dark:focus-visible:ring-zinc-600 dark:focus-visible:ring-offset-zinc-900",
              )
            : `${inputClass} mt-1.5 resize-y`}
        />
        {audience === "members" && (
          <div className="mt-3 border-t border-dashline pt-3 dark:border-zinc-700">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor={`${captionId}-preview`} className="text-[13px] font-medium">
                Public preview <span className="font-normal text-ink-3 dark:text-zinc-400">(optional)</span>
              </label>
              <span className="font-mono text-[11px] text-ink-3 dark:text-zinc-400">{publicPreview.length}/160</span>
            </div>
            <textarea
              id={`${captionId}-preview`}
              rows={2}
              value={publicPreview}
              maxLength={160}
              onChange={(event) => setPublicPreview(event.target.value)}
              placeholder="What will members discover?"
              aria-describedby={`${captionId}-visibility`}
              className={`${inputClass} mt-1.5 resize-y`}
            />
            <p id={`${captionId}-visibility`} className="mt-1 text-[12px] text-ink-3 dark:text-zinc-400">
              Everyone can read this preview. Your post text stays private.
            </p>
            {membershipsLive === false && (
              <p className="mt-2 text-[13px] text-amber-900 dark:text-amber-200">
                Visitors can’t join yet.{" "}
                <Link to={EARNINGS_ROUTE} target="_blank" rel="noopener" className="font-semibold underline underline-offset-2">
                  Set up payments
                </Link>
              </p>
            )}
          </div>
        )}
        {photos.length > 0 ? !video && (
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <Btn variant="brand" size="sm" onClick={writeCaption} loading={writing} disabled={aiOff || problem || preparing}>
              {!writing && <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />}
              {caption.trim() ? "Write it for me" : "Write a caption"}
            </Btn>
            <span className="text-[12px] text-ink-3 dark:text-zinc-400">
              {aiOff
                ? "Suggestions aren't switched on here yet."
                : aiLeft !== null
                  ? `${aiLeft} AI ${aiLeft === 1 ? "run" : "runs"} left this month`
                  : "Uses one AI run. Your words, if any, guide it."}
            </span>
          </div>
        ) : uploadsEnabled && !mixed && (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            className={cx(
              "mt-3 flex flex-wrap items-center gap-3 rounded-lg border border-dashed p-3",
              dragging ? "border-violetBrand bg-lilac-2/60 dark:bg-violetBrand/20" : "border-dashline dark:border-zinc-700",
            )}
          >
            <Btn variant="soft" size="sm" onClick={() => fileInput.current?.click()}>
              <ImagePlus className="h-4 w-4" aria-hidden="true" />
              {videoEnabled ? "Add photos or videos" : "Add photos"}
            </Btn>
            <span className="text-[12px] text-ink-3 dark:text-zinc-400">{videoEnabled ? `Up to ${MAX_PHOTOS} clips · MP4 posts up to ${MAX_VIDEO_SECONDS}s, 100 MB` : `Optional · up to ${MAX_PHOTOS}`}</span>
          </div>
        )}
        {!photos.length && !mixed && (
          <div className="mt-3">
            <Btn variant="brand" size="sm" disabled={Boolean(saving) || loadingPost} onClick={() => setStudio(true)}>
              <Clapperboard size={16} /> Open thin.ly Studio
            </Btn>
            {studio && (
              <Suspense fallback={<span role="status"> Loading Studio...</span>}>
                <VideoStudio token={token} onClose={() => setStudio(false)}
                  onAttach={videoEnabled && uploadsEnabled ? (file) => {
                    const error = add([file], true);
                    if (error) return error;
                    setAspect("9:16");
                    setSelected(0);
                    setNotice(null);
                    setStudio(false);
                  } : undefined} />
              </Suspense>
            )}
          </div>
        )}
        {tags.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="text-[12px] text-ink-3 dark:text-zinc-400">Tags:</span>
            {tags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => addTag(tag)}
                className="rounded-full bg-lilac-2 px-2.5 py-1 text-[12px] font-medium text-lilac-d transition hover:bg-lilac dark:bg-violetBrand/20 dark:text-violet-200"
              >
                #{tag}
              </button>
            ))}
            <button type="button" onClick={() => tags.forEach(addTag)} className="text-[12px] font-medium text-ink-3 underline dark:text-zinc-400">
              Add all
            </button>
          </div>
        )}
      </EditorSurface>
      <input
        ref={fileInput}
        type="file"
        accept={videoEnabled && photos.length === 0 ? PHOTO_ACCEPT + "," + VIDEO_ACCEPT : PHOTO_ACCEPT}
        multiple
        hidden
        disabled={!uploadsEnabled}
        onChange={(e) => {
          onFiles(e.target.files);
          e.target.value = "";
        }}
      />
      {current && (current.originals || (current.studioExport && previousMix.current)) && (
        <Btn variant="soft" size="sm" disabled={Boolean(saving)} onClick={() => {
          remove(current.key, true);
          if (current.video) setAspect(previousAspect.current);
          if (previousMix.current) {
            setMixed(previousMix.current);
            previousMix.current = undefined;
          }
        }}>
          {current.video ? "Restore original media" : "Restore original photo"}
        </Btn>
      )}
      {suggest && (
        <Suspense fallback={<span role="status">Preparing suggestions...</span>}>
          <MadeForYou key={selection} token={token} photos={photos} selected={selected} mixed={mixed}
            canPost={videoEnabled && uploadsEnabled} disabled={Boolean(saving)} onUse={applySuggestion}
            onDismiss={() => { setDismissed(selection); setMixed(undefined); }} />
        </Suspense>
      )}
      {photos.length > 0 && (
        <Surface className={video ? "!p-3 ring-1 ring-dashline dark:ring-zinc-700" : "p-4 sm:p-5"}>
          <div
            onDragOver={(e) => {
              if (dragFrom === null) e.preventDefault();
            }}
            onDrop={(e) => dragFrom === null && onDrop(e)}
          >
            {current?.video ? (
              <VideoStage
                key={current.key}
                photo={current}
                draft={status === "draft"}
                onRetry={() => retry(current)}
                onRemove={() => { previousMix.current = undefined; remove(current.key); }}
                onDescribe={(text) => setAlt(current.key, text)}
              />
            ) : (
              <>
                {current && <FocalStage photo={current} aspect={aspect} onFocal={(x, y) => setFocal(current.key, x, y)} />}

                <div className="mt-3 flex flex-wrap gap-2" role="list" aria-label="Photos in this post">
                  {photos.map((photo, index) => (
                    <Thumb
                      key={photo.key}
                      photo={photo}
                      index={index}
                      count={photos.length}
                      selected={index === selected}
                      onSelect={() => setSelected(index)}
                      onRemove={() => remove(photo.key)}
                      onMove={(to) => {
                        move(index, to);
                        setSelected(to);
                      }}
                      onDragStart={() => setDragFrom(index)}
                      onDropOn={() => {
                        if (dragFrom !== null) {
                          move(dragFrom, index);
                          setSelected(index);
                        }
                        setDragFrom(null);
                      }}
                    />
                  ))}
                  {uploadsEnabled && photos.length < MAX_PHOTOS && (
                    <button
                      type="button"
                      onClick={() => fileInput.current?.click()}
                      className="flex h-[76px] w-[62px] flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-dashline text-[11px] text-ink-3 transition hover:border-ink/40 dark:border-zinc-700 dark:text-zinc-400"
                    >
                      <ImagePlus className="h-5 w-5" aria-hidden="true" />
                      Add
                    </button>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <span className="text-[12.5px] font-medium text-ink-3 dark:text-zinc-400">Shape</span>
                  {ASPECTS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setAspect(option.value)}
                      aria-pressed={aspect === option.value}
                      className={choiceClass(aspect === option.value)}
                    >
                      {option.label} <span className="opacity-60">{option.value}</span>
                    </button>
                  ))}
                </div>
              </>
            )}

            {current && !current.video && (
              <label className="mt-4 block">
                <span className="flex items-center gap-2 text-[13px] font-medium">
                  {`Describe photo ${selected + 1} for people who can't see it`}
                  {current.altSuggested && (
                    <Pill tone="brand">
                      <Sparkles className="h-3 w-3" aria-hidden="true" /> Suggested
                    </Pill>
                  )}
                </span>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={current.altText}
                  onChange={(e) => setAlt(current.key, e.target.value)}
                  placeholder={photoState(current) === "ready" && !aiOff ? "Writing a description…" : "A person laughing on a beach at sunset"}
                  className={`${inputClass} mt-1.5 resize-none`}
                />
              </label>
            )}
          </div>
        </Surface>
      )}
    </div>
  );

  const support = (
    <>
      <Toggle
        checked={askSupport}
        onChange={setAskSupport}
        title="Ask for support on this post"
        hint="Puts “Support this post” up front in the post. What it brings shows in your numbers."
      />
      <Toggle
        checked={showCount}
        onChange={setShowCount}
        title="Show how many supported after it"
        hint="“12 people supported after this post”, under the caption."
      />
    </>
  );
  const visibility = (
    <WhoSeesIt
      dialog={dialog}
      tiers={tiers}
      audience={audience}
      minTierId={minTierId}
      onChange={(next, tierId) => {
        setAudience(next);
        setMinTierId(tierId);
      }}
    />
  );
  const comments = <WhoCanComment mode={commentsMode} onChange={setCommentsMode} />;
  const actions = (
    <>
      {notice && <p className="mb-2 text-[12.5px] text-ink-3 dark:text-zinc-400">{notice}</p>}
      {showEmptyError && empty && (
        <div className="mb-3">
          <ErrorNote message={videoEnabled ? "Write a post or add a photo or video." : uploadsEnabled ? "Write a post or add a photo." : "Write some text for your post."} />
        </div>
      )}
      {error && (
        <div className="mb-3">
          <ErrorNote message={error.message} upgrade={error.upgrade} />
        </div>
      )}
      {!video && (problem || preparing) && photos.length > 0 && (
        <p className="mb-3 flex items-center gap-1.5 text-[12.5px] text-ink-3 dark:text-zinc-400">
          {problem ? <TriangleAlert className="h-3.5 w-3.5 text-coral-d dark:text-coral" aria-hidden="true" /> : <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
          {photoProblem ?? "Preparing your photos…"}
        </p>
      )}

      {scheduling && !live && (
        <label className="mb-3 block">
          <span className="text-[13px] font-medium">Post it on</span>
          <input
            type="datetime-local"
            value={scheduleAt}
            min={localInputValue(new Date(Date.now() + 5 * 60_000))}
            onChange={(e) => setScheduleAt(e.target.value)}
            className={dialog ? "mt-1 block w-full min-w-0 rounded-lg border border-zinc-300 bg-transparent px-3 py-2 text-base dark:border-zinc-600 dark:[color-scheme:dark]" : `${inputClass} mt-1.5`}
          />
        </label>
      )}
      {scheduling && !live && cap && (
        <p className={cx("mb-3 text-[12.5px]", capped ? "text-coral-d dark:text-coral" : "text-ink-3 dark:text-zinc-400")} role={capped ? "alert" : undefined}>
          {capped
            ? `${capMessage(cap)} Post this one now or save it as a draft, or `
            : `You have ${cap.used} of ${cap.limit} scheduled posts on ${cap.plan}. `}
          <Link to={PLANS_ROUTE} target={dialog ? "_blank" : undefined} rel="noopener" className="font-semibold text-ink underline underline-offset-2 dark:text-zinc-100">
            {capped ? "upgrade to schedule as many as you like" : "Paid plans have no limit"}
          </Link>
          {capped ? "." : null}
        </p>
      )}
      {mixed ? (
        <Btn variant="ghost" onClick={() => setMixed(undefined)}>Discard video draft</Btn>
      ) : <div className={cx("flex flex-wrap items-center gap-2", dialog && "justify-end")}>
        {live ? (
          <Btn onClick={() => save(status)} loading={saving === status} disabled={preparing || problem}>
            Save changes
          </Btn>
        ) : (
          <>
            <Btn
              onClick={() => save(scheduling ? "scheduled" : "published")}
              loading={saving === (scheduling ? "scheduled" : "published")}
              disabled={preparing || problem || (scheduling && capped) || Boolean(saving)}
              className={dialog ? "order-last min-h-11 min-w-24" : ""}
            >
              {scheduling ? "Schedule" : "Post now"}
            </Btn>
            {scheduling ? (
              <Btn variant="ghost" onClick={() => setScheduling(false)} disabled={Boolean(saving)} className={dialog ? "min-h-11" : ""}>
                Back
              </Btn>
            ) : (
              <>
                <Btn
                  variant="soft"
                  onClick={() => setScheduling(true)}
                  disabled={Boolean(saving) || problem}
                  title="Schedule"
                  className={dialog ? "min-h-11 !px-3" : ""}
                >
                  {dialog && <CalendarClock size={17} aria-hidden="true" />}
                  <span className={dialog ? "max-sm:sr-only" : undefined}>Schedule…</span>
                </Btn>
                <Btn
                  variant="ghost"
                  onClick={() => save("draft")}
                  loading={saving === "draft"}
                  disabled={Boolean(saving) || states.includes("uploading") || states.includes("failed")}
                  className={dialog ? "order-first mr-auto min-h-11 !px-2" : ""}
                >
                  {status === "scheduled" ? "Move to drafts" : "Save draft"}
                </Btn>
              </>
            )}
          </>
        )}
        {!editing && !dialog && (
          <Btn variant="ghost" onClick={cancel} className="ml-auto" disabled={Boolean(saving)}>
            Cancel
          </Btn>
        )}
      </div>}
    </>
  );

  if (dialog) {
    const tierName = tiers?.find((tier) => tier.id === minTierId)?.name;
    const audienceLabel = audience === "public" ? "Everyone" : tierName ? `${tierName} and above` : "Members";
    const supportLabel = askSupport ? (showCount ? "On with count" : "On") : showCount ? "Count only" : "Off";
    return (
      <Dialog open onClose={cancel} className="relative z-[110]">
        <DialogBackdrop className="fixed inset-0 bg-ink/45" />
        <div ref={viewportRef} className="fixed inset-x-0 top-0 flex h-dvh items-center justify-center sm:p-5">
          <DialogPanel
            className="tly-ui flex h-full w-full flex-col overflow-hidden bg-white font-sans text-ink shadow-2xl dark:bg-zinc-900 dark:text-zinc-100 sm:h-auto sm:max-h-full sm:max-w-[560px] sm:rounded-2xl"
            aria-busy={Boolean(saving)}
          >
            <header className="relative flex shrink-0 items-center justify-center border-b border-zinc-200 pt-[env(safe-area-inset-top)] dark:border-zinc-700">
              <DialogTitle className="py-4 font-display text-[18px] font-bold leading-6">New post</DialogTitle>
              <button
                type="button"
                onClick={cancel}
                disabled={Boolean(saving)}
                aria-label="Cancel"
                title="Cancel"
                className="absolute right-2 grid h-11 w-11 place-items-center rounded-full hover:bg-zinc-100 disabled:opacity-50 dark:hover:bg-white/10"
              >
                <X size={20} aria-hidden="true" />
              </button>
            </header>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 sm:flex-auto sm:px-6">
              <fieldset disabled={Boolean(saving)} className="flex min-h-full min-w-0 flex-col gap-4 pt-5">
                {editor}
                <div className="mt-auto divide-y divide-zinc-100 border-t border-zinc-200 dark:divide-zinc-800 dark:border-zinc-700">
                  <SettingRow icon={audience === "public" ? <Globe size={18} /> : <Lock size={18} />} label="Audience" value={audienceLabel}>
                    {membersOn && visibility}
                  </SettingRow>
                  <SettingRow icon={<MessageCircle size={18} />} label="Comments" value={COMMENT_OPTIONS.find((option) => option.mode === commentsMode)?.label}>
                    {comments}
                  </SettingRow>
                  <SettingRow icon={<Heart size={18} />} label="Support" value={supportLabel}>
                    {support}
                  </SettingRow>
                </div>
              </fieldset>
            </div>
            <footer className="max-h-[60%] shrink-0 overflow-y-auto border-t border-zinc-200 px-4 pb-[max(0.875rem,env(safe-area-inset-bottom))] pt-3.5 dark:border-zinc-700 sm:px-6 [&_[role=alert]]:text-red-900 dark:[&_[role=alert]]:text-coral-2">
              {actions}
            </footer>
            <Modal
              open={confirmDiscard}
              onClose={() => setConfirmDiscard(false)}
              title="Discard this post?"
              layer="z-[120]"
              footer={
                <>
                  <Btn variant="ghost" onClick={() => setConfirmDiscard(false)}>Keep editing</Btn>
                  <Btn variant="danger" onClick={discard}>Discard</Btn>
                </>
              }
            >
              <p className="text-sm">Your changes won't be saved.</p>
            </Modal>
          </DialogPanel>
        </div>
      </Dialog>
    );
  }

  return (
    <div className="tly-ui min-h-full bg-canvas font-sans text-ink dark:bg-zinc-950 dark:text-zinc-100">
      <div className="mx-auto w-full max-w-[1200px] px-4 pb-16 pt-2 sm:px-7">
        <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <Link to={myPage} className="mb-2 inline-flex items-center gap-1 text-[13px] text-ink-3 hover:text-ink dark:text-zinc-400">
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Your page
            </Link>
            <h1 className="font-display text-[32px] font-bold leading-[1.05] tracking-[-0.03em]">
              {editingId ? "Edit post" : "New post"}
            </h1>
          </div>
          {editing?.status && editing.status !== "draft" && (
            <Pill tone={editing.status === "published" ? "good" : editing.status === "scheduled" ? "info" : "neutral"} dot>
              {editing.status === "published" ? "Posted" : editing.status === "scheduled" ? "Scheduled" : "Archived"}
            </Pill>
          )}
        </header>

        {loadingPost ? (
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
            <div className="h-80 animate-pulse rounded-bento bg-black/5 dark:bg-white/5" />
            <div className="h-96 animate-pulse rounded-bento bg-black/5 dark:bg-white/5" />
          </div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
            {editor}
            <div className="min-w-0 space-y-4">
              <Surface className="space-y-3 p-4 sm:p-5">
                {support}
                {membersOn ? visibility : (
                  <p className="text-[12.5px] text-ink-3 dark:text-zinc-400">Everyone who visits your page can see it.</p>
                )}
                {comments}
              </Surface>
              <Surface className="p-4 sm:p-5">{actions}</Surface>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function SettingRow({ icon, label, value, children }: { icon: ReactNode; label: string; value?: string; children: ReactNode }) {
  const row = (
    <>
      <span className="shrink-0" aria-hidden="true">{icon}</span>
      <span className="font-medium">{label}</span>
      <span className="ml-auto min-w-0 truncate text-ink-3 dark:text-zinc-400" title={value}>{value}</span>
    </>
  );
  const rowClass = "flex min-h-12 items-center gap-3 text-[14px]";
  if (!children) return <div className={rowClass}>{row}</div>;
  return (
    <details className="group">
      <summary className={cx(rowClass, "cursor-pointer list-none hover:text-ink-2 dark:hover:text-white [&::-webkit-details-marker]:hidden")}>
        {row}
        <ChevronDown size={16} className="shrink-0 text-ink-3 transition-transform group-open:rotate-180 dark:text-zinc-400" aria-hidden="true" />
      </summary>
      <div className="space-y-3 pb-4 [&_fieldset]:border-0 [&_fieldset]:pt-0">
        {children}
      </div>
    </details>
  );
}

// The selected photo, whole, with its focal point: tap where the eye should
// go. Beside it, how it will look in the grid (4:5) and in the post.
function FocalStage({ photo, aspect, onFocal }: { photo: ComposerPhoto; aspect: PostAspect; onFocal: (x: number, y: number) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const src = photoSrc(photo, "w1080");
  const state = photoState(photo);
  const fx = photo.media?.focal_x ?? 0.5;
  const fy = photo.media?.focal_y ?? 0.5;
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const ratio = ASPECTS.find((a) => a.value === aspect)?.ratio ?? "4 / 5";
  const position = `${Math.round(fx * 100)}% ${Math.round(fy * 100)}%`;

  // Where the photo sits inside the box (object-fit: contain), to turn a
  // click into a point on the photo.
  const frame = useMemo(() => {
    const el = box.current;
    if (!el || !natural) return null;
    const bw = el.clientWidth;
    const bh = el.clientHeight;
    const scale = Math.min(bw / natural.w, bh / natural.h);
    const w = natural.w * scale;
    const h = natural.h * scale;
    return { left: (bw - w) / 2, top: (bh - h) / 2, w, h };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [natural, photo.key]);

  const onClick = (event: MouseEvent<HTMLDivElement>) => {
    if (state !== "ready" || !frame || !box.current) return;
    const rect = box.current.getBoundingClientRect();
    const x = (event.clientX - rect.left - frame.left) / frame.w;
    const y = (event.clientY - rect.top - frame.top) / frame.h;
    if (x < 0 || x > 1 || y < 0 || y > 1) return;
    onFocal(Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000);
  };

  return (
    <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_120px]">
      <div
        ref={box}
        onClick={onClick}
        className={cx(
          "relative flex aspect-[4/5] max-h-[520px] w-full items-center justify-center overflow-hidden rounded-2xl bg-black/[0.04] dark:bg-white/5 sm:aspect-[5/4]",
          state === "ready" && "cursor-crosshair",
        )}
        title={state === "ready" ? "Tap the part that matters most — it stays in view" : undefined}
      >
        {src ? (
          <img
            src={src}
            alt={photo.altText || "Photo being added"}
            className="max-h-full max-w-full object-contain"
            onLoad={(e) => setNatural({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
          />
        ) : (
          <Loader2 className="h-6 w-6 animate-spin text-ink-3 dark:text-zinc-400" aria-hidden="true" />
        )}
        {state === "ready" && frame && (
          <span
            className="pointer-events-none absolute h-7 w-7 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white shadow-[0_0_0_2px_rgba(0,0,0,0.35)]"
            style={{ left: frame.left + fx * frame.w, top: frame.top + fy * frame.h }}
            aria-hidden="true"
          />
        )}
        {state !== "ready" && (
          <div className="absolute inset-x-3 bottom-3 rounded-xl bg-black/60 px-3 py-2 text-[12.5px] text-white">
            {state === "uploading" && `Uploading… ${Math.round(photo.progress * 100)}%`}
            {state === "preparing" && "Making it upright and removing location data…"}
            {state === "held" && "This photo is waiting for a review."}
            {state === "failed" && (photo.error || "This photo couldn't be used.")}
          </div>
        )}
      </div>
      <div className="flex gap-3 sm:flex-col">
        <figure className="w-[96px] sm:w-full">
          <div className="aspect-[4/5] overflow-hidden rounded-lg bg-black/5" style={{ background: photo.media?.dominant_color ?? undefined }}>
            {src && <img src={src} alt="" className="h-full w-full object-cover" style={{ objectPosition: position }} />}
          </div>
          <figcaption className="mt-1 text-[11px] text-ink-3 dark:text-zinc-400">In your grid</figcaption>
        </figure>
        <figure className="w-[96px] sm:w-full">
          <div className="overflow-hidden rounded-lg bg-black/5" style={{ aspectRatio: ratio, background: photo.media?.dominant_color ?? undefined }}>
            {src && <img src={src} alt="" className="h-full w-full object-cover" style={{ objectPosition: position }} />}
          </div>
          <figcaption className="mt-1 text-[11px] text-ink-3 dark:text-zinc-400">In the post</figcaption>
        </figure>
      </div>
    </div>
  );
}

function Thumb({
  photo,
  index,
  count,
  selected,
  onSelect,
  onRemove,
  onMove,
  onDragStart,
  onDropOn,
}: {
  photo: ComposerPhoto;
  index: number;
  count: number;
  selected: boolean;
  onSelect: () => void;
  onRemove: () => void;
  onMove: (to: number) => void;
  onDragStart: () => void;
  onDropOn: () => void;
}) {
  const state = photoState(photo);
  const src = photoSrc(photo, "w320");
  return (
    <div
      role="listitem"
      draggable
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = "move";
        onDragStart();
      }}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onDropOn();
      }}
      className={cx(
        "group relative h-[76px] w-[62px] overflow-hidden rounded-xl ring-2 transition",
        selected ? "ring-ink dark:ring-zinc-100" : "ring-transparent",
      )}
    >
      <button type="button" onClick={onSelect} className="block h-full w-full" aria-label={`Photo ${index + 1} of ${count}${selected ? ", selected" : ""}`}>
        {src ? <img src={src} alt="" className="h-full w-full object-cover" /> : <span className="block h-full w-full bg-black/5" />}
      </button>
      {state !== "ready" && (
        <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/35 text-white">
          {state === "failed" || state === "held" ? <TriangleAlert className="h-4 w-4" /> : <Loader2 className="h-4 w-4 animate-spin" />}
        </span>
      )}
      {state === "ready" && !photo.altText && (
        <span className="pointer-events-none absolute bottom-1 left-1 rounded bg-black/60 px-1 text-[9px] font-semibold text-white">ALT</span>
      )}
      <button
        type="button"
        onClick={onRemove}
        className="absolute right-0.5 top-0.5 rounded-full bg-black/60 p-1 text-white"
        aria-label={`Remove photo ${index + 1}`}
      >
        <Trash2 className="h-3 w-3" />
      </button>
      {selected && count > 1 && (
        <span className="absolute inset-x-0 bottom-0 flex justify-between">
          <button type="button" disabled={index === 0} onClick={() => onMove(index - 1)} className="bg-black/50 p-0.5 text-white disabled:opacity-0" aria-label="Move earlier">
            <ArrowLeft className="h-3 w-3" />
          </button>
          <button type="button" disabled={index === count - 1} onClick={() => onMove(index + 1)} className="bg-black/50 p-0.5 text-white disabled:opacity-0" aria-label="Move later">
            <ArrowRight className="h-3 w-3" />
          </button>
        </span>
      )}
    </div>
  );
}

function Toggle({ checked, onChange, title, hint }: { checked: boolean; onChange: (value: boolean) => void; title: string; hint: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-3">
      <input type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span
        aria-hidden="true"
        className="mt-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full bg-black/15 p-0.5 transition peer-checked:bg-ink peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-violetBrand dark:bg-white/15 dark:peer-checked:bg-zinc-100"
      >
        <span className={cx("h-4 w-4 rounded-full bg-white shadow transition dark:bg-zinc-900", checked && "translate-x-4")} />
      </span>
      <span>
        <span className="block text-[13.5px] font-medium">{title}</span>
        <span className="block text-[12.5px] text-ink-3 dark:text-zinc-400">{hint}</span>
      </span>
    </label>
  );
}

function choiceClass(selected: boolean) {
  return cx(
    "rounded-full px-3 py-1.5 text-[12.5px] font-medium transition",
    selected
      ? "bg-ink text-white dark:bg-zinc-100 dark:text-zinc-900"
      : "bg-black/[0.04] text-ink-2 hover:bg-black/[0.08] dark:bg-white/5 dark:text-zinc-300 dark:hover:bg-white/10",
  );
}

// "Who sees it" (CREATOR_PAGES.md §2, phase 3). Members-only posts show
// everyone else a blurred preview and the way to join; members get an email
// when one goes out. A tier "and above" opens to that tier and pricier ones.
function WhoSeesIt({
  dialog,
  tiers,
  audience,
  minTierId,
  onChange,
}: {
  dialog: boolean;
  tiers: StudioTier[] | null;
  audience: "public" | "members";
  minTierId: number | null;
  onChange: (audience: "public" | "members", minTierId: number | null) => void;
}) {
  const active = (tiers ?? []).filter((tier) => tier.active).sort((a, b) => a.monthly_cents - b.monthly_cents);
  // A post kept for a tier that has since been retired still says so.
  const retired = minTierId !== null && !active.some((tier) => tier.id === minTierId) ? tiers?.find((tier) => tier.id === minTierId) : undefined;
  const options: { key: string; label: string; audience: "public" | "members"; tierId: number | null }[] = [
    { key: "public", label: "Everyone", audience: "public", tierId: null },
    { key: "members", label: "All members", audience: "members", tierId: null },
    ...[...active, ...(retired ? [retired] : [])].map((tier) => ({
      key: `tier-${tier.id}`,
      label: tier.active ? `${tier.name} and above` : `${tier.name} and above (retired)`,
      audience: "members" as const,
      tierId: tier.id,
    })),
  ];
  const chosen = (option: (typeof options)[number]) => option.audience === audience && (audience === "public" || option.tierId === minTierId);
  const tier = minTierId !== null ? tiers?.find((t) => t.id === minTierId) : undefined;

  return (
    <fieldset className="border-t border-dashline pt-3 dark:border-zinc-800">
      <legend className="sr-only">Who sees it</legend>
      <div aria-hidden="true" className="mb-2 text-[13.5px] font-medium">
        Who sees it
      </div>
      {tiers === null ? (
        <div className="h-8 w-48 animate-pulse rounded-full bg-black/5 dark:bg-white/5" />
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {options.map((option) => (
            <button
              key={option.key}
              type="button"
              aria-pressed={chosen(option)}
              onClick={() => onChange(option.audience, option.tierId)}
              className={choiceClass(chosen(option))}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}
      <p className="mt-2 text-[12.5px] text-ink-3 dark:text-zinc-400">
        {audience === "public"
          ? "Everyone who visits your page can see it."
          : tier
            ? `Members of ${tier.name} (${moneyPer(tier.price_cents, tier.currency, tier.interval)}) and higher tiers see the full post. Members get an email when it's posted.`
            : "Every member sees the full post. Members get an email when it's posted."}
      </p>
      {tiers !== null && active.length === 0 && (
        <p className="mt-1.5 text-[12.5px] text-ink-3 dark:text-zinc-400">
          No tiers yet. Monthly support counts as membership.{" "}
          <Link
            target={dialog ? "_blank" : undefined}
            rel="noopener"
            to={getCachedUser()?.handle ? `${profilePath(getCachedUser()!.handle!)}#members` : DASHBOARD_ROUTE}
            className="font-medium text-ink underline underline-offset-2 dark:text-zinc-100"
          >
            Set up tiers
          </Link>
        </p>
      )}
    </fieldset>
  );
}

// "Who can comment" (CREATOR_PAGES.md §2, phase 4). Comments show straight
// away; you can remove any of them, or block whoever wrote one.
const COMMENT_OPTIONS: { mode: CommentsMode; label: string; hint: string }[] = [
  { mode: "everyone", label: "Everyone", hint: "Anyone signed in to thin.ly can comment and reply." },
  { mode: "supporters", label: "Supporters and members", hint: "Only people who have supported you or are members can comment." },
  { mode: "off", label: "Off", hint: "Nobody can comment. Comments already there stay hidden until you turn them back on." },
];

function WhoCanComment({ mode, onChange }: { mode: CommentsMode; onChange: (mode: CommentsMode) => void }) {
  const chosen = COMMENT_OPTIONS.find((option) => option.mode === mode) ?? COMMENT_OPTIONS[0];
  return (
    <fieldset className="border-t border-dashline pt-3 dark:border-zinc-800">
      <legend className="sr-only">Who can comment</legend>
      <div aria-hidden="true" className="mb-2 text-[13.5px] font-medium">
        Who can comment
      </div>
      <div className="flex flex-wrap gap-1.5">
        {COMMENT_OPTIONS.map((option) => (
          <button
            key={option.mode}
            type="button"
            aria-pressed={option.mode === mode}
            onClick={() => onChange(option.mode)}
            className={choiceClass(option.mode === mode)}
          >
            {option.label}
          </button>
        ))}
      </div>
      <p className="mt-2 text-[12.5px] text-ink-3 dark:text-zinc-400">{chosen.hint}</p>
    </fieldset>
  );
}
