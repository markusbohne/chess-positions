<script setup lang="ts">
import { VERDICT_LABELS, type Verdict } from '../lib/evaluation.ts'

defineProps<{ sideToMove: 'white' | 'black' }>()
defineEmits<{ answer: [verdict: Verdict]; skip: [] }>()
const verdicts: Verdict[] = ['white', 'equal', 'black']
</script>

<template>
  <section>
    <p class="turn">
      <span class="chip" :class="sideToMove" aria-hidden="true"></span>
      {{ sideToMove === 'white' ? 'White' : 'Black' }} to move
    </p>
    <h2 tabindex="-1" data-focus>Who is better?</h2>
    <p class="muted hint">Judge the position, then see the solution.</p>
    <div class="stack">
      <button
        v-for="verdict in verdicts"
        :key="verdict"
        type="button"
        class="answer"
        @click="$emit('answer', verdict)"
      >
        <span class="chip" :class="verdict" aria-hidden="true"></span>
        {{ VERDICT_LABELS[verdict] }}
      </button>
      <button type="button" class="quiet" @click="$emit('skip')">Skip</button>
    </div>
  </section>
</template>

<style scoped>
.turn {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  margin: 0 0 1rem;
  padding-bottom: 0.75rem;
  border-bottom: 1px solid var(--line);
  font-size: 1.35rem;
  font-weight: 700;
}
.turn .chip {
  width: 1.6rem;
  height: 1.6rem;
}
.hint {
  margin: -0.5rem 0 1rem;
}
.answer {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding-block: 0.8rem;
  font-size: 1.05rem;
  font-weight: 600;
  text-align: left;
}
</style>
