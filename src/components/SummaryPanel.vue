<script setup lang="ts">
import { ref } from 'vue'
import type { Stats } from '../lib/progress.ts'
import ModalDialog from './ModalDialog.vue'

defineProps<{ stats: Stats }>()
const emit = defineEmits<{ showSkipped: []; reset: [] }>()
const confirming = ref(false)

function reset() {
  confirming.value = false
  emit('reset')
}
</script>

<template>
  <section class="summary card">
    <h2 tabindex="-1" data-focus>All positions completed</h2>
    <p v-if="stats.answered > 0">
      You judged {{ stats.correct }} of {{ stats.answered }} positions correctly ({{
        stats.accuracy
      }}%).
    </p>
    <p v-else>You did not judge any position.</p>
    <p>Skipped: {{ stats.skipped }}</p>
    <div class="stack">
      <button type="button" class="primary" :disabled="stats.skipped === 0" @click="emit('showSkipped')">
        Show skipped again
      </button>
      <button type="button" @click="confirming = true">Reset progress</button>
    </div>
    <ModalDialog v-if="confirming" title="Reset progress?" @cancel="confirming = false">
      <p>All answers and skipped positions will be deleted.</p>
      <button type="button" class="danger" @click="reset">Reset</button>
    </ModalDialog>
  </section>
</template>

<style scoped>
.summary {
  max-width: 28rem;
  margin: 2rem auto;
  padding: 1.5rem;
}
.danger,
.danger:hover:not(:disabled) {
  margin-right: 0.5rem;
  border-color: var(--bad);
  background: var(--bad);
  color: var(--surface);
}
</style>
