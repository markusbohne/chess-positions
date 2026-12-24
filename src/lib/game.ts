export interface Player {
  name?: string
  title?: string
  elo?: number
}

/** Everything is optional because PGN files are often incomplete. */
export interface GameInfo {
  white?: Player
  black?: Player
  event?: string
  /** YYYY, YYYY-MM or YYYY-MM-DD */
  date?: string
  result?: '1-0' | '0-1' | '1/2-1/2'
}

const RESULTS: readonly unknown[] = ['1-0', '0-1', '1/2-1/2']

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

const isText = (value: unknown) => typeof value === 'string' && value.trim() !== ''

function isDate(value: unknown): boolean {
  if (typeof value !== 'string' || !/^\d{4}(-\d{2}(-\d{2})?)?$/.test(value)) return false
  const date = new Date(value)
  // The comparison catches dates like 2026-02-31, which would roll over into March.
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value)
}

export function validateGame(game: unknown): string[] {
  if (!isRecord(game)) return ['"game" must be an object.']
  const errors: string[] = []
  for (const color of ['white', 'black']) {
    const player = game[color]
    if (player === undefined) continue
    if (!isRecord(player)) {
      errors.push(`"game.${color}" must be an object.`)
      continue
    }
    for (const key of ['name', 'title']) {
      if (player[key] !== undefined && !isText(player[key])) {
        errors.push(`"game.${color}.${key}" must be a non-empty string.`)
      }
    }
    if (player.elo !== undefined && !(Number.isSafeInteger(player.elo) && (player.elo as number) > 0)) {
      errors.push(`"game.${color}.elo" must be a positive integer.`)
    }
  }
  if (game.event !== undefined && !isText(game.event)) {
    errors.push('"game.event" must be a non-empty string.')
  }
  if (game.date !== undefined && !isDate(game.date)) {
    errors.push('"game.date" must be a valid date (YYYY, YYYY-MM or YYYY-MM-DD).')
  }
  if (game.result !== undefined && !RESULTS.includes(game.result)) {
    errors.push('"game.result" must be "1-0", "0-1" or "1/2-1/2".')
  }
  return errors
}

/** E.g. "18 January 2026", "January 2026" or "2026", depending on what is known. */
export function formatDate(date: string): string {
  const parts = date.split('-').length
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'UTC',
    year: 'numeric',
    month: parts > 1 ? 'long' : undefined,
    day: parts > 2 ? 'numeric' : undefined,
  }).format(new Date(date))
}
