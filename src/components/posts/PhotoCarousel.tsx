// A post's photos in one frame at the post's selected aspect ratio.
// Swipe on a phone (native scroll snapping), arrows and ←/→ elsewhere. Each
// photo keeps its focal point in frame and shows its blur placeholder while
// the real thing loads, at the size the screen needs (srcset).
import type { PostAspect, ViewerPhoto } from "@/types/posts";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { type KeyboardEvent, useEffect, useRef, useState } from "react";

const RATIO: Record<PostAspect, string> = { "4:5": "4 / 5", "1:1": "1 / 1", "1.91:1": "1.91 / 1", "9:16": "9 / 16" };

export default function PhotoCarousel({
  photos,
  aspect,
  priority = false,
  sizes = "(min-width: 900px) 720px, 100vw",
}: {
  photos: ViewerPhoto[];
  aspect: PostAspect;
  priority?: boolean;
  sizes?: string;
}) {
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const many = photos.length > 1;

  useEffect(() => {
    setIndex(0);
    track.current?.scrollTo({ left: 0 });
  }, [photos]);

  const go = (next: number) => {
    const el = track.current;
    if (!el) return;
    const target = Math.max(0, Math.min(photos.length - 1, next));
    el.scrollTo({ left: target * el.clientWidth, behavior: "smooth" });
  };

  const onScroll = () => {
    const el = track.current;
    if (!el || !el.clientWidth) return;
    setIndex(Math.round(el.scrollLeft / el.clientWidth));
  };

  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!many) return;
    if (event.key === "ArrowRight" && index < photos.length - 1) {
      event.stopPropagation();
      go(index + 1);
    } else if (event.key === "ArrowLeft" && index > 0) {
      event.stopPropagation();
      go(index - 1);
    }
  };

  return (
    <div
      className="tlp-carousel"
      role="group"
      aria-roledescription="carousel"
      aria-label={many ? `${photos.length} photos` : "Photo"}
      onKeyDown={onKey}
    >
      <div className="tlp-carousel-track" ref={track} onScroll={onScroll} tabIndex={many ? 0 : -1}>
        {photos.map((photo, i) => (
          <div
            className="tlp-carousel-slide"
            key={photo.id}
            style={{ aspectRatio: RATIO[aspect] }}
            aria-roledescription="slide"
            aria-label={many ? `${i + 1} of ${photos.length}` : undefined}
          >
            <img
              src={photo.src ?? undefined}
              srcSet={photo.srcset || undefined}
              sizes={sizes}
              alt={photo.alt}
              width={photo.width}
              height={photo.height}
              loading={priority && i === 0 ? "eager" : "lazy"}
              decoding="async"
              {...(priority && i === 0 ? { fetchpriority: "high" } : {})}
              style={{
                objectPosition: `${Math.round(photo.focal_x * 100)}% ${Math.round(photo.focal_y * 100)}%`,
                backgroundColor: photo.color ?? undefined,
                backgroundImage: photo.placeholder ? `url("${photo.placeholder}")` : undefined,
              }}
            />
          </div>
        ))}
      </div>
      {many && (
        <>
          {index > 0 && (
            <button type="button" className="tlp-carousel-arrow tlp-carousel-arrow--prev" onClick={() => go(index - 1)} aria-label="Previous photo">
              <ChevronLeft size={18} />
            </button>
          )}
          {index < photos.length - 1 && (
            <button type="button" className="tlp-carousel-arrow tlp-carousel-arrow--next" onClick={() => go(index + 1)} aria-label="Next photo">
              <ChevronRight size={18} />
            </button>
          )}
          <div className="tlp-carousel-dots" aria-hidden>
            {photos.map((photo, i) => (
              <span key={photo.id} data-on={i === index} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
