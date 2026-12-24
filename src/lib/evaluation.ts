import { BALANCED_THRESHOLD_CP } from '../config.ts'

export interface Evaluation {
  type: 'cp' | 'mate'
  value: number
}

export type Verdict = 'white' | 'equal' | 'black'
export type Turn = 'w' | 'b'

export const VERDICT_LABELS: Record<Verdict, string> = {
  white: 'White is better',
  equal: 'Equal',
  black: 'Black is better',
}

/** Classifies an evaluation given from White's perspective. */
export function classify(evaluation: Evaluation): Verdict {
  const limit = evaluation.type === 'mate' ? 0 : BALANCED_THRESHOLD_CP
  if (evaluation.value > limit) return 'white'
  if (evaluation.value < -limit) return 'black'
  return 'equal'
}

/** Stockfish scores from the side to move's perspective, the UI always shows White's. */
export function toWhitePerspective(evaluation: Evaluation, turn: Turn): Evaluation {
  // Handling 0 separately avoids -0.
  if (turn === 'w' || evaluation.value === 0) return evaluation
  return { type: evaluation.type, value: -evaluation.value }
}

/** Short form from White's perspective, e.g. "+0.30", "0.00", "#3" or "#-3". */
export function formatEvaluation({ type, value }: Evaluation): string {
  if (type === 'mate') return `#${value}`
  const sign = value > 0 ? '+' : value < 0 ? '−' : ''
  return sign + (Math.abs(value) / 100).toFixed(2)
}

/** Long form for the result. */
export function describeEvaluation(evaluation: Evaluation): string {
  if (evaluation.type === 'cp') return `${formatEvaluation(evaluation)} pawns`
  return `Mate in ${Math.abs(evaluation.value)} for ${evaluation.value > 0 ? 'White' : 'Black'}`
}

/** White's share of the evaluation bar in percent (logistic curve as used by Lichess). */
export function whiteShare({ type, value }: Evaluation): number {
  if (type === 'mate') return value > 0 ? 100 : 0
  return 100 / (1 + Math.exp(-0.00368208 * value))
}
