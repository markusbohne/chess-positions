import { describe, expect, it } from 'vitest'
import { getMaterial } from '../src/lib/material.ts'

const NOTHING = { pieces: [], lead: 0 }

describe('getMaterial', () => {
  it('is empty for equal material', () => {
    expect(getMaterial('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1')).toEqual({
      white: NOTHING,
      black: NOTHING,
    })
  })
  it('shows a surplus for both sides but a lead only for one', () => {
    // White has a rook, Black has a bishop and a pawn more.
    expect(getMaterial('4k3/pp4b1/8/8/8/8/P7/R3K3 b - - 0 1')).toEqual({
      white: { pieces: [{ type: 'r', count: 1 }], lead: 1 },
      black: { pieces: [{ type: 'b', count: 1 }, { type: 'p', count: 1 }], lead: 0 },
    })
  })
  it('has no lead for different pieces of equal value', () => {
    const { white, black } = getMaterial('4k1n1/8/8/8/8/8/8/4KB2 w - - 0 1')
    expect([white.lead, black.lead]).toEqual([0, 0])
    expect(white.pieces).toEqual([{ type: 'b', count: 1 }])
    expect(black.pieces).toEqual([{ type: 'n', count: 1 }])
  })
  it('counts promoted pieces and ignores the letters after the board', () => {
    expect(getMaterial('4k3/8/8/8/8/8/8/QQ2K3 b - - 0 1').white).toEqual({
      pieces: [{ type: 'q', count: 2 }],
      lead: 18,
    })
  })
})
