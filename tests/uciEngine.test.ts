import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ENGINE_LOAD_TIMEOUT_MS } from '../src/config.ts'
import { UciEngine, type EngineWorker } from '../src/lib/uciEngine.ts'

const WHITE = '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1'
const BLACK = 'r1bqkbnr/pppp1ppp/2n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3'
const OTHER = '8/5pk1/6p1/7p/7P/6P1/5PK1/8 w - - 0 40'

function setup() {
  const sent: string[] = []
  const worker: EngineWorker = {
    postMessage: (message: string) => void sent.push(message),
    terminate: vi.fn(),
    onmessage: null,
    onerror: null,
    onmessageerror: null,
  }
  const callbacks = { onReady: vi.fn(), onUpdate: vi.fn(), onError: vi.fn() }
  const engine = new UciEngine(worker, callbacks)
  const say = (data: string) =>
    (worker.onmessage as (event: MessageEvent) => void)({ data } as MessageEvent)
  /** Returns the commands sent since the last call. */
  const take = () => sent.splice(0)
  const boot = () => {
    say('uciok')
    say('readyok')
    take()
  }
  return { engine, worker, callbacks, say, take, boot }
}

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

describe('UciEngine', () => {
  it('follows the startup sequence and searches only after readyok', () => {
    const { engine, callbacks, say, take } = setup()
    engine.analyse(WHITE)
    expect(take()).toEqual(['uci'])
    say('uciok')
    expect(take()).toEqual(['setoption name MultiPV value 3', 'isready'])
    say('readyok')
    expect(callbacks.onReady).toHaveBeenCalledOnce()
    expect(take()).toEqual([`position fen ${WHITE}`, 'go depth 22'])
  })

  it('waits for bestmove on a position change and discards old output', () => {
    const { engine, callbacks, say, take, boot } = setup()
    boot()
    engine.analyse(WHITE)
    take()
    engine.analyse(OTHER)
    engine.analyse(BLACK)
    expect(take()).toEqual(['stop'])
    say('info depth 9 multipv 1 score cp 500 pv d1d8')
    expect(callbacks.onUpdate).not.toHaveBeenCalled()
    say('bestmove d1d8')
    expect(callbacks.onUpdate).not.toHaveBeenCalled()
    // OTHER, requested in between, is skipped.
    expect(take()).toEqual([`position fen ${BLACK}`, 'go depth 22'])
    say('info depth 1 multipv 1 score cp 20 pv a7a6')
    expect(callbacks.onUpdate).toHaveBeenLastCalledWith({
      fen: BLACK,
      done: false,
      lines: [{ multipv: 1, depth: 1, score: { type: 'cp', value: -20 }, pv: ['a7a6'] }],
    })
  })

  it('restarts the same position after a stop', () => {
    const { engine, say, take, boot } = setup()
    boot()
    engine.analyse(WHITE)
    engine.stop()
    engine.analyse(WHITE)
    take()
    say('bestmove d1d8')
    expect(take()).toEqual([`position fen ${WHITE}`, 'go depth 22'])
  })

  it('sorts lines, ignores bounds and reports completion', () => {
    const { engine, callbacks, say, boot } = setup()
    boot()
    engine.analyse(WHITE)
    say('info depth 2 multipv 2 score cp 10 pv g2g3\ninfo depth 2 multipv 1 score mate 1 pv d1d8')
    say('info depth 3 multipv 1 score cp 1 upperbound pv g1f1')
    say('bestmove d1d8')
    const last = callbacks.onUpdate.mock.lastCall?.[0]
    expect(last.done).toBe(true)
    expect(last.lines.map((line: { pv: string[] }) => line.pv[0])).toEqual(['d1d8', 'g2g3'])
  })

  it('reports a load error exactly once and terminates the worker', () => {
    const { worker, callbacks } = setup()
    ;(worker.onerror as (event: ErrorEvent) => void)({ message: 'broken' } as ErrorEvent)
    vi.advanceTimersByTime(ENGINE_LOAD_TIMEOUT_MS)
    expect(callbacks.onError).toHaveBeenCalledExactlyOnceWith('broken')
    expect(worker.terminate).toHaveBeenCalledOnce()
  })

  it('reports a timeout while loading', () => {
    const { callbacks } = setup()
    vi.advanceTimersByTime(ENGINE_LOAD_TIMEOUT_MS)
    expect(callbacks.onError).toHaveBeenCalledOnce()
  })
})
