<template>
  <MapSelection
    v-if="showMapSelect"
    @confirm="onMapConfirm"
    @cancel="router.push('/')"
  />
  <div v-else-if="waitingMessage" class="waiting-overlay">
    <p class="waiting-text">{{ waitingMessage }}</p>
  </div>
  <div v-else class="game-container">
    <canvas ref="canvasRef" />
    <RoundProgressHUD
      class="hud-overlay"
      :rounds-completed="roundsCompleted"
      :total-rounds="ROUNDS_TO_WIN"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, nextTick, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import MapSelection from '@/components/MapSelection.vue'
import RoundProgressHUD from '@/components/RoundProgressHUD.vue'
import { GameEngine, ROUNDS_TO_WIN } from '@/game/GameEngine'
import { useLobbyStore } from '@/stores/lobby'
import type { ReplayData, DefenderReplayData } from '@/game/types'

const route = useRoute()
const router = useRouter()
const canvasRef = ref<HTMLCanvasElement | null>(null)
const roundsCompleted = ref(0)
const waitingMessage = ref<string | null>(null)

const isOnline = route.query.mode === 'online'
const showMapSelect = ref(!route.query.map && (!isOnline || false))

let engine: GameEngine | null = null

// ── Local mode ─────────────────────────────────────────────────────────────

if (!isOnline) {
  if (!route.query.map) {
    // showMapSelect already true — wait for onMapConfirm
  } else {
    nextTick(() => initLocalGame(route.query.map as string))
  }
}

async function initLocalGame(mapId: string) {
  if (!canvasRef.value) return
  engine = new GameEngine(canvasRef.value)
  await engine.init()
  await engine.loadMap(mapId)
  engine.start(
    (n) => { roundsCompleted.value = n },
    () => { router.push('/') },
  )
}

async function onMapConfirm(mapId: string) {
  if (isOnline) {
    const lobby = useLobbyStore()
    lobby.emitMapSelected(mapId)
    showMapSelect.value = false
    waitingMessage.value = 'Warte auf Gegner…'
    lobby.waitForGameStart(async (confirmedMapId) => {
      await startOnlineGame(confirmedMapId)
      runAttackerLoop()
    })
    return
  }
  showMapSelect.value = false
  await nextTick()
  await initLocalGame(mapId)
}

// ── Online mode ─────────────────────────────────────────────────────────────

if (isOnline) {
  const lobby = useLobbyStore()

  lobby.waitForGameOver((winner) => {
    waitingMessage.value = winner === 'attacker' ? 'Angreifer gewinnt!' : 'Verteidiger gewinnt!'
  })

  if (lobby.myRole === 'defender') {
    showMapSelect.value = false
    waitingMessage.value = 'Warte auf Kartenauswahl…'
    lobby.waitForGameStart(async (mapId) => {
      await startOnlineGame(mapId)
      runDefenderLoop()
    })
  } else {
    // attacker: show MapSelection
    showMapSelect.value = true
  }
}

async function startOnlineGame(mapId: string) {
  waitingMessage.value = null  // reveal canvas before nextTick so canvasRef is set
  await nextTick()
  if (!canvasRef.value) return
  engine = new GameEngine(canvasRef.value)
  await engine.init()
  await engine.loadMap(mapId)
}

// ── Online attacker loop ───────────────────────────────────────────────────

function runAttackerLoop(defenderReplays: DefenderReplayData[] = []) {
  if (!engine) return
  engine.runAttackerRound(
    defenderReplays,
    (replay: ReplayData) => {
      roundsCompleted.value++
      if (roundsCompleted.value >= ROUNDS_TO_WIN) {
        const lobby = useLobbyStore()
        lobby.emitGameOver('attacker')
        waitingMessage.value = 'Du hast gewonnen!'
        return
      }
      waitingMessage.value = 'Warte auf Gegner…'
      const lobby = useLobbyStore()
      lobby.emitAttackerReplay(replay)
      lobby.waitForDefenderReply(({ defReplay, defenderWon }) => {
        waitingMessage.value = null
        const nextReplays = defenderWon ? [...defenderReplays, defReplay] : defenderReplays
        runAttackerLoop(nextReplays)
      })
    },
    () => {
      const lobby = useLobbyStore()
      lobby.emitGameOver('defender')
      waitingMessage.value = 'Verteidiger gewinnt!'
    },
  )
}

// ── Online defender loop ───────────────────────────────────────────────────

function runDefenderLoop() {
  const lobby = useLobbyStore()
  waitingMessage.value = 'Warte auf Angreifer…'
  lobby.waitForAttackerReplay((replay: unknown) => {
    waitingMessage.value = null
    if (!engine) return
    engine.runDefenderRound(
      replay as ReplayData,
      (defReplay, defenderWon) => {
        lobby.emitDefenderReplay(defReplay, defenderWon)
        runDefenderLoop()
      },
    )
  })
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

.hud-overlay {
  position: absolute;
  top: 16px;
  left: 50%;
  transform: translateX(-50%);
  pointer-events: none;
}

.waiting-overlay {
  position: fixed; inset: 0;
  background: #1A1A18;
  display: flex; align-items: center; justify-content: center;
}

.waiting-text {
  color: #e0d6b8;
  font-size: 1.5rem;
  font-family: 'Press Start 2P', monospace;
}
</style>
