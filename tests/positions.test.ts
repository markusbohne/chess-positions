import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { formatDate } from '../src/lib/game.ts'
import { findDuplicatePositions, findIdGaps, parsePositions } from '../src/lib/positions.ts'

const valid = {
  id: 0,
  fen: 'r1bqkbnr/pppp1ppp/2n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3',
  game: { white: { name: 'A', title: 'GM', elo: 2600 }, event: 'E', date: '2026-01-18', result: '1-0' },
  eval: { type: 'cp', value: 30 },
  bestMoves: ['a7a6'],
}

describe('parsePositions', () => {
  it('accepts the bundled file', () => {
    const data = JSON.parse(readFileSync('public/positions.json', 'utf8'))
    expect(parsePositions(data).errors).toEqual([])
    expect(findIdGaps(data)).toEqual([])
    expect(findDuplicatePositions(data)).toEqual([])
  })
  it('treats bestMoves as optional', () => {
    const { bestMoves: _, ...rest } = valid
    expect(parsePositions([rest]).positions[0]?.bestMoves).toEqual([])
  })
  it.each([
    ['not an object', null],
    ['negative ID', { ...valid, id: -1 }],
    ['missing game', { ...valid, game: undefined }],
    ['game as string', { ...valid, game: 'A – B' }],
    ['empty name', { ...valid, game: { white: { name: ' ' } } }],
    ['elo as string', { ...valid, game: { black: { elo: '2600' } } }],
    ['impossible date', { ...valid, game: { date: '2026-02-31' } }],
    ['open result', { ...valid, game: { result: '*' } }],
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

describe('findDuplicatePositions', () => {
  const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR'
  const AFTER_E4 = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq'
  const find = (...fens: string[]) => findDuplicatePositions(fens.map((fen, id) => ({ id, fen })))

  it('names both entries', () => {
    expect(find(`${START} w KQkq - 0 1`, valid.fen, `${START} w KQkq - 0 1`)).toEqual([
      'Entry 2 (id 2): Same position as entry 0.',
    ])
  })
  it('ignores move counters and unusable en passant squares', () => {
    expect(find(`${START} w KQkq - 0 1`, `${START} w KQkq - 6 4`)).toHaveLength(1)
    expect(find(`${AFTER_E4} e3 0 1`, `${AFTER_E4} - 0 1`)).toHaveLength(1)
  })
  it('keeps positions apart that differ in side to move or castling rights', () => {
    expect(find(`${START} w KQkq - 0 1`, `${START} b KQkq - 0 1`, `${START} w KQ - 0 1`)).toEqual([])
  })
  it('skips invalid entries', () => {
    expect(find('x', 'x')).toEqual([])
    expect(findDuplicatePositions([null, {}])).toEqual([])
  })
})

describe('game details', () => {
  it('are all optional', () => {
    const games = [{}, { white: {} }, { date: '2026' }, { date: '2026-01' }]
    const { errors } = parsePositions(games.map((game, id) => ({ ...valid, id, game })))
    expect(errors).toEqual([])
  })
  it('formats full and partial dates', () => {
    expect(['2026-01-18', '2026-01', '2026'].map(formatDate)).toEqual([
      '18 January 2026',
      'January 2026',
      '2026',
    ])
  })
})
