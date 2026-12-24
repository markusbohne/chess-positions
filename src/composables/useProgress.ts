import { onScopeDispose, readonly, ref, shallowRef } from 'vue'
import { STORAGE_KEY } from '../config.ts'
import {
  emptyProgress,
  loadProgress,
  parseProgress,
  saveProgress,
  withAnswer,
  withSkipped,
  type Answer,
  type Progress,
} from '../lib/progress.ts'

export function useProgress() {
  const loaded = loadProgress()
  const progress = shallowRef<Progress>(loaded.progress)
  const notice = ref(
    loaded.status === 'corrupt'
      ? 'Your saved progress was damaged. Readable entries were kept.'
      : '',
  )
  const markUnsaved = () => {
    notice.value =
      'Progress cannot be saved in this browser and will be lost when you close the page.'
  }
  if (loaded.status === 'unavailable') markUnsaved()

  function update(next: Progress) {
    progress.value = next
    if (!saveProgress(next)) markUnsaved()
  }

  // Adopt changes from a second tab instead of overwriting them later.
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY || event.key === null) {
      progress.value = parseProgress(event.newValue).progress
    }
  }
  window.addEventListener('storage', onStorage)
  onScopeDispose(() => window.removeEventListener('storage', onStorage))

  return {
    progress: readonly(progress) as Readonly<typeof progress>,
    notice: readonly(notice),
    recordAnswer: (id: number, answer: Answer) => update(withAnswer(progress.value, id, answer)),
    recordSkip: (id: number) => update(withSkipped(progress.value, id)),
    clearSkipped: () => update({ ...progress.value, skipped: [] }),
    reset: () => update(emptyProgress()),
  }
}
