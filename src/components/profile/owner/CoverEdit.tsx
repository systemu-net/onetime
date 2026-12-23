// The owner's cover photo, in place on their page: add one, move it within
// the frame, or take it off. It goes up like a post's photo (sizes, blur
// while loading, the safety check) and becomes the cover once it's ready;
// moving it saves the photo's focal point. The page's colour sits beside it,
// since without a photo the cover is a wash of that colour.
import { PHOTO_ACCEPT, removeCoverPhoto, setCoverPhoto, updatePhoto, uploadPhoto } from "@/apis/posts";
import type { PageCoverPhoto } from "@/types/posts";
import { Menu, MenuButton, MenuItem, MenuItems } from "@headlessui/react";
import { Camera, ImagePlus, Loader2, Move, Trash2 } from "lucide-react";
import { type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from "react";
import { canMove, type CoverPosition, dragCover, nudgeCover, type Size } from "../coverPosition";
import ProfileCover from "../ProfileCover";
import { ThemeEdit } from "./HeroEdits";
import { useOwnerPage } from "./ownerContext";

type Busy = { label: string; progress: number | null };
type Drag = { pointer: number; x: number; y: number; start: CoverPosition; frame: Size; photo: Size };

const NOTES = {
  held: "Your cover photo is waiting for a review. Visitors will see it once it's cleared.",
  removed: "That cover photo can't be shown on thin.ly.",
  processing: "Your cover photo is still getting ready.",
} as const;

export default function CoverEdit() {
  const { token, payload, save, patchPayload } = useOwnerPage();
  const photo = payload.cover_photo ?? null;
  const uploadsEnabled = payload.photo_uploads_enabled === true;
  const status = payload.cover_photo_status ?? null;
  const input = useRef<HTMLInputElement>(null);
  const surface = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const [busy, setBusy] = useState<Busy | null>(null);
  // The chosen file, shown while it goes up.
  const [preview, setPreview] = useState<string | null>(null);
  // Where the photo sits while the owner moves it; null when not moving.
  const [moving, setMoving] = useState<CoverPosition | null>(null);
  const isMoving = moving !== null;

  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);
  useEffect(() => {
    if (isMoving) surface.current?.focus({ preventScroll: true });
  }, [isMoving]);

  const banner = () => input.current?.closest<HTMLElement>(".tlp-banner") ?? null;
  const frameSize = (): Size | null => {
    const rect = banner()?.getBoundingClientRect();
    return rect && rect.width > 0 ? { width: rect.width, height: rect.height } : null;
  };
  const photoSize = (cover: PageCoverPhoto | null): Size | null => {
    if (cover?.width && cover.height) return { width: cover.width, height: cover.height };
    const img = banner()?.querySelector<HTMLImageElement>(".tlp-banner-img");
    return img?.naturalWidth ? { width: img.naturalWidth, height: img.naturalHeight } : null;
  };
  const movable = (cover: PageCoverPhoto | null) => {
    const frame = frameSize();
    const size = photoSize(cover);
    return Boolean(frame && size && canMove(frame, size));
  };

  const upload = async (file: File | undefined) => {
    if (input.current) input.current.value = "";
    if (!uploadsEnabled || !file) return;
    setPreview(URL.createObjectURL(file));
    setBusy({ label: "Uploading", progress: 0 });
    try {
      const next = await save(
        "cover photo",
        async () => {
          const media = await uploadPhoto(token, file, {
            onProgress: (fraction) => setBusy({ label: fraction < 1 ? "Uploading" : "Getting it ready", progress: fraction < 1 ? fraction : null }),
          });
          if (media.status === "failed") throw new Error(media.error || "That photo couldn't be read. Try another one.");
          if (media.status !== "ready" && media.status !== "held") throw new Error("Your photo is taking a while to get ready. Try again in a minute.");
          return setCoverPhoto(token, media.id);
        },
        () => void upload(file),
      );
      patchPayload((page) => ({ ...page, ...next }));
      // Straight on to placing it, the way LinkedIn opens its editor.
      if (next.cover_photo && movable(next.cover_photo)) setMoving({ x: next.cover_photo.focal_x, y: next.cover_photo.focal_y });
    } catch {
      // Shown in the owner bar, with Try again.
    } finally {
      setBusy(null);
      setPreview(null);
    }
  };

  const remove = async () => {
    setBusy({ label: "Removing", progress: null });
    try {
      const next = await save("cover photo", () => removeCoverPhoto(token), () => void remove());
      patchPayload((page) => ({ ...page, ...next }));
    } catch {
      // Shown in the owner bar.
    } finally {
      setBusy(null);
    }
  };

  const keepPosition = async (to: CoverPosition, from: PageCoverPhoto) => {
    const mediaId = payload.cover_media_id;
    if (!mediaId) return;
    patchPayload((page) => (page.cover_photo ? { ...page, cover_photo: { ...page.cover_photo, focal_x: to.x, focal_y: to.y } } : page));
    try {
      await save("cover photo", () => updatePhoto(token, mediaId, { focal_x: to.x, focal_y: to.y }), () => void keepPosition(to, from));
    } catch {
      // Back where it was; the owner bar says what happened.
      patchPayload((page) => (page.cover_photo ? { ...page, cover_photo: { ...page.cover_photo, focal_x: from.focal_x, focal_y: from.focal_y } } : page));
    }
  };

  const finishMoving = (keep: boolean) => {
    const to = moving;
    setMoving(null);
    drag.current = null;
    if (keep && to && photo && (to.x !== photo.focal_x || to.y !== photo.focal_y)) void keepPosition(to, photo);
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!moving || event.button !== 0 || (event.target as HTMLElement).closest("button")) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const size = photoSize(photo);
    if (!size) return;
    drag.current = {
      pointer: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      start: moving,
      frame: { width: rect.width, height: rect.height },
      photo: size,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    event.preventDefault();
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const current = drag.current;
    if (!current || current.pointer !== event.pointerId) return;
    setMoving(dragCover(current.start, event.clientX - current.x, event.clientY - current.y, current.frame, current.photo));
  };
  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (drag.current?.pointer === event.pointerId) drag.current = null;
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!moving) return;
    if (event.key === "Escape") {
      event.preventDefault();
      finishMoving(false);
    } else if (event.key === "Enter" && event.target === event.currentTarget) {
      event.preventDefault();
      finishMoving(true);
    } else {
      const next = nudgeCover(moving, event.key, event.shiftKey ? 0.1 : 0.02);
      if (next) {
        event.preventDefault();
        setMoving(next);
      }
    }
  };

  const shown: PageCoverPhoto | null = preview
    ? { src: preview, srcset: null, width: null, height: null, placeholder: null, color: null, focal_x: 0.5, focal_y: 0.5 }
    : photo;
  const note = !photo && status && status !== "ready" ? NOTES[status] : null;

  return (
    <ProfileCover photo={shown} position={moving}>
      <input
        ref={input}
        type="file"
        accept={PHOTO_ACCEPT}
        disabled={!uploadsEnabled}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        data-owner
        onChange={(event) => void upload(event.target.files?.[0])}
      />

      {busy && (
        <div className="tlp-banner-busy" role="status" data-owner>
          <span className="tlp-banner-busy-pill">
            <Loader2 size={16} className="animate-spin" aria-hidden="true" />
            {busy.label}
            {busy.progress !== null ? ` ${Math.round(busy.progress * 100)}%` : "…"}
          </span>
          {busy.progress !== null && <span className="tlp-banner-bar" style={{ width: `${Math.round(busy.progress * 100)}%` }} />}
        </div>
      )}

      {moving && !busy && (
        <div
          ref={surface}
          className="tlp-banner-move"
          role="group"
          tabIndex={0}
          aria-label="Move your cover photo: drag it, or use the arrow keys. Enter saves, Escape cancels."
          data-owner
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onKeyDown={onKeyDown}
        >
          <span className="tlp-banner-hint" aria-hidden="true">
            <Move size={15} /> Drag to move your photo
          </span>
          <div className="tlp-banner-actions">
            <button type="button" className="tlp-banner-btn" onClick={() => finishMoving(false)}>
              Cancel
            </button>
            <button type="button" className="tlp-banner-btn tlp-banner-btn--primary" onClick={() => finishMoving(true)}>
              Save
            </button>
          </div>
        </div>
      )}

      {!busy && !moving && (
        <>
          {note && (
            <p className="tlp-banner-note" data-owner>
              {note}
              {status === "removed" && uploadsEnabled && " Choose another one."}
            </p>
          )}
          <div className="tlp-banner-tools" data-owner>
            {!payload.posts_enabled && <ThemeEdit />}
            {photo || status ? (
              <Menu>
                {/* A render prop, so "Move photo" is decided as the menu opens:
                    it measures the cover, which isn't there on the first render. */}
                {({ open }) => (
                  <>
                    <MenuButton className="tlp-banner-btn" aria-label="Edit cover photo">
                      <Camera size={15} aria-hidden="true" />
                      <span className="tlp-banner-label">Edit cover</span>
                    </MenuButton>
                    <MenuItems anchor="bottom end" className="tlp tly-ui tlp-menu font-sans">
                      {uploadsEnabled && (
                        <MenuItem>
                          <button type="button" className="tlp-menu-item" onClick={() => input.current?.click()}>
                            <ImagePlus size={15} aria-hidden="true" /> Upload a new photo
                          </button>
                        </MenuItem>
                      )}
                      {open && photo && movable(photo) && (
                        <MenuItem>
                          <button type="button" className="tlp-menu-item" onClick={() => setMoving({ x: photo.focal_x, y: photo.focal_y })}>
                            <Move size={15} aria-hidden="true" /> Move photo
                          </button>
                        </MenuItem>
                      )}
                      <MenuItem>
                        <button type="button" className="tlp-menu-item tlp-menu-item--danger" onClick={() => void remove()}>
                          <Trash2 size={15} aria-hidden="true" /> Remove photo
                        </button>
                      </MenuItem>
                    </MenuItems>
                  </>
                )}
              </Menu>
            ) : uploadsEnabled && (
              <button type="button" className="tlp-banner-btn" onClick={() => input.current?.click()} aria-label="Add cover photo">
                <Camera size={15} aria-hidden="true" />
                <span className="tlp-banner-label">Add cover photo</span>
              </button>
            )}
          </div>
        </>
      )}
    </ProfileCover>
  );
}
