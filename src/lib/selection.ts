import type { Position } from './positions.ts'
import type { Progress } from './progress.ts'

/** Random position that is neither answered nor skipped; null when all are done. */
export function pickNextPosition(
  positions: readonly Position[],
  progress: Progress,
  random: () => number = Math.random,
): Position | null {
  const skipped = new Set(progress.skipped)
  const open = positions.filter(({ id }) => !(id in progress.answers) && !skipped.has(id))
  return open[Math.floor(random() * open.length)] ?? null
}
