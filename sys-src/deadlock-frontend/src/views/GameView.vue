<template>
  <div class="game-container">
    <HUD :score="score" :phase="currentPhase" :round="currentRound" />
    <canvas ref="canvasRef" />
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import { useRoute } from 'vue-router'
import HUD from '@/components/HUD.vue'
import { GameEngine } from '@/game/GameEngine'
import type { GameMode } from '@/game/types'

const route = useRoute()
const canvasRef = ref<HTMLCanvasElement | null>(null)
const currentPhase = ref<'attacker' | 'defender'>('attacker')
const currentRound = ref(1)
const score = ref({ player1: 0, player2: 0 })

let engine: GameEngine | null = null

onMounted(async () => {
  if (!canvasRef.value) return
  engine = new GameEngine(canvasRef.value, route.query.mode as GameMode ?? 'local')
  await engine.init()
  engine.on('phase-change', (phase: 'attacker' | 'defender') => { currentPhase.value = phase })
  engine.on('round-change', (round: number) => { currentRound.value = round })
  engine.on('score-update', (s: typeof score.value) => { score.value = s })
  engine.start()
})

onUnmounted(() => engine?.destroy())
</script>
