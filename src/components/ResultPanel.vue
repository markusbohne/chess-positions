<script setup lang="ts">
import { computed } from 'vue'
import { lineToSan } from '../lib/chess.ts'
import { formatDate } from '../lib/game.ts'
import { classify, describeEvaluation, VERDICT_LABELS } from '../lib/evaluation.ts'
import type { Position } from '../lib/positions.ts'
import type { Answer } from '../lib/progress.ts'

const props = defineProps<{ position: Position; answer: Answer }>()

const bestMoves = computed(() =>
  props.position.bestMoves.flatMap((uci) => lineToSan(props.position.fen, [uci])).join(', '),
)
const gameDetails = computed(() => {
  const { result, event, date } = props.position.game
  return [result, event, date && formatDate(date)].filter(Boolean).join(', ')
})
</script>

<template>
  <section>
    <h2 tabindex="-1" data-focus class="verdict" :class="answer.correct ? 'right' : 'wrong'">
      <span aria-hidden="true">{{ answer.correct ? '✓' : '✗' }}</span>
      {{ answer.correct ? 'Correct' : 'Wrong' }}
    </h2>
    <dl>
      <div>
        <dt>Your answer</dt>
        <dd>{{ VERDICT_LABELS[answer.answer] }}</dd>
      </div>
      <div v-if="!answer.correct">
        <dt>Correct answer</dt>
        <dd>{{ VERDICT_LABELS[classify(position.eval)] }}</dd>
      </div>
      <div>
        <dt>Evaluation</dt>
        <dd>{{ describeEvaluation(position.eval) }}</dd>
      </div>
      <div>
        <dt>Best moves</dt>
        <dd>{{ bestMoves || 'not available' }}</dd>
      </div>
      <div v-if="gameDetails" class="game">
        <dt>Game</dt>
        <dd :title="gameDetails">{{ gameDetails }}</dd>
      </div>
    </dl>
  </section>
</template>

<style scoped>
.verdict {
  padding: 0.5rem 0.75rem;
  border-left: 5px solid;
  border-radius: 8px;
}
.right {
  color: var(--good);
  background: var(--good-bg);
}
.wrong {
  color: var(--bad);
  background: var(--bad-bg);
}
dl {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 0.35rem 1rem;
  margin: 0;
}
dl div {
  display: contents;
}
dt {
  color: var(--muted);
}
dd {
  margin: 0;
  font-weight: 600;
  overflow-wrap: anywhere;
}
/* Flowing text instead of a table saves height on small laptop screens. */
@media (min-width: 56rem) and (max-height: 50rem) {
  .verdict {
    margin-bottom: 0.4rem;
    padding-block: 0.25rem;
  }
  dl {
    display: flex;
    flex-wrap: wrap;
    gap: 0 1rem;
    font-size: 0.95rem;
  }
  dl div {
    display: flex;
    gap: 0.4rem;
  }
  dl .game {
    width: 100%;
  }
  .game dd {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}
</style>
