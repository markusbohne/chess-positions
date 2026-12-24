import { describe, expect, it } from 'vitest'
import type { Position } from '../src/lib/positions.ts'
import { pickNextPosition } from '../src/lib/selection.ts'

const positions = [0, 1, 2, 3].map((id) => ({ id }) as Position)
const progress = { answers: { 0: { answer: 'white' as const, correct: true } }, skipped: [2] }

describe('pickNextPosition', () => {
  it('picks only open positions across the whole random range', () => {
    const picks = [0, 0.49, 0.5, 0.999].map((r) => pickNextPosition(positions, progress, () => r)?.id)
    expect(picks).toEqual([1, 1, 3, 3])
  })
  it('returns null when everything is done', () => {
    expect(pickNextPosition(positions, { ...progress, skipped: [1, 2, 3] })).toBeNull()
    expect(pickNextPosition([], progress)).toBeNull()
  })
})
