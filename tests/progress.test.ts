import { describe, expect, it } from 'vitest'
import { STORAGE_KEY } from '../src/config.ts'
import {
  emptyProgress,
  getStats,
  loadProgress,
  parseProgress,
  saveProgress,
  withAnswer,
  withSkipped,
} from '../src/lib/progress.ts'

function fakeStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial))
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  } as Storage
}
const blocked = () => {
  throw new Error('SecurityError')
}

describe('Local Storage', () => {
  it('stores and loads answers and skipped IDs separately', () => {
    const storage = fakeStorage()
    let progress = withAnswer(emptyProgress(), 0, { answer: 'white', correct: true })
    progress = withSkipped(progress, 3)
    expect(saveProgress(progress, () => storage)).toBe(true)
    expect(JSON.parse(storage.getItem(STORAGE_KEY)!)).toEqual({
      answers: { 0: { answer: 'white', correct: true } },
      skipped: [3],
    })
    expect(loadProgress(() => storage)).toEqual({ progress, status: 'ok' })
  })

  it('starts empty without data', () => {
    expect(loadProgress(() => fakeStorage())).toEqual({ progress: emptyProgress(), status: 'ok' })
  })

  it('survives blocked and full storage', () => {
    expect(loadProgress(blocked).status).toBe('unavailable')
    expect(saveProgress(emptyProgress(), blocked)).toBe(false)
    const full = { setItem: blocked } as unknown as Storage
    expect(saveProgress(emptyProgress(), () => full)).toBe(false)
  })

  it.each(['{broken', 'null', '42', '[]', '{}', '{"answers":[],"skipped":{}}'])(
    'discards damaged data: %s',
    (raw) => expect(parseProgress(raw)).toEqual({ progress: emptyProgress(), status: 'corrupt' }),
  )

  it('rescues valid entries from partly damaged data', () => {
    const raw = JSON.stringify({
      answers: {
        1: { answer: 'equal', correct: false },
        2: { answer: 'nonsense', correct: true },
        x: { answer: 'white', correct: true },
        4: null,
      },
      skipped: [5, 5, 'a', -1, 1],
    })
    expect(parseProgress(raw)).toEqual({
      progress: { answers: { 1: { answer: 'equal', correct: false } }, skipped: [5] },
      status: 'corrupt',
    })
  })
})

describe('progress', () => {
  it('removes an answered position from the skipped ones', () => {
    const progress = withAnswer(withSkipped(emptyProgress(), 2), 2, { answer: 'black', correct: true })
    expect(progress.skipped).toEqual([])
    expect(withSkipped(progress, 2)).toBe(progress)
  })

  it('counts only existing IDs and excludes skipped ones from the accuracy', () => {
    const progress = {
      answers: {
        0: { answer: 'white' as const, correct: true },
        1: { answer: 'white' as const, correct: false },
        99: { answer: 'white' as const, correct: true },
      },
      skipped: [2, 98],
    }
    expect(getStats([0, 1, 2, 3], progress)).toEqual({
      total: 4,
      done: 3,
      answered: 2,
      correct: 1,
      skipped: 1,
      accuracy: 50,
    })
    expect(getStats([0], emptyProgress()).accuracy).toBeNull()
  })
})
