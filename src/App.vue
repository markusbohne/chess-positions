<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, shallowRef, useTemplateRef, watch } from 'vue'
import type { Move, Square } from 'chess.js'
import AnalysisPanel from './components/AnalysisPanel.vue'
import ChessBoard from './components/ChessBoard.vue'
import EvalBar from './components/EvalBar.vue'
import GuessPanel from './components/GuessPanel.vue'
import PromotionDialog from './components/PromotionDialog.vue'
import ResultPanel from './components/ResultPanel.vue'
import SummaryPanel from './components/SummaryPanel.vue'
import ThemeToggle from './components/ThemeToggle.vue'
import { useAnalysis } from './composables/useAnalysis.ts'
import { useProgress } from './composables/useProgress.ts'
import { useStockfish } from './composables/useStockfish.ts'
import { findUciMove } from './lib/chess.ts'
import { classify, type Verdict } from './lib/evaluation.ts'
import { loadPositions, type Position } from './lib/positions.ts'
import { getStats, type Answer } from './lib/progress.ts'
import { pickNextPosition } from './lib/selection.ts'

const repoUrl = __REPO_URL__

type Phase = 'loading' | 'error' | 'empty' | 'guess' | 'result' | 'analysis' | 'summary'
const phase = ref<Phase>('loading')
const positions = shallowRef<Position[]>([])
const position = shallowRef<Position | null>(null)
const answer = shallowRef<Answer | null>(null)

const { progress, notice, recordAnswer, recordSkip, clearSkipped, reset } = useProgress()
const stats = computed(() => getStats(positions.value.map(({ id }) => id), progress.value))

const analysis = useAnalysis()
const { fen, chess, dests, ending, ply, moves, rootFen } = analysis
const orientation = ref<'white' | 'black'>('white')
const promotion = shallowRef<Move[] | null>(null)
const board = useTemplateRef('board')

const engine = useStockfish()
const { status: engineStatus, snapshot } = engine
const engineOn = ref(true)
/** Output for any position other than the displayed one is never shown. */
const currentSnapshot = computed(() =>
  engineOn.value && snapshot.value?.fen === fen.value ? snapshot.value : null,
)
const bestLine = computed(() => currentSnapshot.value?.lines[0])

const showsBoard = computed(() => ['guess', 'result', 'analysis'].includes(phase.value))
const boardLastMove = computed<[Square, Square] | undefined>(() => {
  const move = analysis.lastMove.value
  return move && [move.from, move.to]
})
const bestMoveArrow = computed<[Square, Square] | undefined>(() => {
  const uci = bestLine.value?.pv[0]
  const move = uci ? findUciMove(chess.value, uci) : undefined
  return move && [move.from, move.to]
})

watch([phase, fen, engineOn], () => {
  if (phase.value === 'analysis' && engineOn.value) engine.analyse(fen.value)
  else engine.stop()
})

/** The clicked button disappears, so focus moves to the new heading. */
async function changePhase(next: Phase) {
  phase.value = next
  await nextTick()
  const headings = document.querySelectorAll<HTMLElement>('[data-focus]')
  headings[headings.length - 1]?.focus({ preventScroll: next === 'analysis' })
}

function showNext(moveFocus = true) {
  const next = pickNextPosition(positions.value, progress.value)
  position.value = next
  answer.value = null
  promotion.value = null
  orientation.value = 'white'
  if (next) analysis.load(next.fen)
  const nextPhase = next ? 'guess' : 'summary'
  if (moveFocus) void changePhase(nextPhase)
  else phase.value = nextPhase
}

async function load() {
  phase.value = 'loading'
  try {
    positions.value = await loadPositions()
  } catch (error) {
    console.error('Could not load positions.json:', error)
    phase.value = 'error'
    return
  }
  if (positions.value.length === 0) phase.value = 'empty'
  else showNext(false)
}

function guess(verdict: Verdict) {
  if (!position.value) return
  const correct = verdict === classify(position.value.eval)
  answer.value = { answer: verdict, correct }
  recordAnswer(position.value.id, answer.value)
  void changePhase('result')
}

function skip() {
  if (!position.value) return
  recordSkip(position.value.id)
  showNext()
}

function showSkipped() {
  clearSkipped()
  showNext()
}

function resetProgress() {
  reset()
  showNext()
}

function onBoardMove(from: Square, to: Square) {
  const candidates = analysis.movesBetween(from, to)
  if (candidates.length > 1) promotion.value = candidates
  else if (candidates[0]) analysis.play(candidates[0])
  else board.value?.sync()
}

function choosePromotion(move: Move) {
  promotion.value = null
  analysis.play(move)
}

function cancelPromotion() {
  promotion.value = null
  board.value?.sync()
}

function onKeydown(event: KeyboardEvent) {
  if (phase.value !== 'analysis' || promotion.value) return
  if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return
  if (event.target instanceof HTMLInputElement) return
  if (event.key === 'ArrowLeft') analysis.goTo(ply.value - 1)
  else if (event.key === 'ArrowRight') analysis.goTo(ply.value + 1)
  else return
  event.preventDefault()
}

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  void load()
})
onUnmounted(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <header>
    <h1><span class="logo" aria-hidden="true">♞</span> Judge the Position</h1>
    <p v-if="stats.total > 0" class="stats">
      <span>Completed: <strong>{{ stats.done }} of {{ stats.total }}</strong></span>
      <span>
        Accuracy:
        <strong>{{ stats.accuracy === null ? '–' : `${stats.accuracy}%` }}</strong>
      </span>
    </p>
    <ThemeToggle />
    <progress
      v-if="stats.total > 0"
      :value="stats.done"
      :max="stats.total"
      aria-label="Completed positions"
    ></progress>
  </header>

  <main>
    <p v-if="notice" class="notice" role="status">{{ notice }}</p>

    <p v-if="phase === 'loading'" role="status">Loading positions …</p>
    <div v-else-if="phase === 'error'" role="alert">
      <p>The positions could not be loaded.</p>
      <button type="button" @click="load">Try again</button>
    </div>
    <p v-else-if="phase === 'empty'" role="status">There are no valid positions.</p>
    <SummaryPanel
      v-else-if="phase === 'summary'"
      :stats="stats"
      @show-skipped="showSkipped"
      @reset="resetProgress"
    />

    <div v-if="showsBoard && position" class="layout">
      <div class="board-column">
        <p class="turn" aria-live="polite">
          <span class="chip" :class="chess.turn() === 'w' ? 'white' : 'black'" aria-hidden="true"></span>
          {{ chess.turn() === 'w' ? 'White' : 'Black' }} to move
        </p>
        <div class="board-row">
          <ChessBoard
            ref="board"
            :key="position.id"
            :fen="fen"
            :orientation="orientation"
            :interactive="phase === 'analysis'"
            :in-check="chess.inCheck()"
            :dests="dests"
            :last-move="boardLastMove"
            :arrow="bestMoveArrow"
            @move="onBoardMove"
          />
          <div class="bar-slot">
            <EvalBar
              v-if="phase === 'analysis' && (engineOn || ending)"
              :evaluation="bestLine?.score ?? null"
              :ending="ending"
              :turn="chess.turn()"
              :flipped="orientation === 'black'"
            />
          </div>
        </div>
      </div>

      <div class="panel card" :class="{ tall: phase === 'analysis' }">
        <GuessPanel v-if="phase === 'guess'" @answer="guess" @skip="skip" />
        <template v-else-if="answer">
          <ResultPanel :position="position" :answer="answer" />
          <div class="stack actions">
            <button v-if="phase === 'result'" type="button" @click="changePhase('analysis')">
              Analyse position
            </button>
            <button type="button" class="primary" @click="showNext()">Next position</button>
          </div>
          <AnalysisPanel
            v-if="phase === 'analysis'"
            :chess="chess"
            :root-fen="rootFen"
            :moves="moves"
            :ply="ply"
            :ending="ending"
            :engine-on="engineOn"
            :engine-status="engineStatus"
            :snapshot="currentSnapshot"
            @go-to="analysis.goTo"
            @play="analysis.play"
            @flip="orientation = orientation === 'white' ? 'black' : 'white'"
            @toggle-engine="engineOn = !engineOn"
            @retry-engine="engine.retry(fen)"
          />
        </template>
      </div>
    </div>

    <PromotionDialog
      v-if="promotion"
      :moves="promotion"
      @choose="choosePromotion"
      @cancel="cancelPromotion"
    />
  </main>

  <footer>
    <a :href="repoUrl">Source code on GitHub</a>
    <a :href="`${repoUrl}/blob/main/LICENSE`">GPL-3.0</a>
    <a :href="`${repoUrl}/blob/main/THIRD_PARTY_LICENSES.md`">Third-party licenses</a>
  </footer>
</template>

<style scoped>
header,
main,
footer {
  width: min(70rem, 100% - 2rem);
  margin-inline: auto;
}
header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.4rem 1.5rem;
  padding-block: 0.5rem 0.75rem;
}
h1 {
  flex: 1;
}
.logo {
  color: var(--accent);
}
progress {
  width: 100%;
  height: 4px;
  overflow: hidden;
  border: 0;
  border-radius: 2px;
  background: var(--line);
  appearance: none;
}
progress::-webkit-progress-bar {
  background: var(--line);
}
progress::-webkit-progress-value {
  background: var(--accent);
  transition: width 0.3s;
}
progress::-moz-progress-bar {
  background: var(--accent);
}
@media (max-width: 40rem) {
  .stats {
    order: 1;
    width: 100%;
  }
  progress {
    order: 2;
  }
}
.stats {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem 1.5rem;
  margin: 0;
}
.notice {
  padding: 0.6rem 0.9rem;
  border-left: 5px solid var(--warn);
  border-radius: 8px;
  background: var(--warn-bg);
}
.layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 1.25rem;
}
.turn {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin: 0 0 0.5rem;
  font-weight: 600;
}
.board-row {
  display: grid;
  /* Space for the bar is always reserved so the board does not jump. */
  grid-template-columns: minmax(0, 1fr) 1rem;
  gap: 0.5rem;
}
.actions {
  margin-block: 0.75rem;
}
@media (min-width: 56rem) and (max-height: 50rem) {
  .panel {
    padding: 0.5rem 0.75rem;
  }
  .actions {
    margin-block: 0.4rem;
  }
}
footer {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem 1.5rem;
  margin-top: 1.25rem;
  padding-block: 1rem;
  border-top: 1px solid var(--line);
  font-size: 0.9rem;
}
@media (min-width: 56rem) {
  .layout {
    /* Viewport height minus header, turn indicator and footer. */
    --column: max(24rem, 100dvh - 9.4rem);
    grid-template-columns: minmax(0, 1fr) 25rem;
    gap: 2rem;
    align-items: start;
  }
  .board-column {
    width: 100%;
    max-width: var(--column);
    justify-self: end;
  }
  /* As tall as the board column at most, so the page itself never needs to scroll. */
  .panel {
    display: flex;
    flex-direction: column;
    max-height: calc(var(--column) + 0.5rem);
    overflow-y: auto;
  }
  .panel.tall {
    height: calc(var(--column) + 0.5rem);
  }
}
</style>
