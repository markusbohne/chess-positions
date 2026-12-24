export type MaterialPiece = 'q' | 'r' | 'b' | 'n' | 'p'

export interface MaterialSurplus {
  /** Pieces this side has more of than the opponent, strongest first. */
  pieces: { type: MaterialPiece; count: number }[]
  /** Lead in points (pawn 1, knight and bishop 3, rook 5, queen 9), 0 if not ahead. */
  lead: number
}

const VALUES: Record<MaterialPiece, number> = { q: 9, r: 5, b: 3, n: 3, p: 1 }

/** Compares the material on the board, so both sides can have a surplus of different pieces. */
export function getMaterial(fen: string): { white: MaterialSurplus; black: MaterialSurplus } {
  const board = fen.split(' ', 1)[0] ?? ''
  const count = (char: string) => board.split(char).length - 1
  const white: MaterialSurplus = { pieces: [], lead: 0 }
  const black: MaterialSurplus = { pieces: [], lead: 0 }
  let balance = 0
  for (const type of Object.keys(VALUES) as MaterialPiece[]) {
    const difference = count(type.toUpperCase()) - count(type)
    balance += difference * VALUES[type]
    if (difference > 0) white.pieces.push({ type, count: difference })
    if (difference < 0) black.pieces.push({ type, count: -difference })
  }
  white.lead = Math.max(0, balance)
  black.lead = Math.max(0, -balance)
  return { white, black }
}
