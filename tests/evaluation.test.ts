import { describe, expect, it } from 'vitest'
import { BALANCED_THRESHOLD_CP } from '../src/config.ts'
import {
  classify,
  describeEvaluation,
  formatEvaluation,
  toWhitePerspective,
  whiteShare,
} from '../src/lib/evaluation.ts'

const cp = (value: number) => ({ type: 'cp' as const, value })
const mate = (value: number) => ({ type: 'mate' as const, value })

describe('classify', () => {
  it('uses the threshold 50', () => expect(BALANCED_THRESHOLD_CP).toBe(50))

  it.each([
    [cp(0), 'equal'],
    [cp(50), 'equal'],
    [cp(-50), 'equal'],
    [cp(51), 'white'],
    [cp(-51), 'black'],
    [mate(1), 'white'],
    [mate(-1), 'black'],
    [mate(30), 'white'],
  ])('%o gives %s', (evaluation, expected) => expect(classify(evaluation)).toBe(expected))
})

describe('toWhitePerspective', () => {
  it('keeps values when White is to move', () => {
    expect(toWhitePerspective(cp(35), 'w')).toEqual(cp(35))
    expect(toWhitePerspective(mate(-2), 'w')).toEqual(mate(-2))
  })
  it('flips the sign when Black is to move', () => {
    expect(toWhitePerspective(cp(35), 'b')).toEqual(cp(-35))
    expect(toWhitePerspective(mate(-2), 'b')).toEqual(mate(2))
  })
  it('does not produce -0', () => expect(toWhitePerspective(cp(0), 'b').value).toBe(0))
})

describe('display', () => {
  it('formats the short and long form', () => {
    expect(formatEvaluation(cp(30))).toBe('+0.30')
    expect(formatEvaluation(cp(-125))).toBe('−1.25')
    expect(formatEvaluation(cp(0))).toBe('0.00')
    expect(formatEvaluation(mate(-3))).toBe('#-3')
    expect(describeEvaluation(mate(-3))).toBe('Mate in 3 for Black')
  })
  it('computes White\'s share', () => {
    expect(whiteShare(cp(0))).toBe(50)
    expect(whiteShare(cp(200)) + whiteShare(cp(-200))).toBeCloseTo(100)
    expect(whiteShare(mate(4))).toBe(100)
    expect(whiteShare(mate(-4))).toBe(0)
  })
})
