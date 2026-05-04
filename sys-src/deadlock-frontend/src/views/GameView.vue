<template>
  <MapSelection
    v-if="showMapSelect"
    @confirm="onMapConfirm"
    @cancel="router.push('/')"
  />
  <div v-else class="game-container">
    <canvas ref="canvasRef" />
  </div>
</template>

<script setup lang="ts">
import { ref, nextTick, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import MapSelection from '@/components/MapSelection.vue'
import { GameEngine } from '@/game/GameEngine'

const route = useRoute()
const router = useRouter()
const canvasRef = ref<HTMLCanvasElement | null>(null)
const showMapSelect = ref(!route.query.map)

let engine: GameEngine | null = null

if (!showMapSelect.value) {
  nextTick(() => initGame(route.query.map as string))
}

async function onMapConfirm(mapId: string) {
  showMapSelect.value = false
  await nextTick()
  await initGame(mapId)
}

async function initGame(mapId: string) {
  if (!canvasRef.value) return
  engine = new GameEngine(canvasRef.value)
  await engine.init()
  await engine.loadMap(mapId)
  engine.start()
}

onUnmounted(() => engine?.destroy())
</script>

<style scoped>
.game-container {
  position: fixed; inset: 0;
  background: #1A1A18;
  display: flex; flex-direction: column;
}
canvas {
  flex: 1; display: block; width: 100%; height: 100%;
}
</style>
