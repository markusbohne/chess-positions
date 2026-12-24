import { ENGINE_DEPTH, ENGINE_LOAD_TIMEOUT_MS, ENGINE_MULTI_PV } from '../config.ts'
import { toWhitePerspective, type Evaluation, type Turn } from './evaluation.ts'
import { parseBestMove, parseInfo } from './uci.ts'

export interface EngineLine {
  multipv: number
  depth: number
  /** From White's perspective. */
  score: Evaluation
  /** UCI notation */
  pv: string[]
}

export interface EngineSnapshot {
  /** Position this output belongs to. */
  fen: string
  lines: EngineLine[]
  done: boolean
}

export type EngineWorker = Pick<
  Worker,
  'postMessage' | 'terminate' | 'onmessage' | 'onerror' | 'onmessageerror'
>

export interface EngineCallbacks {
  onReady(): void
  onUpdate(snapshot: EngineSnapshot): void
  onError(message: string): void
}

/**
 * Drives a UCI engine. At most one search runs at a time: a new position first triggers "stop",
 * and the new search starts after the matching "bestmove". Until then all output is discarded
 * because it still belongs to the old position.
 */
export class UciEngine {
  private phase: 'uci' | 'options' | 'idle' | 'searching' | 'stopping' | 'dead' = 'uci'
  private current: string | null = null
  private next: string | null = null
  private lines = new Map<number, EngineLine>()
  private readonly timeout: ReturnType<typeof setTimeout>
  private readonly worker: EngineWorker
  private readonly callbacks: EngineCallbacks

  constructor(worker: EngineWorker, callbacks: EngineCallbacks) {
    this.worker = worker
    this.callbacks = callbacks
    worker.onmessage = (event: MessageEvent) => {
      // One message can contain several lines.
      for (const line of String(event.data).split('\n')) this.handleLine(line.trim())
    }
    worker.onerror = (event) => this.fail(event.message || 'Worker failed to load')
    worker.onmessageerror = () => this.fail('Unreadable engine message')
    this.timeout = setTimeout(() => this.fail('Timed out while loading'), ENGINE_LOAD_TIMEOUT_MS)
    this.send('uci')
  }

  /** Expects a position that has already been validated. */
  analyse(fen: string): void {
    if (this.phase === 'searching' && this.current === fen) return
    this.next = fen
    this.advance()
  }

  stop(): void {
    this.next = null
    this.advance()
  }

  dispose(): void {
    if (this.phase === 'dead') return
    this.phase = 'dead'
    clearTimeout(this.timeout)
    this.worker.terminate()
  }

  private send(command: string): void {
    this.worker.postMessage(command)
  }

  private advance(): void {
    if (this.phase === 'searching') {
      this.phase = 'stopping'
      this.send('stop')
    } else if (this.phase === 'idle' && this.next !== null) {
      this.current = this.next
      this.next = null
      this.lines.clear()
      this.phase = 'searching'
      this.send(`position fen ${this.current}`)
      this.send(`go depth ${ENGINE_DEPTH}`)
    }
  }

  private handleLine(line: string): void {
    if (this.phase === 'uci' && line === 'uciok') {
      this.phase = 'options'
      this.send(`setoption name MultiPV value ${ENGINE_MULTI_PV}`)
      this.send('isready')
    } else if (this.phase === 'options' && line === 'readyok') {
      clearTimeout(this.timeout)
      this.phase = 'idle'
      this.callbacks.onReady()
      this.advance()
    } else if (this.phase === 'searching' || this.phase === 'stopping') {
      this.handleSearchOutput(line)
    }
  }

  private handleSearchOutput(line: string): void {
    if (parseBestMove(line) !== undefined) {
      const finished = this.phase === 'searching'
      this.phase = 'idle'
      if (finished) this.publish(true)
      this.advance()
      return
    }
    if (this.phase !== 'searching') return
    const info = parseInfo(line)
    if (!info || info.isBound || this.current === null) return
    const turn = this.current.split(' ')[1] as Turn
    this.lines.set(info.multipv, {
      multipv: info.multipv,
      depth: info.depth,
      score: toWhitePerspective(info.score, turn),
      pv: info.pv,
    })
    this.publish(false)
  }

  private publish(done: boolean): void {
    if (this.current === null) return
    const lines = [...this.lines.values()].sort((a, b) => a.multipv - b.multipv)
    this.callbacks.onUpdate({ fen: this.current, lines, done })
  }

  private fail(message: string): void {
    if (this.phase === 'dead') return
    this.dispose()
    this.callbacks.onError(message)
  }
}
