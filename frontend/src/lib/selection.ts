/**
 * Tells which photos a shift-click from one tick to another toggles: every
 * one in between, both ends included, that does not already end as the
 * clicked one will. ids are in the order the grid shows them; from is the
 * position ticked before, to the one clicked now.
 */
export function rangeToToggle(
  ids: string[],
  selectedIds: Set<string>,
  from: number,
  to: number,
): string[] {
  // the clicked photo flips, and the whole range follows it
  const picked = !selectedIds.has(ids[to])
  return ids
    .slice(Math.min(from, to), Math.max(from, to) + 1)
    .filter((id) => selectedIds.has(id) !== picked)
}
