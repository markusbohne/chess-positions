<script setup lang="ts">
import { computed } from 'vue'
import { formatEvaluation, whiteShare, type Evaluation } from '../lib/evaluation.ts'
import type { Ending } from '../lib/chess.ts'

const props = defineProps<{
  evaluation: Evaluation | null
  ending: Ending | null
  /** On checkmate the side to move is the loser. */
  turn: 'w' | 'b'
  flipped: boolean
}>()

const share = computed(() => {
  if (props.ending === 'checkmate') return props.turn === 'w' ? 0 : 100
  if (props.ending || !props.evaluation) return 50
  return whiteShare(props.evaluation)
})
const label = computed(() => {
  if (props.ending === 'checkmate') return props.turn === 'w' ? '0–1' : '1–0'
  if (props.ending) return '½'
  return props.evaluation ? formatEvaluation(props.evaluation) : '–'
})
</script>

<template>
  <div class="bar" :class="{ flipped }" role="img" :aria-label="`Evaluation from White\'s perspective: ${label}`">
    <div class="white" :style="{ height: `${share}%` }"></div>
  </div>
</template>

<style scoped>
.bar {
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  height: 100%;
  background: #33302c;
  border: 1px solid var(--control-line);
  border-radius: 5px;
  overflow: hidden;
}
.bar.flipped {
  justify-content: flex-start;
}
.white {
  background: #fff;
  transition: height 0.3s;
}
@media (prefers-reduced-motion: reduce) {
  .white {
    transition: none;
  }
}
</style>
