<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, shallowRef, useTemplateRef, watch } from 'vue'
import type { Move, Square } from 'chess.js'
import AnalysisPanel from './components/AnalysisPanel.vue'
import ChessBoard from './components/ChessBoard.vue'
import EvalBar from './components/EvalBar.vue'
import GuessPanel from './components/GuessPanel.vue'
import PlayerInfo from './components/PlayerInfo.vue'
import PromotionDialog from './components/PromotionDialog.vue'
import ResultPanel from './components/ResultPanel.vue'
import SummaryPanel from './components/SummaryPanel.vue'
import ThemeToggle from './components/ThemeToggle.vue'
import { useAnalysis } from './composables/useAnalysis.ts'
import { useProgress } from './composables/useProgress.ts'
import { useStockfish } from './composables/useStockfish.ts'
import { findUciMove } from './lib/chess.ts'
import { classify, type Verdict } from './lib/evaluation.ts'
import { getMaterial } from './lib/material.ts'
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
const opposite = computed(() => (orientation.value === 'white' ? 'black' : 'white'))
const material = computed(() => getMaterial(fen.value))
const sideToMove = computed(() => (chess.value.turn() === 'w' ? 'white' : 'black'))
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
  if (next) {
    analysis.load(next.fen)
    // The side to move starts at the bottom. The user can flip the board at any time.
    orientation.value = sideToMove.value
  }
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
      <span v-if="position">ID: <strong>{{ position.id }}</strong></span>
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
        <p class="visually-hidden" aria-live="polite">
          {{ sideToMove === 'white' ? 'White' : 'Black' }} to move
        </p>
        <div class="player-row top">
          <PlayerInfo
            :color="opposite"
            :player="position.game[opposite]"
            :to-move="sideToMove === opposite"
            :material="material[opposite]"
          />
          <button
            type="button"
            class="small flip"
            aria-label="Flip board"
            title="Flip board"
            @click="orientation = opposite"
          >
            ⇅ <span class="flip-text">Flip board</span>
          </button>
        </div>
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
        <div class="player-row">
          <PlayerInfo
            :color="orientation"
            :player="position.game[orientation]"
            :to-move="sideToMove === orientation"
            :material="material[orientation]"
          />
        </div>
      </div>

      <div class="panel card" :class="{ tall: phase === 'analysis' }">
        <GuessPanel
          v-if="phase === 'guess'"
          :side-to-move="sideToMove"
          @answer="guess"
          @skip="skip"
        />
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
.board-column {
  position: relative;
}
.player-row {
  /* Exactly as wide as the board: without the bar and its gap (1.5rem), rounded like the board. */
  width: round(down, 100% - 1.5rem, 8px);
  display: flex;
  align-items: center;
  gap: 0.75rem;
  height: 1.75rem;
  margin-top: 0.3rem;
}
.player-row.top {
  height: 2.25rem;
  margin: 0 0 0.3rem;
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
    /* Viewport height minus header and footer, so the page itself never needs to scroll. */
    --height: max(27rem, 100dvh - 8.9rem);
    grid-template-columns: minmax(0, 1fr) 25rem;
    gap: 2rem;
    align-items: start;
  }
  .board-column {
    width: 100%;
    /* Height minus both player rows (4.6rem) plus the evaluation bar and its gap (1.5rem). */
    max-width: calc(var(--height) - 3.1rem);
    justify-self: end;
  }
  .panel {
    display: flex;
    flex-direction: column;
    max-height: var(--height);
    overflow-y: auto;
  }
  .panel.tall {
    height: var(--height);
  }
}
/* Phones. Kept last so these rules win over the general ones above. */
@media (max-width: 40rem) {
  /* Leaves room for the player name. */
  .flip-text {
    display: none;
  }
  .flip {
    width: 2.25rem;
    padding: 0;
  }
  .stats {
    order: 1;
    width: 100%;
    /* Keeps all three values on one line. */
    column-gap: 0.75rem;
    font-size: 0.875rem;
  }
  progress {
    order: 2;
  }
  /* Two text lines per player. */
  .player-row,
  .player-row.top {
    gap: 0.5rem;
    height: 3rem;
  }
}
</style>
