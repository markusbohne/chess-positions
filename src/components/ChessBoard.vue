<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'
import { Chessground } from '@lichess-org/chessground'
import type { Api } from '@lichess-org/chessground/api'
import type { Config } from '@lichess-org/chessground/config'
import type { Color, Key } from '@lichess-org/chessground/types'
import type { Square } from 'chess.js'
import { describePosition } from '../lib/chess.ts'

const props = defineProps<{
  fen: string
  orientation: Color
  /** Locked boards react to neither mouse nor touch. */
  interactive: boolean
  inCheck: boolean
  dests?: Map<Square, Square[]>
  lastMove?: [Square, Square]
  arrow?: [Square, Square]
}>()
const emit = defineEmits<{ move: [from: Square, to: Square] }>()

const host = useTemplateRef('host')
let ground: Api | null = null

const description = computed(() => describePosition(props.fen))

function boardConfig(): Config {
  const turnColor: Color = props.fen.split(' ')[1] === 'b' ? 'black' : 'white'
  return {
    fen: props.fen,
    orientation: props.orientation,
    turnColor,
    check: props.inCheck ? turnColor : false,
    lastMove: props.lastMove,
    movable: {
      free: false,
      color: props.interactive ? turnColor : undefined,
      dests: props.dests ?? new Map(),
    },
  }
}

const arrowShapes = () =>
  props.arrow ? [{ orig: props.arrow[0], dest: props.arrow[1], brush: 'green' }] : []

// Chessground binds mouse and touch only on creation, so locking and unlocking recreates the
// board.
function mount() {
  ground?.destroy()
  if (!host.value) return
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const config = boardConfig()
  ground = Chessground(host.value, {
    ...config,
    viewOnly: !props.interactive,
    animation: { enabled: !reducedMotion },
    premovable: { enabled: false },
    movable: {
      ...config.movable,
      events: { after: (from: Key, to: Key) => emit('move', from as Square, to as Square) },
    },
    drawable: { enabled: props.interactive, autoShapes: arrowShapes() },
  })
}

/** Resets the pieces to match the props, e.g. after a cancelled promotion. */
function sync() {
  ground?.set(boardConfig())
}

onMounted(mount)
onBeforeUnmount(() => ground?.destroy())
watch(() => props.interactive, mount, { flush: 'post' })
watch(() => [props.fen, props.orientation, props.inCheck, props.dests, props.lastMove], sync)
watch(
  () => props.arrow?.join(),
  () => ground?.setAutoShapes(arrowShapes()),
)

defineExpose({ sync })
</script>

<template>
  <div class="board">
    <div ref="host" class="board-host" aria-hidden="true"></div>
    <p class="visually-hidden">{{ description }}</p>
  </div>
</template>

<style scoped>
.board {
  position: relative;
  /* Chessground rounds squares down to whole pixels. This keeps the bar as tall as the board. */
  width: round(down, 100%, 8px);
  aspect-ratio: 1;
  container-type: inline-size;
}
/* Chessground offsets coordinates by fixed pixels, on small boards into the next square. */
.board :deep(coords.files) {
  left: calc(6.25cqw - 9px);
}
.board :deep(coords.ranks) {
  top: calc(9px - 6.25cqw);
}
.board-host {
  width: 100%;
  height: 100%;
}
.board :deep(cg-board) {
  border-radius: 5px;
  box-shadow: var(--shadow);
}
</style>
