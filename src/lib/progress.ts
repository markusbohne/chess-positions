import { STORAGE_KEY } from '../config.ts'
import type { Verdict } from './evaluation.ts'

export interface Answer {
  answer: Verdict
  correct: boolean
}

export interface Progress {
  answers: Record<number, Answer>
  skipped: number[]
}

export type LoadStatus = 'ok' | 'corrupt' | 'unavailable'

export const emptyProgress = (): Progress => ({ answers: {}, skipped: [] })

const VERDICTS: readonly unknown[] = ['white', 'equal', 'black'] satisfies Verdict[]

function isId(value: unknown): value is number {
  return Number.isSafeInteger(value) && (value as number) >= 0
}

/** Keeps everything usable, even if some entries are damaged. */
export function parseProgress(raw: string | null): { progress: Progress; status: LoadStatus } {
  const progress = emptyProgress()
  if (raw === null) return { progress, status: 'ok' }

  let data: unknown
  try {
    data = JSON.parse(raw)
  } catch {
    return { progress, status: 'corrupt' }
  }
  if (typeof data !== 'object' || data === null) return { progress, status: 'corrupt' }

  let status: LoadStatus = 'ok'
  const { answers, skipped } = data as { answers?: unknown; skipped?: unknown }

  if (typeof answers === 'object' && answers !== null && !Array.isArray(answers)) {
    for (const [key, value] of Object.entries(answers as Record<string, Partial<Answer> | null>)) {
      const id = Number(key)
      if (isId(id) && VERDICTS.includes(value?.answer) && typeof value?.correct === 'boolean') {
        progress.answers[id] = { answer: value.answer as Verdict, correct: value.correct }
      } else {
        status = 'corrupt'
      }
    }
  } else {
    status = 'corrupt'
  }

  if (Array.isArray(skipped)) {
    const valid = skipped.filter(isId)
    if (valid.length !== skipped.length) status = 'corrupt'
    progress.skipped = [...new Set(valid)].filter((id) => !(id in progress.answers))
  } else {
    status = 'corrupt'
  }
  return { progress, status }
}

// Merely accessing localStorage can throw, so it always happens inside the try block.
export function loadProgress(getStorage = () => localStorage) {
  try {
    return parseProgress(getStorage().getItem(STORAGE_KEY))
  } catch {
    return { progress: emptyProgress(), status: 'unavailable' as LoadStatus }
  }
}

/** Returns false if saving failed. */
export function saveProgress(progress: Progress, getStorage = () => localStorage): boolean {
  try {
    getStorage().setItem(STORAGE_KEY, JSON.stringify(progress))
    return true
  } catch {
    return false
  }
}

export function withAnswer(progress: Progress, id: number, answer: Answer): Progress {
  return {
    answers: { ...progress.answers, [id]: answer },
    skipped: progress.skipped.filter((skippedId) => skippedId !== id),
  }
}

export function withSkipped(progress: Progress, id: number): Progress {
  if (id in progress.answers || progress.skipped.includes(id)) return progress
  return { ...progress, skipped: [...progress.skipped, id] }
}

export interface Stats {
  total: number
  done: number
  answered: number
  correct: number
  skipped: number
  /** Accuracy in percent, null without answers. */
  accuracy: number | null
}

/** Counts only IDs that still exist in the loaded positions. */
export function getStats(ids: readonly number[], progress: Progress): Stats {
  const answers = ids.flatMap((id) => progress.answers[id] ?? [])
  const correct = answers.filter((answer) => answer.correct).length
  const skipped = ids.filter((id) => progress.skipped.includes(id)).length
  return {
    total: ids.length,
    done: answers.length + skipped,
    answered: answers.length,
    correct,
    skipped,
    accuracy: answers.length === 0 ? null : Math.round((correct / answers.length) * 100),
  }
}
