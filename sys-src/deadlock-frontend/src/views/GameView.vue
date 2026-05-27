<template>
  <MapSelection
    v-if="showMapSelect"
    @confirm="onMapConfirm"
    @cancel="router.push('/')"
  />
  <div v-else :key="gameKey" class="game-container">
    <canvas ref="canvasRef" />
    <RoundProgressHUD
      class="hud-overlay"
      :rounds-completed="roundsCompleted"
      :total-rounds="ROUNDS_TO_WIN"
    />
    <!-- Overlay sits on top of canvas — canvas is never unmounted between phases -->
    <div v-if="waitingMessage" class="waiting-overlay">
      <p class="waiting-text">{{ waitingMessage }}</p>
    </div>
    <div v-if="gameOverWinner" class="waiting-overlay game-over-overlay">
      <p class="waiting-text">{{ gameOverWinner === 'attacker' ? 'ANGREIFER GEWINNT' : 'VERTEIDIGER GEWINNT' }}</p>
      <div class="vote-status">
        <span v-if="myVoted" class="vote-label">Du hast abgestimmt ✓</span>
        <span v-if="opponentVoted" class="opponent-voted vote-label">Gegner hat abgestimmt ✓</span>
      </div>
      <div class="game-over-actions">
        <button class="game-over-btn restart-btn" :disabled="myVoted" @click="onRestartVoteClick">Neu starten</button>
        <button class="game-over-btn exit-btn" @click="onGameOverExit">Zum Hauptmenü</button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, nextTick, onUnmounted, shallowRef } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import MapSelection from '@/components/MapSelection.vue'
import RoundProgressHUD from '@/components/RoundProgressHUD.vue'
import { GameEngine, ROUNDS_TO_WIN } from '@/game/GameEngine'
import { useLobbyStore } from '@/stores/lobby'
import type { ReplayData, DefenderReplayData } from '@/game/types'

const route = useRoute()
const router = useRouter()
const canvasRef = shallowRef<HTMLCanvasElement | null>(null)
const gameKey = ref(0)
const roundsCompleted = ref(0)
const waitingMessage = ref<string | null>(null)
const gameOverWinner = ref<'attacker' | 'defender' | null>(null)
const myVoted = ref(false)
const opponentVoted = ref(false)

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

function registerOnlineListeners() {
  const lobby = useLobbyStore()

  lobby.waitForGameOver((winner) => {
    gameOverWinner.value = winner as 'attacker' | 'defender'
  })

  lobby.onRestartVote(() => { opponentVoted.value = true })

  lobby.waitForRestart(() => handleRestart())
}

function startOnlineRoleFlow() {
  const lobby = useLobbyStore()
  if (lobby.myRole === 'defender') {
    showMapSelect.value = false
    waitingMessage.value = 'Warte auf Kartenauswahl…'
    lobby.waitForGameStart(async (mapId) => {
      await startOnlineGame(mapId)
      runDefenderLoop()
    })
  } else {
    showMapSelect.value = true
  }
}

if (isOnline) {
  registerOnlineListeners()
  startOnlineRoleFlow()
}

function handleRestart() {
  engine?.destroy()
  engine = null
  roundsCompleted.value = 0
  gameOverWinner.value = null
  myVoted.value = false
  opponentVoted.value = false
  gameKey.value++  // forces Vue to unmount/remount game-container, giving PixiJS a fresh canvas

  const lobby = useLobbyStore()
  lobby.resetGameChannels()
  registerOnlineListeners()
  startOnlineRoleFlow()
}

async function startOnlineGame(mapId: string) {
  await nextTick()  // canvas is already in DOM (overlay sits on top of it)
  if (!canvasRef.value) return
  engine = new GameEngine(canvasRef.value)
  await engine.init()
  await engine.loadMap(mapId)
  waitingMessage.value = null
}

// ── Online attacker loop ───────────────────────────────────────────────────

function runAttackerLoop(defenderReplays: DefenderReplayData[] = []) {
  if (!engine) return
  const lobby = useLobbyStore()
  engine.runAttackerRound(
    defenderReplays,
    (replay: ReplayData) => {
      roundsCompleted.value++
      if (roundsCompleted.value >= ROUNDS_TO_WIN) {
        lobby.emitGameOver('attacker')
        gameOverWinner.value = 'attacker'
        return
      }
      lobby.emitAttackerReplay(replay)
      const spectator = engine!.startSpectator(replay)
      lobby.onLiveFrame(({ x, y, facing }) => spectator.updateLiveFrame(x, y, facing))
      lobby.onLiveShot(({ startX, startY, vx, vy }) => spectator.addLiveShotArrow(startX, startY, vx, vy))
      lobby.waitForDefenderReply(({ defReplay }) => {
        spectator.stop()
        lobby.offLiveFrame()
        lobby.offLiveShot()
        engine!.showYourTurn(() => runAttackerLoop([...defenderReplays, defReplay]))
      })
    },
    () => {
      lobby.emitGameOver('defender')
      gameOverWinner.value = 'defender'
    },
    (x, y, facing) => lobby.emitLiveFrame({ x, y, facing }),
  )
}

// ── Online defender loop ───────────────────────────────────────────────────

function runDefenderLoop() {
  if (!engine) return
  const lobby = useLobbyStore()
  const spectator = engine.startSpectator(null)
  lobby.onLiveFrame(({ x, y, facing }) => spectator.updateLiveFrame(x, y, facing))
  lobby.waitForAttackerReplay((replay: unknown) => {
    spectator.stop()
    lobby.offLiveFrame()
    if (!engine) return
    engine.showYourTurn(() => {
      if (!engine) return
      engine.runDefenderRound(
        replay as ReplayData,
        (defReplay, defenderWon) => {
          lobby.emitDefenderReplay(defReplay, defenderWon)
          runDefenderLoop()
        },
        (x, y, facing) => lobby.emitLiveFrame({ x, y, facing }),
        (startX, startY, vx, vy) => lobby.emitLiveShot({ startX, startY, vx, vy }),
      )
    })
  })
}

function onRestartVoteClick() {
  const lobby = useLobbyStore()
  lobby.emitRestartVote()
  myVoted.value = true
}

function onGameOverExit() {
  const lobby = useLobbyStore()
  lobby.disconnect()
  router.push('/')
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
  position: absolute; inset: 0;
  background: #1A1A18;
  display: flex; align-items: center; justify-content: center;
  z-index: 10;
}

.waiting-text {
  color: #e0d6b8;
  font-size: 1.5rem;
  font-family: 'Press Start 2P', monospace;
}

.game-over-overlay {
  flex-direction: column;
  gap: 1.5rem;
}

.vote-status {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.4rem;
  min-height: 2.4rem;
}

.vote-label {
  color: #7F77DD;
  font-family: 'Space Mono', monospace;
  font-size: 0.75rem;
  letter-spacing: 1px;
}

.game-over-actions {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1rem;
}

.game-over-btn {
  padding: 0.75rem 2rem;
  background: transparent;
  border: 2px solid #7F77DD;
  color: #7F77DD;
  font-family: 'Space Mono', monospace;
  font-size: 0.9rem;
  font-weight: bold;
  letter-spacing: 2px;
  cursor: pointer;
  text-transform: uppercase;
}

.game-over-btn:hover {
  background: #7F77DD;
  color: #1A1A18;
}
</style>
