import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { findIdGaps, parsePositions } from '../src/lib/positions.ts'

const valid = {
  id: 0,
  fen: 'r1bqkbnr/pppp1ppp/2n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3',
  game: 'test',
  eval: { type: 'cp', value: 30 },
  bestMoves: ['a7a6'],
}

describe('parsePositions', () => {
  it('accepts the bundled file', () => {
    const data = JSON.parse(readFileSync('public/positions.json', 'utf8'))
    expect(parsePositions(data).errors).toEqual([])
    expect(findIdGaps(data)).toEqual([])
  })
  it('treats bestMoves as optional', () => {
    const { bestMoves: _, ...rest } = valid
    expect(parsePositions([rest]).positions[0]?.bestMoves).toEqual([])
  })
  it.each([
    ['not an object', null],
    ['negative ID', { ...valid, id: -1 }],
    ['missing game', { ...valid, game: undefined }],
    ['unknown type', { ...valid, eval: { type: 'pawns', value: 1 } }],
    ['decimal number', { ...valid, eval: { type: 'cp', value: 0.3 } }],
    ['mate in 0', { ...valid, eval: { type: 'mate', value: 0 } }],
    ['broken FEN', { ...valid, fen: 'x' }],
    ['opponent in check', { ...valid, fen: '4k3/8/8/8/8/8/8/4RK2 w - - 0 1', bestMoves: [] }],
    ['illegal move', { ...valid, bestMoves: ['e2e4'] }],
    ['null move', { ...valid, bestMoves: ['--'] }],
    ['too many moves', { ...valid, bestMoves: ['a7a6', 'g8f6', 'd7d6', 'h7h6'] }],
    ['duplicate move', { ...valid, bestMoves: ['a7a6', 'a7a6'] }],
  ])('skips only the invalid entry: %s', (_, entry) => {
    const { positions, errors } = parsePositions([entry, { ...valid, id: 7 }])
    expect(positions.map(({ id }) => id)).toEqual([7])
    expect(errors).toHaveLength(1)
  })
  it('requires the promotion piece', () => {
    const entry = { ...valid, fen: '8/P5k1/8/8/8/8/6K1/8 w - - 0 1' }
    expect(parsePositions([{ ...entry, bestMoves: ['a7a8'] }]).errors).toHaveLength(1)
    expect(parsePositions([{ ...entry, bestMoves: ['a7a8q'] }]).errors).toHaveLength(0)
  })
  it('reports duplicate and non-consecutive IDs', () => {
    expect(parsePositions([valid, valid]).errors[0]).toContain('Duplicate')
    expect(findIdGaps([valid, { ...valid, id: 2 }])).toHaveLength(1)
  })
})
