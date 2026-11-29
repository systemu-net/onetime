// The wide photo across the top of a creator's page, LinkedIn-style: the
// profile photo sits on its lower edge (PublicProfile). Without a photo, a
// calm wash of the page's own colour. The owner's controls go on top of it
// (owner/CoverEdit.tsx).
import type { PageCoverPhoto } from "@/types/posts";
import type { ReactNode } from "react";
import type { CoverPosition } from "./coverPosition";

const percent = (value: number) => `${Math.round(Math.min(1, Math.max(0, value)) * 1000) / 10}%`;

export default function ProfileCover({
  photo,
  position,
  children,
}: {
  photo?: PageCoverPhoto | null;
  /** Where the photo sits; its saved focal point when not given. */
  position?: CoverPosition | null;
  /** The owner's controls, over the photo. */
  children?: ReactNode;
}) {
  const x = position?.x ?? photo?.focal_x ?? 0.5;
  const y = position?.y ?? photo?.focal_y ?? 0.5;
  return (
    <div className={`tlp-banner${photo ? "" : " tlp-banner--wash"}`} style={photo?.color ? { backgroundColor: photo.color } : undefined}>
      {photo ? (
        <img
          className="tlp-banner-img"
          src={photo.src}
          srcSet={photo.srcset ?? undefined}
          sizes="(min-width: 1240px) 1240px, 100vw"
          alt=""
          decoding="async"
          draggable={false}
          style={{
            objectPosition: `${percent(x)} ${percent(y)}`,
            backgroundImage: photo.placeholder ? `url("${photo.placeholder}")` : undefined,
            backgroundPosition: `${percent(x)} ${percent(y)}`,
          }}
        />
      ) : (
        <span className="tlp-banner-glow" aria-hidden />
      )}
      {children}
    </div>
  );
}
