<template>
  <div
    data-timer
    class="phase-timer"
    :class="{ critical: seconds <= CRITICAL_SECONDS }"
  >
    {{ formatted }}
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const CRITICAL_SECONDS = 10

const props = defineProps<{ seconds: number }>()

const formatted = computed(() => {
  const m = Math.floor(props.seconds / 60)
  const s = props.seconds % 60
  return `${m}:${String(s).padStart(2, '0')}`
})
</script>

<style scoped>
.phase-timer {
  color: #e0d6b8;
  font-family: 'Space Mono', monospace;
  font-size: 1.4rem;
  font-weight: bold;
  letter-spacing: 3px;
  text-shadow: 0 0 8px rgba(0, 0, 0, 0.6);
}

.phase-timer.critical {
  color: #e24b4a;
  animation: deadlock-timer-pulse 0.8s ease-in-out infinite;
}

@keyframes deadlock-timer-pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.45; }
}
</style>
