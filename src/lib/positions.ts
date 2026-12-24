import { Chess } from 'chess.js'
import { checkFen, findUciMove } from './chess.ts'
import type { Evaluation } from './evaluation.ts'
import { isRecord, validateGame, type GameInfo } from './game.ts'

export interface Position {
  id: number
  fen: string
  game: GameInfo
  /** Always from White's perspective. */
  eval: Evaluation
  /** UCI notation */
  bestMoves: string[]
}

const MAX_BEST_MOVES = 3

function validateEntry(entry: unknown): { position: Position } | { errors: string[] } {
  if (!isRecord(entry)) return { errors: ['Entry is not an object.'] }
  const errors: string[] = []
  const { id, fen, game, eval: evaluation, bestMoves = [] } = entry

  if (!Number.isSafeInteger(id) || (id as number) < 0) {
    errors.push('"id" must be an integer of at least 0.')
  }
  errors.push(...validateGame(game))

  if (!isRecord(evaluation) || (evaluation.type !== 'cp' && evaluation.type !== 'mate')) {
    errors.push('"eval" needs the type "cp" or "mate".')
  } else if (!Number.isSafeInteger(evaluation.value)) {
    errors.push('"eval.value" must be an integer.')
  } else if (evaluation.type === 'mate' && evaluation.value === 0) {
    errors.push('"eval.value" must not be 0 for "mate".')
  }

  const fenError = typeof fen === 'string' ? checkFen(fen) : '"fen" must be a string.'
  if (fenError) errors.push(`Invalid position: ${fenError}`)

  if (!Array.isArray(bestMoves) || bestMoves.length > MAX_BEST_MOVES) {
    errors.push(`"bestMoves" must be a list of at most ${MAX_BEST_MOVES} moves.`)
  } else {
    if (new Set(bestMoves).size !== bestMoves.length) {
      errors.push('"bestMoves" contains a duplicate move.')
    }
    if (!fenError) {
      const chess = new Chess(fen as string)
      for (const move of bestMoves) {
        if (typeof move !== 'string' || !findUciMove(chess, move)) {
          errors.push(`Illegal move in "bestMoves": ${JSON.stringify(move)}`)
        }
      }
    }
  }

  if (errors.length > 0) return { errors }
  return { position: { id, fen, game, eval: evaluation, bestMoves } as Position }
}

/** Separates valid positions from errors. For duplicate IDs the first valid entry wins. */
export function parsePositions(data: unknown): { positions: Position[]; errors: string[] } {
  if (!Array.isArray(data)) return { positions: [], errors: ['The file does not contain a list.'] }
  const positions: Position[] = []
  const errors: string[] = []
  const ids = new Set<number>()

  data.forEach((entry: unknown, index) => {
    const label = `Entry ${index}${isRecord(entry) ? ` (id ${JSON.stringify(entry.id)})` : ''}`
    const result = validateEntry(entry)
    if ('errors' in result) {
      errors.push(...result.errors.map((message) => `${label}: ${message}`))
    } else if (ids.has(result.position.id)) {
      errors.push(`${label}: Duplicate ID.`)
    } else {
      ids.add(result.position.id)
      positions.push(result.position)
    }
  })
  return { positions, errors }
}

/** Only for the validation script: IDs must run from 0 without gaps, in file order. */
export function findIdGaps(data: unknown): string[] {
  if (!Array.isArray(data)) return []
  return data.flatMap((entry: unknown, index) =>
    isRecord(entry) && Number.isSafeInteger(entry.id) && entry.id !== index
      ? [`Entry ${index}: Expected ID ${index}, found ${entry.id}.`]
      : [],
  )
}

/**
 * Only for the validation script: finds positions that occur more than once. Move counters are
 * ignored because they do not change the position on the board.
 */
export function findDuplicatePositions(data: unknown): string[] {
  if (!Array.isArray(data)) return []
  const firstIndex = new Map<string, number>()
  return data.flatMap((entry: unknown, index) => {
    // Invalid FENs are already reported by parsePositions.
    if (!isRecord(entry) || typeof entry.fen !== 'string' || checkFen(entry.fen)) return []
    // chess.js normalises the FEN, e.g. en passant squares that no pawn can use.
    const key = new Chess(entry.fen).fen().split(' ').slice(0, 4).join(' ')
    const first = firstIndex.get(key)
    if (first === undefined) {
      firstIndex.set(key, index)
      return []
    }
    return [`Entry ${index} (id ${JSON.stringify(entry.id)}): Same position as entry ${first}.`]
  })
}

export async function loadPositions(): Promise<Position[]> {
  // "no-cache" revalidates with the server so new positions show up immediately.
  const response = await fetch(`${import.meta.env.BASE_URL}positions.json`, { cache: 'no-cache' })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  const { positions, errors } = parsePositions(await response.json())
  for (const error of errors) console.warn(`positions.json, skipped: ${error}`)
  return positions
}
