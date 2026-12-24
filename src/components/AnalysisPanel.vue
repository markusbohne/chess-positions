<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import type { Chess, Move } from 'chess.js'
import { ENGINE_DEPTH, ENGINE_MULTI_PV, MAX_PV_PLIES } from '../config.ts'
import type { AnalysisMove } from '../composables/useAnalysis.ts'
import type { EngineStatus } from '../composables/useStockfish.ts'
import { findTypedMove, formatLine, lineToSan, moveNumberLabel, type Ending } from '../lib/chess.ts'
import { formatEvaluation } from '../lib/evaluation.ts'
import type { EngineSnapshot } from '../lib/uciEngine.ts'

const props = defineProps<{
  chess: Chess
  rootFen: string
  moves: AnalysisMove[]
  ply: number
  ending: Ending | null
  engineOn: boolean
  engineStatus: EngineStatus
  snapshot: EngineSnapshot | null
}>()
const emit = defineEmits<{
  goTo: [ply: number]
  play: [move: Move]
  toggleEngine: []
  retryEngine: []
}>()

const lines = computed(() =>
  (props.snapshot?.lines ?? []).map((line) => ({
    id: line.multipv,
    score: formatEvaluation(line.score),
    text: formatLine(
      props.snapshot!.fen,
      lineToSan(props.snapshot!.fen, line.pv.slice(0, MAX_PV_PLIES)),
    ),
  })),
)
const depth = computed(() => props.snapshot?.lines[0]?.depth ?? 0)

const endingText = computed(() => {
  if (props.ending === 'checkmate') {
    return `Checkmate, ${props.chess.turn() === 'w' ? 'Black' : 'White'} wins.`
  }
  if (props.ending === 'stalemate') return 'Stalemate, the game is a draw.'
  if (props.ending === 'insufficient') return 'Draw by insufficient material.'
  return ''
})

const typedMove = ref('')
const typedError = ref('')
function submitTypedMove() {
  const move = findTypedMove(props.chess, typedMove.value)
  if (!move) {
    typedError.value = `"${typedMove.value.trim()}" is not a legal move here.`
    return
  }
  typedMove.value = ''
  typedError.value = ''
  emit('play', move)
}

const list = useTemplateRef('list')
watch(
  () => props.ply,
  async () => {
    typedError.value = ''
    await nextTick()
    // Scroll only the list, not the whole page.
    const box = list.value
    const active = box?.querySelector<HTMLElement>('[aria-current]')
    if (box && active) box.scrollTop = active.offsetTop - box.clientHeight / 2
  },
)
</script>

<template>
  <section class="analysis" aria-labelledby="analysis-title">
    <div class="head">
      <h2 id="analysis-title" tabindex="-1" data-focus>Analysis</h2>
      <span v-if="engineOn && engineStatus === 'ready' && !ending" class="depth">
        Depth {{ depth }}/{{ ENGINE_DEPTH }}{{ snapshot?.done ? ' ✓' : '' }}
      </span>
      <button type="button" class="small" :aria-pressed="engineOn" @click="emit('toggleEngine')">
        Engine {{ engineOn ? 'on' : 'off' }}
      </button>
    </div>

    <div class="engine">
      <p v-if="endingText" role="status">
        <strong>{{ endingText }}</strong>
      </p>
      <p v-else-if="!engineOn">The engine is switched off.</p>
      <div v-else-if="engineStatus === 'error'" role="alert">
        <p>Stockfish could not be loaded. Check your connection. You can still play moves.</p>
        <button type="button" class="small" @click="emit('retryEngine')">Try again</button>
      </div>
      <p v-else-if="engineStatus !== 'ready'" role="status">Loading Stockfish …</p>
      <ol v-else class="lines" aria-label="Best lines">
        <!-- All rows always exist, so the layout stays still while the engine is thinking. -->
        <li v-for="index in ENGINE_MULTI_PV" :key="index">
          <template v-if="lines[index - 1]">
            <strong>{{ lines[index - 1]?.score }}</strong>
            <span class="line" :title="lines[index - 1]?.text">{{ lines[index - 1]?.text }}</span>
          </template>
        </li>
      </ol>
    </div>

    <div ref="list" class="moves">
      <p v-if="moves.length === 0" class="muted">Move a piece to start a line.</p>
      <ol v-else aria-label="Move list">
        <li v-for="(move, index) in moves" :key="index">
          <span v-if="moveNumberLabel(rootFen, index)" class="muted">{{
            moveNumberLabel(rootFen, index)
          }}</span>
          <button
            type="button"
            class="move"
            :aria-current="index + 1 === ply ? 'step' : undefined"
            @click="emit('goTo', index + 1)"
          >
            {{ move.san }}
          </button>
        </li>
      </ol>
    </div>

    <div class="controls">
      <button
        type="button"
        aria-label="Starting position"
        :disabled="ply === 0"
        @click="emit('goTo', 0)"
      >
        Start
      </button>
      <button
        type="button"
        aria-label="Back one move"
        :disabled="ply === 0"
        @click="emit('goTo', ply - 1)"
      >
        ← Back
      </button>
      <button
        type="button"
        aria-label="Next move"
        :disabled="ply === moves.length"
        @click="emit('goTo', ply + 1)"
      >
        Next →
      </button>
    </div>

    <form @submit.prevent="submitTypedMove">
      <div class="typed">
        <label for="typed-move">Enter move</label>
        <input
          id="typed-move"
          v-model="typedMove"
          autocomplete="off"
          autocapitalize="off"
          spellcheck="false"
          placeholder="Nf3 or g1f3"
          :aria-invalid="typedError !== ''"
          aria-describedby="typed-error"
        />
        <button type="submit" :disabled="typedMove.trim() === ''">Play</button>
      </div>
      <p id="typed-error" class="error" aria-live="polite">{{ typedError }}</p>
    </form>
  </section>
</template>

<style scoped>
.analysis {
  --line-clamp: 2;
  --row: 3.3rem;
  display: flex;
  flex: 1 0 auto;
  flex-direction: column;
}
/* On desktop screens with little height, one text row per line keeps everything in view. */
@media (min-width: 56rem) and (max-height: 56rem) {
  .analysis {
    --line-clamp: 1;
    --row: 1.95rem;
  }
}
.head {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  margin-bottom: 0.4rem;
}
.head h2 {
  margin: 0;
}
.head button[aria-pressed='true'] {
  border-color: var(--accent);
  color: var(--accent);
}
.head button {
  margin-left: auto;
}
.depth {
  color: var(--muted);
  font-size: 0.9rem;
  font-variant-numeric: tabular-nums;
}
/* Fixed height: engine output must never move the elements below. */
.engine {
  flex: none;
  height: calc(3 * var(--row));
  overflow-y: auto;
}
.engine p {
  margin: 0 0 0.4rem;
}
.lines {
  margin: 0;
  padding: 0;
  list-style: none;
}
.lines li {
  display: grid;
  grid-template-columns: 4rem 1fr;
  align-content: start;
  gap: 0.5rem;
  height: var(--row);
  padding-top: 0.25rem;
  overflow: hidden;
  border-top: 1px solid var(--line);
  font-size: 0.95rem;
  font-variant-numeric: tabular-nums;
}
.line {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: var(--line-clamp);
  line-clamp: var(--line-clamp);
}
.moves {
  position: relative;
  flex: 1 0 4.5rem;
  height: 4.5rem;
  margin-block: 0.5rem;
  padding: 0.4rem;
  overflow-y: auto;
  border: 1px solid var(--line);
  border-radius: 8px;
}
/* Leaves room for long result details in very low windows. */
@media (min-width: 56rem) and (max-height: 44rem) {
  .moves {
    flex-basis: 3.2rem;
    height: 3.2rem;
  }
}
.moves p {
  margin: 0;
}
.moves ol {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.15rem 0.3rem;
  margin: 0;
  padding: 0;
  list-style: none;
}
.moves li .muted {
  margin-right: 0.2rem;
}
.moves .move {
  min-height: 0;
  padding: 0.2rem 0.4rem;
  border-color: transparent;
  background: none;
}
.move[aria-current],
.move[aria-current]:hover:not(:disabled) {
  background: var(--accent);
  color: var(--on-accent);
}
.controls {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 0.4rem;
}
.controls button {
  padding-inline: 0.25rem;
}
form {
  margin-top: 0.5rem;
}
.typed {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}
.typed input {
  flex: 1;
  min-width: 0;
}
.error {
  height: 1.45em;
  margin: 0.15rem 0 0;
  overflow: hidden;
  color: var(--bad);
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
