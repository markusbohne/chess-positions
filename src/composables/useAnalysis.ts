import { computed, ref, shallowRef } from 'vue'
import { Chess, type Move, type Square } from 'chess.js'
import { getDests, getEnding } from '../lib/chess.ts'

export interface AnalysisMove {
  san: string
  uci: string
  from: Square
  to: Square
  /** Position after the move. */
  fen: string
}

/** Linear move list from a starting position. */
export function useAnalysis() {
  const rootFen = ref(new Chess().fen())
  const moves = shallowRef<AnalysisMove[]>([])
  /** Number of plies played up to the displayed position. */
  const ply = ref(0)

  const lastMove = computed(() => moves.value[ply.value - 1])
  const fen = computed(() => lastMove.value?.fen ?? rootFen.value)
  const chess = computed(() => new Chess(fen.value))
  const dests = computed(() => getDests(chess.value))
  const ending = computed(() => getEnding(chess.value))

  function load(newRoot: string) {
    // chess.js normalises the FEN here, e.g. impossible castling rights.
    rootFen.value = new Chess(newRoot).fen()
    moves.value = []
    ply.value = 0
  }

  function goTo(target: number) {
    ply.value = Math.min(Math.max(target, 0), moves.value.length)
  }

  function play(move: Move) {
    // Repeating the move that already follows keeps the rest of the list.
    if (moves.value[ply.value]?.uci !== move.lan) {
      const { san, lan, from, to, after } = move
      moves.value = [...moves.value.slice(0, ply.value), { san, uci: lan, from, to, fen: after }]
    }
    ply.value++
  }

  /** Legal moves between two squares; a promotion yields several. */
  const movesBetween = (from: Square, to: Square) =>
    chess.value.moves({ square: from, verbose: true }).filter((move) => move.to === to)

  return { rootFen, moves, ply, lastMove, fen, chess, dests, ending, load, goTo, play, movesBetween }
}
