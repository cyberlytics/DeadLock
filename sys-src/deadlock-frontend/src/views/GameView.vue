<template>
  <MapSelection
    v-if="showMapSelect"
    :mode="gameMode"
    @confirm="onMapConfirm"
    @cancel="router.push('/')"
  />
  <div v-else class="game-container">
    <HUD :score="score" :phase="currentPhase" :round="currentRound" />
    <canvas ref="canvasRef" />
  </div>
</template>

<script setup lang="ts">
import { ref, nextTick, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import HUD from '@/components/HUD.vue'
import MapSelection from '@/components/MapSelection.vue'
import { GameEngine } from '@/game/GameEngine'
import type { GameMode } from '@/game/types'

const route = useRoute()
const router = useRouter()
const canvasRef = ref<HTMLCanvasElement | null>(null)
const currentPhase = ref<'attacker' | 'defender'>('attacker')
const currentRound = ref(1)
const score = ref({ player1: 0, player2: 0 })

const gameMode = (route.query.mode as GameMode) ?? 'local'
const showMapSelect = ref(!route.query.map)

let engine: GameEngine | null = null

if (!showMapSelect.value) {
  // Map was pre-selected via query param (e.g. Quick Match)
  nextTick(() => initGame(route.query.map as string))
}

async function onMapConfirm(mapId: string) {
  showMapSelect.value = false
  await nextTick()
  await initGame(mapId)
}

async function initGame(mapId: string) {
  if (!canvasRef.value) return
  engine = new GameEngine(canvasRef.value, gameMode)
  await engine.init()
  await engine.loadMap(mapId)
  engine.on('phase-change', (p) => { currentPhase.value = p as 'attacker' | 'defender' })
  engine.on('round-change', (r) => { currentRound.value = r as number })
  engine.on('score-update', (s) => { score.value = s as typeof score.value })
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
