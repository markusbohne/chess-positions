import { describe, expect, it } from 'vitest'
import { parseBestMove, parseInfo } from '../src/lib/uci.ts'

describe('parseInfo', () => {
  it('parses a real Stockfish 19 line', () => {
    expect(
      parseInfo(
        'info depth 9 seldepth 16 multipv 2 score cp -34 nodes 78783 nps 620338 hashfull 23 time 127 pv g8f6 e1g1 f6e4',
      ),
    ).toEqual({
      depth: 9,
      multipv: 2,
      score: { type: 'cp', value: -34 },
      isBound: false,
      pv: ['g8f6', 'e1g1', 'f6e4'],
    })
  })
  it('parses mate scores and defaults to the first line without multipv', () => {
    expect(parseInfo('info depth 3 score mate -2 pv a7a8q')).toMatchObject({
      multipv: 1,
      score: { type: 'mate', value: -2 },
      pv: ['a7a8q'],
    })
  })
  it('detects bounds', () => {
    expect(parseInfo('info depth 8 multipv 1 score cp 20 lowerbound nodes 5 pv e2e4')?.isBound).toBe(
      true,
    )
  })
  it.each([
    'info string score cp 10 depth 3 pv',
    'info depth 5 currmove e2e4 currmovenumber 1',
    'info depth 0 score mate 0',
    'info depth 5 score cp x pv e2e4',
    'bestmove e2e4',
    '',
  ])('ignores %j', (line) => expect(parseInfo(line)).toBeNull())
})

describe('parseBestMove', () => {
  it('tells a move, no move and other lines apart', () => {
    expect(parseBestMove('bestmove e7e8q ponder a1a2')).toBe('e7e8q')
    expect(parseBestMove('bestmove (none)')).toBeNull()
    expect(parseBestMove('info depth 1')).toBeUndefined()
  })
})
