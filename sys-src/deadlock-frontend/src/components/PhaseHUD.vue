<template>
  <div
    v-if="label"
    class="phase-hud"
    :class="phase"
  >
    {{ label }}
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { GameHudPhase } from '@/game/GameEngine'

const props = defineProps<{
  phase: GameHudPhase
}>()

// No label during the brief 'transition' between phases (countdown is on screen).
const label = computed(() => {
  if (props.phase === 'attacker') return 'Angreifer'
  if (props.phase === 'defender') return 'Verteidiger'
  return ''
})
</script>

<style scoped>
.phase-hud {
  font-family: 'Press Start 2P', monospace;
  font-size: 0.7rem;
  letter-spacing: 1px;
  text-transform: uppercase;
  color: #e0d6b8;
  padding: 0.4rem 0.9rem;
  border: 2px solid #7F77DD;
  border-radius: 4px;
  background: rgba(26, 26, 24, 0.7);
  pointer-events: none;
  white-space: nowrap;
}

.phase-hud.defender {
  color: #7F77DD;
}
</style>
