import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { useAnalysis } from '../src/composables/useAnalysis.ts'
import { findTypedMove, formatLine, getEnding, lineToSan } from '../src/lib/chess.ts'

const RUY = 'r1bqkbnr/pppp1ppp/2n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3'
const PROMOTION = '8/P5k1/8/8/8/6p1/6K1/8 w - - 0 50'

function start(fen: string, ...ucis: string[]) {
  const analysis = useAnalysis()
  analysis.load(fen)
  const play = (uci: string) => analysis.play(findTypedMove(analysis.chess.value, uci)!)
  ucis.forEach(play)
  return { ...analysis, play, sans: () => analysis.moves.value.map((move) => move.san) }
}

describe('useAnalysis', () => {
  it('replaces the following moves when a new move is played mid-list', () => {
    const analysis = start(RUY, 'a7a6', 'b5a4', 'g8f6')
    analysis.goTo(1)
    analysis.play('b5c6')
    expect(analysis.sans()).toEqual(['a6', 'Bxc6'])
    expect(analysis.ply.value).toBe(2)
  })
  it('keeps the list when the same move is repeated', () => {
    const analysis = start(RUY, 'a7a6', 'b5a4')
    analysis.goTo(0)
    analysis.play('a7a6')
    expect(analysis.sans()).toEqual(['a6', 'Ba4'])
    expect(analysis.ply.value).toBe(1)
  })
  it('stays within bounds when navigating', () => {
    const analysis = start(RUY, 'a7a6')
    analysis.goTo(9)
    expect(analysis.ply.value).toBe(1)
    analysis.goTo(-3)
    expect(analysis.fen.value).toBe(analysis.rootFen.value)
  })
  it('offers four moves for a promotion', () => {
    const promotions = start(PROMOTION).movesBetween('a7', 'a8').map((move) => move.promotion)
    expect(promotions.sort()).toEqual(['b', 'n', 'q', 'r'])
  })
})

describe('notation', () => {
  it('formats lines with Black and White to move', () => {
    expect(formatLine(RUY, lineToSan(RUY, ['a7a6', 'b5a4', 'g8f6']))).toBe('3… a6 4. Ba4 Nf6')
    expect(formatLine(PROMOTION, lineToSan(PROMOTION, ['a7a8q']))).toBe('50. a8=Q')
  })
  it('stops at an illegal move', () => {
    expect(lineToSan(RUY, ['a7a6', 'a7a6', 'b5a4'])).toEqual(['a6'])
  })
  it.each([
    [RUY, 'Nf6', 'g8f6'],
    [RUY, 'Sf6', 'g8f6'],
    [RUY, 'G8F6', 'g8f6'],
    [PROMOTION, 'a8=D+', 'a7a8q'],
    ['4k3/8/8/8/8/8/8/4K2R w K - 0 1', '0-0', 'e1g1'],
  ])('understands %s: %s', (fen, input, uci) => {
    expect(findTypedMove(new Chess(fen), input)?.lan).toBe(uci)
  })
  it.each(['', '--', 'Ke5', 'a8'])('rejects %j', (input) => {
    expect(findTypedMove(new Chess(PROMOTION), input)).toBeUndefined()
  })
})

describe('getEnding', () => {
  it.each([
    ['3R2k1/5ppp/8/8/8/8/5PPP/6K1 b - - 1 1', 'checkmate'],
    ['7k/5Q2/6K1/8/8/8/8/8 b - - 0 1', 'stalemate'],
    ['8/8/4k3/8/8/3K4/8/8 w - - 0 1', 'insufficient'],
    [RUY, null],
  ])('%s gives %s', (fen, ending) => expect(getEnding(new Chess(fen))).toBe(ending))
})
