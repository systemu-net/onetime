import { deleteProfilePhoto, getProfilePhotos, type ProfilePhoto } from "@/apis/profile";
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from "@headlessui/react";
import { ChevronLeft, ChevronRight, Loader2, Trash2, X, ZoomIn, ZoomOut } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import "./profilePhotos.css";

const timestamp = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

type Props = {
  name: string;
  handle: string;
  avatar: string | null;
  token?: string;
  owner: boolean;
  preview?: boolean;
  onClose: () => void;
};

export default function ProfilePhotoViewer({ name, handle, avatar, token, owner, preview = false, onClose }: Props) {
  const [photos, setPhotos] = useState<ProfilePhoto[]>(() => avatar ? [{ id: null, url: avatar, uploaded_at: null }] : []);
  const [index, setIndex] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(false);
  const selected = useRef<HTMLButtonElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const photo = photos[index];
  const multiple = photos.length > 1;

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    getProfilePhotos(handle, token, preview, signal)
      .then((items) => {
        if (signal.aborted) return;
        setPhotos(items);
        setIndex((i) => Math.min(i, Math.max(0, items.length - 1)));
      })
      .catch(() => { if (!signal.aborted) setFailed(true); })
      .finally(() => { if (!signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [handle, token, preview, retry]);

  useEffect(() => {
    selected.current?.scrollIntoView({ inline: "nearest", block: "nearest" });
  }, [index, photos]);

  function goTo(next: number) {
    if (deleting || next < 0 || next >= photos.length) return;
    setIndex(next);
    setZoom(1);
    setDeleteError(false);
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    switch (event.key) {
      case "ArrowLeft": goTo(index - 1); break;
      case "ArrowRight": goTo(index + 1); break;
      case "Home": goTo(0); break;
      case "End": goTo(photos.length - 1); break;
      case "+": case "=": setZoom(Math.min(3, zoom + 0.5)); break;
      case "-": setZoom(Math.max(1, zoom - 0.5)); break;
      case "0": setZoom(1); break;
      default: return;
    }
    event.preventDefault();
  }

  async function remove() {
    if (!token || !owner || photo.id === null || deleting) return;
    if (!window.confirm("Permanently delete this photo from your profile history?")) return;
    setDeleting(true);
    setDeleteError(false);
    try {
      await deleteProfilePhoto(token, photo.id);
      setPhotos(photos.filter((item) => item.id !== photo.id));
      setIndex(Math.max(0, index - 1));
      setZoom(1);
    } catch {
      setDeleteError(true);
    } finally {
      setDeleting(false);
    }
  }

  function refresh() {
    setFailed(false);
    setLoading(true);
    setRetry(retry + 1);
  }

  return (
    <Dialog open onClose={onClose} className="photo-viewer" onKeyDown={onKeyDown}>
      <DialogBackdrop className="photo-viewer-backdrop" />
      <DialogPanel className="photo-viewer-panel" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
        <header className="photo-viewer-top">
          {avatar && <img src={avatar} alt="" />}
          <div className="photo-viewer-meta" aria-live="polite" aria-atomic="true">
            <DialogTitle aria-label={`${name} profile photos`}>{name}</DialogTitle>
            <div>
              <span>Profile photo{!loading && multiple && ` · ${index + 1} of ${photos.length}`}</span>
              {photo?.uploaded_at && <time dateTime={photo.uploaded_at}>{timestamp.format(new Date(photo.uploaded_at))}</time>}
            </div>
          </div>
          <div className="photo-viewer-tools">
            {owner && photo?.id != null && (
              <button type="button" aria-label="Delete previous photo" title="Delete previous photo" disabled={deleting || loading} onClick={remove}>
                {deleting ? <Loader2 className="animate-spin" /> : <Trash2 />}
              </button>
            )}
            <button type="button" aria-label="Zoom out" title="Zoom out" disabled={!photo || zoom === 1} onClick={() => setZoom(zoom - 0.5)}><ZoomOut /></button>
            <button type="button" aria-label="Zoom in" title="Zoom in" disabled={!photo || zoom === 3} onClick={() => setZoom(zoom + 0.5)}><ZoomIn /></button>
            <button type="button" aria-label="Close photo viewer" title="Close" data-autofocus onClick={onClose}><X /></button>
          </div>
        </header>
        <div
          className="photo-viewer-stage"
          onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
          onTouchStart={({ touches }) => {
            touch.current = touches.length === 1 && zoom === 1 ? { x: touches[0].clientX, y: touches[0].clientY } : null;
          }}
          onTouchCancel={() => { touch.current = null; }}
          onTouchEnd={({ changedTouches }) => {
            const start = touch.current;
            touch.current = null;
            if (!start) return;
            const dx = changedTouches[0].clientX - start.x;
            const dy = changedTouches[0].clientY - start.y;
            if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy)) goTo(index + (dx < 0 ? 1 : -1));
          }}
        >
          {photo ? (
            <PhotoSlide key={`${photo.url}:${retry}`} url={photo.url} alt={`${name}, profile photo ${index + 1}`}
              zoom={zoom} onZoom={() => setZoom(zoom === 1 ? 2 : 1)} onRetry={refresh} />
          ) : loading ? <Loader2 className="animate-spin" aria-label="Loading photos" /> : !failed && <p>No profile photos yet.</p>}
          {multiple && (
            <>
              <button type="button" className="photo-viewer-prev" title="Previous photo" aria-label="Previous photo" disabled={deleting || index === 0} onClick={() => goTo(index - 1)}><ChevronLeft /></button>
              <button type="button" className="photo-viewer-next" title="Next photo" aria-label="Next photo" disabled={deleting || index === photos.length - 1} onClick={() => goTo(index + 1)}><ChevronRight /></button>
            </>
          )}
        </div>
        <footer className="photo-viewer-bottom">
          {failed && <button type="button" onClick={refresh}>Photo history unavailable. Try again</button>}
          {deleteError && <span role="alert">Could not delete this photo. Try again.</span>}
          {multiple && (
            <nav aria-label="Profile photos">
              {photos.map((item, i) => (
                <button key={item.id ?? "current"} type="button" ref={i === index ? selected : null}
                  aria-label={`View photo ${i + 1}`} aria-current={i === index ? "true" : undefined}
                  onClick={() => goTo(i)} disabled={deleting}>
                  <img src={item.url} alt="" loading="lazy" />
                </button>
              ))}
            </nav>
          )}
        </footer>
      </DialogPanel>
    </Dialog>
  );
}

function PhotoSlide({ url, alt, zoom, onZoom, onRetry }: {
  url: string; alt: string; zoom: number; onZoom: () => void; onRetry: () => void;
}) {
  const [broken, setBroken] = useState(false);
  const pane = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  useEffect(() => {
    const el = pane.current;
    if (!el) return;
    if (zoom > 1) el.focus({ preventScroll: true });
    el.scrollTo((el.scrollWidth - el.clientWidth) / 2, (el.scrollHeight - el.clientHeight) / 2);
  }, [zoom]);

  if (broken) return <button type="button" onClick={onRetry}>Photo unavailable. Try again</button>;
  return (
    <div ref={pane} className="photo-viewer-image" data-zoomed={zoom > 1}
      tabIndex={zoom > 1 ? 0 : -1}
      role={zoom > 1 ? "region" : undefined}
      aria-label={zoom > 1 ? `Zoomed photo, ${zoom * 100}%` : undefined}
      onKeyDown={(event) => {
        // Leave scrolling to the browser without also navigating the carousel.
        if (zoom > 1 && ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End", "PageUp", "PageDown"].includes(event.key)) {
          event.stopPropagation();
        }
      }}
      onDoubleClick={onZoom}
      onPointerDown={(event) => {
        if (zoom === 1 || event.pointerType !== "mouse") return;
        const el = event.currentTarget;
        el.setPointerCapture(event.pointerId);
        drag.current = { x: event.clientX + el.scrollLeft, y: event.clientY + el.scrollTop };
      }}
      onPointerMove={(event) => {
        if (!drag.current) return;
        event.currentTarget.scrollTo(drag.current.x - event.clientX, drag.current.y - event.clientY);
      }}
      onLostPointerCapture={() => { drag.current = null; }}
    >
      <img src={url} alt={alt} draggable={false} onError={() => setBroken(true)}
        style={{ width: `${zoom * 100}%`, height: `${zoom * 100}%` }} />
    </div>
  );
}
