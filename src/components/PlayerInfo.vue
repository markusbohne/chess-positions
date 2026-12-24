<script setup lang="ts">
import { computed } from 'vue'
import type { Player } from '../lib/game.ts'
import type { MaterialPiece, MaterialSurplus } from '../lib/material.ts'

const props = defineProps<{
  color: 'white' | 'black'
  player?: Player
  toMove: boolean
  material: MaterialSurplus
}>()

const PIECES: Record<MaterialPiece, { symbol: string; name: string }> = {
  q: { symbol: '♛', name: 'queen' },
  r: { symbol: '♜', name: 'rook' },
  b: { symbol: '♝', name: 'bishop' },
  n: { symbol: '♞', name: 'knight' },
  p: { symbol: '♟', name: 'pawn' },
}
/** Keeps browsers from drawing the pawn as an emoji. */
const TEXT_STYLE = '\uFE0E'

const materialLabel = computed(() => {
  const { pieces, lead } = props.material
  const list = pieces.map(({ type, count }) => `${count} ${PIECES[type].name}${count > 1 ? 's' : ''}`)
  return `Extra material: ${list.join(', ')}${lead > 0 ? ` (+${lead})` : ''}`
})
</script>

<template>
  <div class="player" :class="{ active: toMove }">
    <span class="chip" :class="color" aria-hidden="true"></span>
    <!-- With a known name the colour is only shown by the chip, so screen readers need the text. -->
    <span v-if="player?.name" class="visually-hidden">{{ color === 'white' ? 'White' : 'Black' }}:</span>
    <span class="info">
      <span class="who">
        <span v-if="player?.title" class="title">{{ player.title }}</span>
        <strong class="name" :title="player?.name">{{
          player?.name ?? (color === 'white' ? 'White' : 'Black')
        }}</strong>
      </span>
      <span class="facts">
        <span v-if="player?.elo" class="muted">{{ player.elo }}</span>
        <span
          v-if="material.pieces.length > 0"
          class="material"
          role="img"
          :aria-label="materialLabel"
          :title="materialLabel"
        >
          <span v-for="{ type, count } in material.pieces" :key="type" class="group">
            <span v-for="n in count" :key="n" class="piece">{{ PIECES[type].symbol + TEXT_STYLE }}</span>
          </span>
          <span v-if="material.lead > 0" class="lead">+{{ material.lead }}</span>
        </span>
      </span>
    </span>
    <span v-if="toMove" class="to-move">to move</span>
  </div>
</template>

<style scoped>
.player {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 0.5rem;
  min-width: 0;
  height: 100%;
  padding-inline: 0.6rem;
  border-radius: 8px;
  white-space: nowrap;
}
.info,
.who,
.facts {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-width: 0;
}
.facts {
  flex: none;
}
.title {
  color: var(--accent);
  font-weight: 700;
}
.name {
  overflow: hidden;
  text-overflow: ellipsis;
}
.material {
  display: flex;
  align-items: center;
  gap: 0.2rem;
}
.piece {
  font-size: 1.15rem;
  line-height: 1;
}
/* Pieces of the same kind overlap to save space. */
.piece + .piece {
  margin-left: -0.45rem;
}
.lead {
  margin-left: 0.15rem;
  font-size: 0.9rem;
  font-weight: 700;
}
/* The whole row is filled, so the side to move is obvious at a glance. */
.active {
  background: var(--accent);
  color: var(--on-accent);
}
.active .title,
.active .muted {
  color: inherit;
}
.to-move {
  margin-left: auto;
  font-weight: 700;
}
/* Two lines on phones: name on top, rating and material below. */
@media (max-width: 40rem) {
  .info {
    flex-direction: column;
    align-items: flex-start;
    gap: 0;
    line-height: 1.25;
  }
  .who {
    max-width: 100%;
  }
  .facts {
    min-height: 1.25rem;
    font-size: 0.9rem;
  }
}
</style>
