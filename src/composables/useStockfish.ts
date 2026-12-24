import { onScopeDispose, readonly, ref, shallowRef } from 'vue'
import { Chess } from 'chess.js'
import { checkFen, getEnding } from '../lib/chess.ts'
import { UciEngine, type EngineSnapshot } from '../lib/uciEngine.ts'

export type EngineStatus = 'idle' | 'loading' | 'ready' | 'error'

// The .js file looks for the .wasm file of the same name in the same folder.
const engineBase = `${import.meta.env.BASE_URL}stockfish/stockfish-19-lite-single`

/**
 * Preloads the WASM file into the browser cache. If loading fails inside the worker, Stockfish
 * reports no error and only the long timeout would catch it.
 */
async function preloadWasm(): Promise<void> {
  const response = await fetch(`${engineBase}.wasm`)
  if (!response.ok) throw new Error(`WASM file: HTTP ${response.status}`)
  await response.arrayBuffer()
}

/** Loads Stockfish on the first analyse() call and keeps the worker alive afterwards. */
export function useStockfish() {
  const status = ref<EngineStatus>('idle')
  const snapshot = shallowRef<EngineSnapshot | null>(null)
  let engine: UciEngine | null = null
  /** Most recently requested position, also tracked while the engine is loading. */
  let wanted: string | null = null
  let disposed = false

  function fail(message: string) {
    console.error(`Stockfish: ${message}`)
    engine = null
    snapshot.value = null
    status.value = 'error'
  }

  async function start() {
    status.value = 'loading'
    try {
      await preloadWasm()
      if (disposed) return
      engine = new UciEngine(new Worker(`${engineBase}.js`), {
        onReady: () => (status.value = 'ready'),
        onUpdate: (update) => (snapshot.value = update),
        onError: fail,
      })
      if (wanted !== null) engine.analyse(wanted)
    } catch (error) {
      fail(error instanceof Error ? error.message : String(error))
    }
  }

  function analyse(fen: string) {
    if (checkFen(fen) !== null || getEnding(new Chess(fen)) !== null) {
      stop()
      return
    }
    wanted = fen
    if (snapshot.value?.fen !== fen) snapshot.value = null
    if (status.value === 'idle') void start()
    // After an error only retry() restarts the engine, not the next move.
    else engine?.analyse(fen)
  }

  function stop() {
    wanted = null
    snapshot.value = null
    engine?.stop()
  }

  function retry(fen: string) {
    status.value = 'idle'
    analyse(fen)
  }

  onScopeDispose(() => {
    disposed = true
    engine?.dispose()
  })

  return { status: readonly(status), snapshot, analyse, stop, retry }
}
