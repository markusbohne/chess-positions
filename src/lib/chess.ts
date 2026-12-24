import { Chess, type Color, type Move, type PieceSymbol, type Square } from 'chess.js'

export type Ending = 'checkmate' | 'stalemate' | 'insufficient'

/**
 * Checks a FEN more strictly than chess.js, which accepts positions where the side not to move is
 * in check. Stockfish can crash on those.
 */
export function checkFen(fen: string): string | null {
  let chess: Chess
  try {
    chess = new Chess(fen)
  } catch (error) {
    return error instanceof Error ? error.message : String(error)
  }
  const turn = chess.turn()
  const waiting: Color = turn === 'w' ? 'b' : 'w'
  const king = chess.findPiece({ type: 'k', color: waiting })[0]
  if (!king || chess.isAttacked(king, turn)) {
    return 'The side not to move is in check.'
  }
  const pieces = chess.board().flat()
  for (const color of ['w', 'b'] as const) {
    if (pieces.filter((piece) => piece?.color === color).length > 16) {
      return 'One side has more than 16 pieces.'
    }
  }
  return null
}

export function getEnding(chess: Chess): Ending | null {
  if (chess.isCheckmate()) return 'checkmate'
  if (chess.isStalemate()) return 'stalemate'
  if (chess.isInsufficientMaterial()) return 'insufficient'
  return null
}

export function findUciMove(chess: Chess, uci: string): Move | undefined {
  return chess.moves({ verbose: true }).find((move) => move.lan === uci)
}

/** Target squares per origin square, in the format Chessground expects. */
export function getDests(chess: Chess): Map<Square, Square[]> {
  const dests = new Map<Square, Square[]>()
  for (const { from, to } of chess.moves({ verbose: true })) {
    const targets = dests.get(from) ?? []
    // A promotion yields four moves to the same square.
    if (!targets.includes(to)) targets.push(to)
    dests.set(from, targets)
  }
  return dests
}

/** Plays UCI moves in sequence and returns SAN. Stops at the first illegal move. */
export function lineToSan(fen: string, uciMoves: readonly string[]): string[] {
  const chess = new Chess(fen)
  const result: string[] = []
  for (const uci of uciMoves) {
    const move = findUciMove(chess, uci)
    if (!move) break
    chess.move(move.san)
    result.push(move.san)
  }
  return result
}

/** Move number shown before a ply, e.g. "3." or "3…"; empty if none is needed. */
export function moveNumberLabel(rootFen: string, ply: number): string {
  const [, turn, , , , fullMove] = rootFen.split(' ')
  const offset = ply + (turn === 'b' ? 1 : 0)
  const number = Number(fullMove) + Math.floor(offset / 2)
  if (offset % 2 === 0) return `${number}.`
  return ply === 0 ? `${number}…` : ''
}

/** Formats a line with move numbers, e.g. "3… a6 4. Ba4". */
export function formatLine(rootFen: string, sans: readonly string[]): string {
  return sans.map((san, ply) => `${moveNumberLabel(rootFen, ply)} ${san}`.trim()).join(' ')
}

/**
 * Finds a typed move: UCI (g1f3) or SAN (Nf3), German piece letters (Sf3) work too.
 */
export function findTypedMove(chess: Chess, input: string): Move | undefined {
  const text = input.trim()
  const normalize = (san: string) => san.replace(/[+#=x:!?\s]/g, '')
  const german: Record<string, string> = { S: 'N', L: 'B', T: 'R', D: 'Q' }
  const san = normalize(text)
    .replace(/0/g, 'O')
    .replace(/[SLTD]/g, (letter) => german[letter] ?? letter)
  return chess
    .moves({ verbose: true })
    .find((move) => move.lan === text.toLowerCase() || normalize(move.san) === san)
}

const PIECE_NAMES: Record<PieceSymbol, string> = {
  k: 'king',
  q: 'queen',
  r: 'rook',
  b: 'bishop',
  n: 'knight',
  p: 'pawn',
}

/** Text version of the position for screen readers. */
export function describePosition(fen: string): string {
  const chess = new Chess(fen)
  const describe = (color: Color) =>
    (Object.keys(PIECE_NAMES) as PieceSymbol[])
      .flatMap((type) =>
        chess.findPiece({ type, color }).map((square) => `${PIECE_NAMES[type]} ${square}`),
      )
      .join(', ')
  return `White: ${describe('w')}. Black: ${describe('b')}.`
}
