// The order of the links on a page, as its owner arranges them: pinned
// links first, then the rest, each group in the owner's order. Moving stays
// inside a group and pinning moves a link between them, so the owner's list
// always matches what visitors see. Pure, so it's tested (npm test).

export type OrderedLink = { link_id: number; pinned?: boolean; position: number };

/** Pinned first, then the rest, each by position. */
export function ordered<T extends OrderedLink>(rows: T[]): T[] {
  return [...rows].sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || a.position - b.position);
}

/** Positions 1…n in the order given. */
export function renumber<T extends OrderedLink>(rows: T[]): T[] {
  return rows.map((row, index) => ({ ...row, position: index + 1 }));
}

/** One step up (-1) or down (+1), never across the pinned/unpinned line. */
export function moveLink<T extends OrderedLink>(rows: T[], linkId: number, by: -1 | 1): T[] {
  const list = ordered(rows);
  const index = list.findIndex((row) => row.link_id === linkId);
  const target = index + by;
  if (index < 0 || target < 0 || target >= list.length) return list;
  if (Boolean(list[index].pinned) !== Boolean(list[target].pinned)) return list;
  [list[index], list[target]] = [list[target], list[index]];
  return renumber(list);
}

/** Pin: to the end of the pinned links. Unpin: to the top of the rest. */
export function togglePin<T extends OrderedLink>(rows: T[], linkId: number): T[] {
  const list = ordered(rows);
  const row = list.find((r) => r.link_id === linkId);
  if (!row) return list;
  const others = list.filter((r) => r.link_id !== linkId);
  const pinned = others.filter((r) => r.pinned);
  const rest = others.filter((r) => !r.pinned);
  const changed = { ...row, pinned: !row.pinned };
  return renumber(changed.pinned ? [...pinned, changed, ...rest] : [...pinned, changed, ...rest]);
}

/** Whether a link can move up or down from where it is. */
export function canMove<T extends OrderedLink>(rows: T[], linkId: number, by: -1 | 1): boolean {
  const list = ordered(rows);
  const index = list.findIndex((row) => row.link_id === linkId);
  const target = index + by;
  return index >= 0 && target >= 0 && target < list.length && Boolean(list[index].pinned) === Boolean(list[target].pinned);
}
