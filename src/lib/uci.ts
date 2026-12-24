import type { Evaluation } from './evaluation.ts'

export interface UciInfo {
  depth: number
  multipv: number
  /** From the side to move's perspective, as reported by the engine. */
  score: Evaluation
  /** Only a bound (lowerbound/upperbound), not an exact score. */
  isBound: boolean
  pv: string[]
}

/** Parses an "info" line. Returns null for lines without depth, score or pv. */
export function parseInfo(line: string): UciInfo | null {
  const tokens = line.trim().split(/\s+/)
  if (tokens[0] !== 'info' || tokens[1] === 'string') return null

  const pvIndex = tokens.indexOf('pv')
  if (pvIndex === -1) return null
  const pv = tokens.slice(pvIndex + 1)
  const head = tokens.slice(0, pvIndex)

  const numberAfter = (name: string, offset = 1): number => {
    const index = head.indexOf(name)
    return index === -1 ? NaN : Number.parseInt(head[index + offset] ?? '', 10)
  }

  const type = head[head.indexOf('score') + 1]
  const value = numberAfter('score', 2)
  const depth = numberAfter('depth')
  if ((type !== 'cp' && type !== 'mate') || Number.isNaN(value) || Number.isNaN(depth)) return null
  if (pv.length === 0) return null

  const multipv = numberAfter('multipv')
  return {
    depth,
    multipv: Number.isNaN(multipv) ? 1 : multipv,
    score: { type, value },
    isBound: head.includes('lowerbound') || head.includes('upperbound'),
    pv,
  }
}

/** Move from "bestmove e2e4 ponder e7e5". "(none)" gives null, other lines undefined. */
export function parseBestMove(line: string): string | null | undefined {
  const match = /^bestmove\s+(\S+)/.exec(line.trim())
  if (!match) return undefined
  return match[1] === '(none)' ? null : match[1]
}
