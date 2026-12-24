<script setup lang="ts">
import { onMounted, useTemplateRef } from 'vue'

defineProps<{ title: string }>()
const emit = defineEmits<{ cancel: [] }>()

// The native element handles the focus trap, Escape and blocking the background.
const dialog = useTemplateRef('dialog')
onMounted(() => dialog.value?.showModal())
</script>

<template>
  <dialog ref="dialog" aria-labelledby="dialog-title" @cancel.prevent="emit('cancel')">
    <h2 id="dialog-title">{{ title }}</h2>
    <slot />
    <button type="button" class="quiet" @click="emit('cancel')">Cancel</button>
  </dialog>
</template>

<style scoped>
dialog {
  max-width: min(24rem, calc(100vw - 2rem));
  padding: 1.25rem;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: var(--surface);
  box-shadow: var(--shadow);
  color: var(--text);
}
dialog::backdrop {
  background: rgb(0 0 0 / 0.5);
}
</style>
