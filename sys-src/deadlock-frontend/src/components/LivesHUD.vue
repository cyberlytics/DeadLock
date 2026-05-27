<template>
  <div class="lives-hud">
    <span
      v-for="i in total"
      :key="i"
      data-life
      :class="['life', { filled: i <= clamped }]"
    >&hearts;</span>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ remaining: number; total: number }>()
const clamped = computed(() => Math.max(0, Math.min(props.remaining, props.total)))
</script>

<style scoped>
.lives-hud {
  display: flex;
  gap: 4px;
  padding: 6px 10px;
  background: rgba(26, 26, 24, 0.85);
  border-radius: 6px;
  border: 1px solid #2A2A28;
  font-family: 'Space Mono', monospace;
}

.life {
  font-size: 20px;
  color: #4A3A38;
  text-shadow: 0 0 4px transparent;
  transition: color 120ms ease-out;
}

.life.filled {
  color: #E24B4A;
  text-shadow: 0 0 4px rgba(226, 75, 74, 0.5);
}
</style>
