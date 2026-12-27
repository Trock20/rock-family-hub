/**
 * Manual ordering with fractional positions (lowest first). Moving an item only
 * changes that item: it takes a position between its new neighbours.
 */

/** Below this gap, neighbours are too close to split again: renumber the list. */
const MIN_GAP = 1e-6;

/** A position between two neighbours; either side may be missing (start or end of the list). */
export function positionBetween(before: number | undefined, after: number | undefined): number {
  if (before !== undefined && after !== undefined) return (before + after) / 2;
  if (before !== undefined) return before + 1;
  if (after !== undefined) return after - 1;
  return 0;
}

/** A position above everything in the list (for new items at the top). */
export function positionOnTop(positions: number[]): number {
  return positions.length ? Math.min(...positions) - 1 : 0;
}

type Positioned = { id: string; position: number };

/**
 * Where an item should go after dragging it onto another item's place.
 * Returns the new position for the moved item, or a full renumbering (in
 * list order) when the neighbours are too close to split.
 */
export function planMove<T extends Positioned>(
  list: T[],
  activeId: string,
  overId: string,
): { kind: "one"; id: string; position: number } | { kind: "all"; positions: Record<string, number> } | null {
  const from = list.findIndex((i) => i.id === activeId);
  const to = list.findIndex((i) => i.id === overId);
  if (from < 0 || to < 0 || from === to) return null;

  const reordered = [...list];
  const [moved] = reordered.splice(from, 1);
  reordered.splice(to, 0, moved);

  const before = reordered[to - 1]?.position;
  const after = reordered[to + 1]?.position;
  if (before !== undefined && after !== undefined && Math.abs(after - before) < MIN_GAP) {
    return { kind: "all", positions: Object.fromEntries(reordered.map((item, i) => [item.id, i])) };
  }
  return { kind: "one", id: moved.id, position: positionBetween(before, after) };
}
