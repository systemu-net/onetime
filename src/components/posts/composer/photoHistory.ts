import type { ComposerPhoto } from "./usePhotoUploads";

export type PhotoChange = Partial<ComposerPhoto> | ((photo: ComposerPhoto) => Partial<ComposerPhoto>);

export function altChange(altText: string, suggested: boolean) {
  return (photo: ComposerPhoto) => suggested && photo.altText && !photo.altSuggested
    ? {}
    : { altText, altSuggested: suggested };
}

export function withOriginals(list: ComposerPhoto[]): ComposerPhoto[] {
  return list.flatMap(photo => photo.originals ? [photo, ...withOriginals(photo.originals)] : [photo]);
}

// A description can arrive after a photo became a look, then part of a video.
// Keep updates on the matching photo, not its visible replacement.
export function patchPhotos(list: ComposerPhoto[], key: string, change: PhotoChange): ComposerPhoto[] {
  for (const [i, photo] of list.entries()) {
    let updated: ComposerPhoto;
    if (photo.key === key) {
      updated = { ...photo, ...(typeof change === "function" ? change(photo) : change) };
    } else if (photo.originals) {
      const originals = patchPhotos(photo.originals, key, change);
      if (originals === photo.originals) continue;
      updated = { ...photo, originals };
    } else {
      continue;
    }
    const next = list.slice();
    next[i] = updated;
    return next;
  }
  return list;
}
