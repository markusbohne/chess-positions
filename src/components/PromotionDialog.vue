<script setup lang="ts">
import type { Move, PieceSymbol } from 'chess.js'
import ModalDialog from './ModalDialog.vue'

const props = defineProps<{ moves: Move[] }>()
const emit = defineEmits<{ choose: [move: Move]; cancel: [] }>()

const pieces: { type: PieceSymbol; role: string; name: string }[] = [
  { type: 'q', role: 'queen', name: 'Queen' },
  { type: 'r', role: 'rook', name: 'Rook' },
  { type: 'b', role: 'bishop', name: 'Bishop' },
  { type: 'n', role: 'knight', name: 'Knight' },
]
const color = props.moves[0]?.color === 'b' ? 'black' : 'white'

function choose(type: PieceSymbol) {
  const move = props.moves.find((candidate) => candidate.promotion === type)
  if (move) emit('choose', move)
}
</script>

<template>
  <ModalDialog title="Promote to" @cancel="emit('cancel')">
    <div class="choices">
      <button v-for="{ type, role, name } in pieces" :key="type" type="button" @click="choose(type)">
        <!-- The cg-wrap class provides the Chessground piece images. -->
        <span class="cg-wrap" aria-hidden="true"><piece :class="[role, color]" /></span>
        {{ name }}
      </button>
    </div>
  </ModalDialog>
</template>

<style scoped>
.choices {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.5rem;
  margin-bottom: 0.75rem;
}
.choices button {
  display: flex;
  flex-direction: column;
  align-items: center;
}
.cg-wrap {
  width: 56px;
  height: 56px;
  margin-bottom: 0.25rem;
  border-radius: 8px;
  /* Board colour, so white and black pieces stand out in both themes. */
  background: #c9ae88;
}
.cg-wrap piece {
  position: static;
  display: block;
  width: 100%;
  height: 100%;
}
</style>
