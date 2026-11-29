// Where a cover photo sits in its frame. The frame is wide and the photo
// fills it (object-fit: cover), so part of the photo is always cut off; the
// position, 0..1 each way, says which part shows (CSS object-position, and
// the photo's focal point on the server).

export type CoverPosition = { x: number; y: number };
export type Size = { width: number; height: number };

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const round = (value: number) => Math.round(value * 10000) / 10000;

/** How far the photo overhangs the frame each way, in pixels on screen. */
export function overhang(frame: Size, photo: Size): { x: number; y: number } {
  if (frame.width <= 0 || frame.height <= 0 || photo.width <= 0 || photo.height <= 0) return { x: 0, y: 0 };
  const scale = Math.max(frame.width / photo.width, frame.height / photo.height);
  return { x: Math.max(0, photo.width * scale - frame.width), y: Math.max(0, photo.height * scale - frame.height) };
}

/** Whether there's anything to move: a photo exactly the frame's shape has nothing cut off. */
export function canMove(frame: Size, photo: Size): boolean {
  const spare = overhang(frame, photo);
  return spare.x >= 2 || spare.y >= 2;
}

/**
 * The position after dragging the photo by (dx, dy) screen pixels from
 * `start`. Dragging down shows more of the top, so y falls; a direction
 * with nothing cut off doesn't move.
 */
export function dragCover(start: CoverPosition, dx: number, dy: number, frame: Size, photo: Size): CoverPosition {
  const spare = overhang(frame, photo);
  return {
    x: spare.x >= 1 ? round(clamp(start.x - dx / spare.x)) : start.x,
    y: spare.y >= 1 ? round(clamp(start.y - dy / spare.y)) : start.y,
  };
}

/** Arrow keys: a small step, as if dragging the photo that way. */
export function nudgeCover(start: CoverPosition, key: string, step: number): CoverPosition | null {
  switch (key) {
    case "ArrowUp":
      return { ...start, y: round(clamp(start.y + step)) };
    case "ArrowDown":
      return { ...start, y: round(clamp(start.y - step)) };
    case "ArrowLeft":
      return { ...start, x: round(clamp(start.x + step)) };
    case "ArrowRight":
      return { ...start, x: round(clamp(start.x - step)) };
    default:
      return null;
  }
}
