<template>
  <MapSelection
    v-if="showMapSelect"
    @confirm="onMapConfirm"
    @cancel="router.push('/')"
  />
  <div
    v-else
    :key="gameKey"
    class="game-container"
  >
    <canvas ref="canvasRef" />
    <RoundProgressHUD
      class="hud-overlay"
      :rounds-completed="roundsCompleted"
      :total-rounds="ROUNDS_TO_WIN"
    />
    <PhaseHUD
      class="phase-overlay"
      :phase="phaseLabel"
    />
    <!--
      Timer-HUD: sichtbar in der eigenen Angreifer-Phase UND beim wartenden
      Spectator-Spieler, der dem Gegner zuschaut. In der eigenen Defender-
      Phase nie (Defender hat kein Zeitlimit). timerSeconds == null bedeutet
      "kein Timer aktiv" und versteckt das HUD ebenfalls.
    -->
    <PhaseTimerHUD
      v-if="timerSeconds !== null && phase !== 'defender'"
      class="timer-overlay"
      :seconds="timerSeconds"
    />
    <LivesHUD
      v-if="livesTotal > 0"
      class="lives-overlay"
      :remaining="livesRemaining"
      :total="livesTotal"
    />
    <WeaponHUD
      v-if="phase === 'defender' && weaponState"
      class="weapons-overlay"
      :state="weaponState"
      @select="onWeaponSelect"
    />
    <div
      class="hit-flash-overlay"
      :class="{ flash: hitFlashing }"
      @animationend="hitFlashing = false"
    />
    <!-- Online-only overlays: canvas is never unmounted between phases -->
    <div
      v-if="waitingMessage"
      class="waiting-overlay"
    >
      <p class="waiting-text">
        {{ waitingMessage }}
      </p>
    </div>
    <!-- ESC Pause Menu -->
    <div
      v-if="paused"
      class="pause-overlay"
      @click.self="paused = false"
    >
      <div class="pause-card">
        <div class="pause-title">
          PAUSE
        </div>
        <div class="pause-section">
          <div class="pause-row">
            <span class="pause-label">Musik</span>
            <div
              class="tweak-toggle"
              :class="{ on: soundSettings.musicOn }"
              @click="onPauseMusicToggle"
            />
          </div>
          <div class="pause-row pause-row--col">
            <span class="pause-label">SFX-Lautstärke</span>
            <input
              class="pause-slider"
              type="range"
              min="0"
              max="100"
              :value="soundSettings.sfxVolume"
              @input="onPauseSfx"
            >
          </div>
          <div class="pause-row pause-row--col">
            <span class="pause-label">Musik-Lautstärke</span>
            <input
              class="pause-slider"
              type="range"
              min="0"
              max="100"
              :value="soundSettings.musicVolume"
              @input="onPauseMusic"
            >
          </div>
        </div>
        <button
          class="pause-btn pause-btn--resume"
          @click="paused = false"
        >
          Weiter spielen →
        </button>
        <button
          class="pause-btn pause-btn--exit"
          @click="onGameOverExit"
        >
          ← Zum Hauptmenü
        </button>
      </div>
    </div>

    <div
      v-if="gameOverWinner"
      class="waiting-overlay game-over-overlay"
    >
      <div
        class="game-over-card"
        :class="{ won: didIWin, lost: isOnline && !didIWin }"
      >
        <p class="game-over-title">
          {{ isOnline ? gameOverPersonalLabel : (gameOverWinner === 'attacker' ? 'ANGREIFER GEWINNT' : 'VERTEIDIGER GEWINNT') }}
        </p>
        <div
          v-if="isOnline && lobby.isRanked && eloDelta !== null"
          class="elo-delta"
        >
          <span
            class="elo-delta-value"
            :class="eloDelta >= 0 ? 'elo-positive' : 'elo-negative'"
          >
            {{ eloDelta >= 0 ? '+' : '' }}{{ eloDelta }} ELO
          </span>
          <span
            v-if="myRank !== null"
            class="rank-label"
          >
            <template v-if="myNewElo !== null">{{ myNewElo }} · </template>Rang {{ myRank }}<span
              v-if="rankTrend"
              class="rank-trend"
              :class="`rank-${rankTrend}`"
            >{{ rankTrend === 'up' ? ' ▲' : rankTrend === 'down' ? ' ▼' : ' –' }}</span>
          </span>
        </div>
        <div
          v-if="!lobby.isRanked"
          class="vote-status"
        >
          <span
            v-if="myVoted"
            class="vote-label"
          >Du hast abgestimmt ✓</span>
          <span
            v-if="opponentVoted"
            class="opponent-voted vote-label"
          >Gegner hat abgestimmt ✓</span>
        </div>
        <div class="game-over-actions">
          <button
            v-if="!lobby.isRanked"
            class="game-over-btn restart-btn"
            :disabled="myVoted"
            @click="onRestartVoteClick"
          >
            Neu starten
          </button>
          <button
            class="game-over-btn exit-btn"
            @click="onGameOverExit"
          >
            Zum Hauptmenü
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, nextTick, onMounted, onUnmounted, shallowRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import MapSelection from '@/components/MapSelection.vue'
import RoundProgressHUD from '@/components/RoundProgressHUD.vue'
import PhaseHUD from '@/components/PhaseHUD.vue'
import PhaseTimerHUD from '@/components/PhaseTimerHUD.vue'
import LivesHUD from '@/components/LivesHUD.vue'
import WeaponHUD from '@/components/WeaponHUD.vue'
import { GameEngine, ROUNDS_TO_WIN } from '@/game/GameEngine'
import type { GameHudUpdate, GameHudPhase } from '@/game/GameEngine'
import { useLobbyStore } from '@/stores/lobby'
import type { ReplayData, DefenderReplayData, WeaponKind, AttackerRoundOutcome, EffectEvent } from '@/game/types'
import { soundManager } from '@/utils/sound-manager'
import { useSoundSettings } from '@/composables/useSoundSettings'
import type { WeaponState } from '@/game/defender/weapon-selection'

const route = useRoute()
const router = useRouter()
const lobby = useLobbyStore()
const canvasRef = shallowRef<HTMLCanvasElement | null>(null)
const gameKey = ref(0)
const roundsCompleted = ref(0)
const waitingMessage = ref<string | null>(null)
const gameOverWinner = ref<'attacker' | 'defender' | null>(null)
const myVoted = ref(false)
const opponentVoted = ref(false)
const onlineMatchMapId = ref<string | null>(null)
const onlineMatchStartedAt = ref<number | null>(null)
const eloDelta = ref<number | null>(null)
const myRank = ref<number | null>(null)
const myNewElo = ref<number | null>(null)
const rankTrend = ref<'up' | 'down' | 'same' | null>(null)

const isOnline = route.query.mode === 'online'

const gameOverPersonalLabel = computed(() => {
  if (!gameOverWinner.value) return ''
  return lobby.myRole === gameOverWinner.value ? 'DU GEWINNST' : 'DU VERLIERST'
})
// Drives the win/lose colour accent on the game-over panel (online only).
const didIWin = computed(() => isOnline && lobby.myRole === gameOverWinner.value)
const showMapSelect = ref(!route.query.map && (!isOnline || false))

const phase = ref<'attacker' | 'defender' | 'transition'>('attacker')
const weaponState = ref<WeaponState | null>(null)
const livesRemaining = ref(0)
const livesTotal = ref(0)
const timerSeconds = ref<number | null>(null)
const hitFlashing = ref(false)

// Label shown by PhaseHUD. Online clients keep a fixed role for the whole match,
// so the label must stay visible even while spectating the opponent (when `phase`
// is briefly 'transition'). Local play alternates roles, so it follows `phase`.
const phaseLabel = computed<GameHudPhase>(() =>
  isOnline ? (useLobbyStore().myRole ?? 'transition') : phase.value,
)

let engine: GameEngine | null = null

const paused = ref(false)

const {
  settings: soundSettings,
  load: soundLoad,
  apply: soundApply,
  toggleMusic,
  onSfxVolume: onPauseSfx,
  onMusicVolume: onPauseMusic,
} = useSoundSettings()

function onPauseMusicToggle() {
  toggleMusic(() => {
    if (phase.value === 'defender') soundManager.playMusic('defender')
    else soundManager.playMusic('attacker', 18)
  })
}

function onEscKey(e: KeyboardEvent) {
  if (e.key === 'Escape' && !gameOverWinner.value) paused.value = !paused.value
}

onMounted(() => {
  soundLoad()
  soundApply()
  window.addEventListener('keydown', onEscKey)
})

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
  const startedAt = Date.now()
  soundManager.play('gameStart')
  soundManager.playMusic('attacker', 18)
  engine.start(
    (n) => { roundsCompleted.value = n },
    async (winner, rounds) => {
      soundManager.stopMusic()
      const durationSeconds = Math.round((Date.now() - startedAt) / 1000)
      try {
        await fetch('/api/matches', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            map_id: mapId,
            mode: 'local',
            rounds_played: rounds,
            rounds_won_attacker: winner === 'attacker' ? rounds : 0,
            rounds_won_defender: winner === 'defender' ? rounds : 0,
            result: winner === 'attacker' ? 'win' : 'loss',
            duration_seconds: durationSeconds,
          }),
        })
      } catch { /* Fehler beim Speichern soll das Spiel nicht blockieren */ }
      router.push('/')
    },
    onHud,
  )
}

// ── Map confirmation ────────────────────────────────────────────────────────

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
  lobby.waitForGameOver((winner) => {
    void enterGameOver(winner as 'attacker' | 'defender')
  })

  lobby.onRestartVote(() => { opponentVoted.value = true })

  lobby.waitForRestart(() => handleRestart())
}

async function recordOnlineMatch(winner: 'attacker' | 'defender') {
  if (!onlineMatchMapId.value) return
  const durationSeconds = onlineMatchStartedAt.value
    ? Math.round((Date.now() - onlineMatchStartedAt.value) / 1000) : 0
  const iWon = lobby.myRole === winner
  try {
    // Capture the pre-match rank so we can show whether it improved/worsened.
    let oldRank: number | null = null
    if (lobby.isRanked) {
      const beforeRes = await fetch('/api/stats/rank', { credentials: 'include' })
      if (beforeRes.ok) {
        const before = await beforeRes.json()
        oldRank = lobby.myRole === 'attacker' ? before.attackerRank : before.defenderRank
      }
    }
    const res = await fetch('/api/matches', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        map_id: onlineMatchMapId.value,
        mode: 'online',
        rounds_played: roundsCompleted.value,
        rounds_won_attacker: winner === 'attacker' ? roundsCompleted.value : 0,
        rounds_won_defender: winner === 'defender' ? roundsCompleted.value : 0,
        result: iWon ? 'win' : 'loss',
        duration_seconds: durationSeconds,
        is_ranked: lobby.isRanked,
      }),
    })
    if (res.ok && lobby.isRanked) {
      const data = await res.json()
      eloDelta.value = lobby.myRole === 'attacker' ? data.attackerEloDelta : data.defenderEloDelta
      const rankRes = await fetch('/api/stats/rank', { credentials: 'include' })
      if (rankRes.ok) {
        const rankData = await rankRes.json()
        myRank.value = lobby.myRole === 'attacker' ? rankData.attackerRank : rankData.defenderRank
        myNewElo.value = lobby.myRole === 'attacker' ? rankData.attackerElo : rankData.defenderElo
        if (oldRank !== null && myRank.value !== null) {
          // Lower rank number = better placement.
          rankTrend.value = myRank.value < oldRank ? 'up' : myRank.value > oldRank ? 'down' : 'same'
        }
      }
    }
  } catch { /* recording must not block game-over UI */ }
}

// Single entry point for game-over so every path records the match exactly once.
// Each client hits exactly one path — it either emits game:over locally or receives
// it (socket excludes the sender) — so this fires once per client, recording its own
// result and ELO delta. Previously only the receiving side recorded, so the player
// who triggered the win/loss (usually the attacker) never got an ELO update.
async function enterGameOver(winner: 'attacker' | 'defender') {
  gameOverWinner.value = winner
  await recordOnlineMatch(winner)
}

function startOnlineRoleFlow() {
  if (lobby.myRole === 'defender') {
    showMapSelect.value = false
    waitingMessage.value = 'Warte auf Kartenauswahl…'
    lobby.waitForGameStart(async (mapId) => {
      await startOnlineGame(mapId)
      runDefenderLoop()
    })
  } else {
    // Ranked matches preselect a random standard map (route.query.map): the
    // attacker skips the picker and confirms it directly. Manual lobbies have
    // no preselected map, so the attacker chooses one as before.
    const preselectedMap = route.query.map as string | undefined
    if (preselectedMap) {
      onMapConfirm(preselectedMap)
    } else {
      showMapSelect.value = true
    }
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
  phase.value = 'attacker'
  weaponState.value = null
  livesRemaining.value = 0
  livesTotal.value = 0
  timerSeconds.value = null
  hitFlashing.value = false
  eloDelta.value = null
  myRank.value = null
  myNewElo.value = null
  rankTrend.value = null
  onlineMatchMapId.value = null
  onlineMatchStartedAt.value = null
  gameKey.value++  // forces Vue to unmount/remount game-container, giving PixiJS a fresh canvas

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
  onlineMatchMapId.value = mapId
  onlineMatchStartedAt.value = Date.now()
  waitingMessage.value = null
  soundManager.play('gameStart')
  soundManager.playMusic('attacker', 18)
}

// ── Online attacker loop ───────────────────────────────────────────────────

function runAttackerLoop(defenderReplays: DefenderReplayData[] = []) {
  if (!engine) return
  engine.runAttackerRound(
    defenderReplays,
    (replay: ReplayData, outcome: AttackerRoundOutcome) => {
      onHud({ phase: 'transition' })
      // Timeout-Runden zählen nicht als gewonnen — das Teil-Replay geht trotzdem
      // an den Verteidiger.
      if (outcome === 'goal') {
        roundsCompleted.value++
        if (roundsCompleted.value >= ROUNDS_TO_WIN) {
          lobby.emitGameOver('attacker')
          void enterGameOver('attacker')
          soundManager.stopMusic()
          soundManager.play('matchWin')
          return
        }
      }
      lobby.emitAttackerReplay(replay, roundsCompleted.value)
      const spectator = engine!.startSpectator(replay)
      lobby.onLiveFrame(({ x, y, facing }) => spectator.updateLiveFrame(x, y, facing))
      lobby.onLiveShot(({ startX, startY, vx, vy }) => spectator.addLiveShotArrow(startX, startY, vx, vy))
      // Der Gegner ist jetzt als Defender am Zug — empfange seine Effekte und spiele sie ab.
      lobby.onLiveEffect((e: EffectEvent) => spectator.playEffect(e))
      lobby.waitForDefenderReply(({ defReplay }) => {
        spectator.stop()
        lobby.offLiveFrame()
        lobby.offLiveShot()
        lobby.offLiveEffect()
        engine!.showYourTurn(() => runAttackerLoop([...defenderReplays, defReplay]))
      })
    },
    () => {
      lobby.emitGameOver('defender')
      void enterGameOver('defender')
      soundManager.stopMusic()
      soundManager.play('matchLose')
    },
    (x, y, facing) => lobby.emitLiveFrame({ x, y, facing }),
    (hud) => onHud({ phase: 'attacker', attacker: hud }),
    (e: EffectEvent) => lobby.emitLiveEffect(e),
    (s: number) => lobby.emitLiveTimer(s),
  )
}

// ── Online defender loop ───────────────────────────────────────────────────

function runDefenderLoop() {
  if (!engine) return
  onHud({ phase: 'transition' })
  const spectator = engine.startSpectator(null)
  lobby.onLiveFrame(({ x, y, facing }) => spectator.updateLiveFrame(x, y, facing))
  // Während des Wartens ist der Gegner als Angreifer am Zug — empfange Effekte + Timer.
  lobby.onLiveEffect((e: EffectEvent) => spectator.playEffect(e))
  lobby.onLiveTimer((s: number) => { timerSeconds.value = s })
  lobby.waitForAttackerReplay(({ replay, roundsCompleted: n }) => {
    roundsCompleted.value = n
    spectator.stop()
    lobby.offLiveFrame()
    lobby.offLiveEffect()
    lobby.offLiveTimer()
    timerSeconds.value = null
    if (!engine) return
    engine.showYourTurn(() => {
      if (!engine) return
      soundManager.playMusic('defender')
      engine.runDefenderRound(
        replay,
        (defReplay, defenderWon) => {
          onHud({ phase: 'transition' })
          lobby.emitDefenderReplay(defReplay, defenderWon)
          runDefenderLoop()
        },
        (x, y, facing) => lobby.emitLiveFrame({ x, y, facing }),
        (startX, startY, vx, vy) => lobby.emitLiveShot({ startX, startY, vx, vy }),
        (hud) => onHud({ phase: 'defender', defender: hud }),
        (e: EffectEvent) => lobby.emitLiveEffect(e),
      )
    })
  })
}

function onRestartVoteClick() {
  lobby.emitRestartVote()
  myVoted.value = true
}

function onGameOverExit() {
  soundManager.stopMusic()
  lobby.disconnect()
  router.push('/')
}

// ── HUD callbacks (local mode) ──────────────────────────────────────────────

function onHud(s: GameHudUpdate) {
  const prev = phase.value
  phase.value = s.phase
  if (s.phase === 'defender' && prev !== 'defender') soundManager.playMusic('defender')
  if (s.phase === 'attacker'  && prev !== 'attacker')  soundManager.playMusic('attacker', 18)
  if (s.phase === 'transition') {
    weaponState.value = null
    timerSeconds.value = null
    return
  }
  if (s.defender) {
    weaponState.value     = s.defender.weapons
    livesRemaining.value  = s.defender.lives.remaining
    livesTotal.value      = s.defender.lives.total
    timerSeconds.value    = null
  } else if (s.attacker) {
    weaponState.value     = null
    livesRemaining.value  = s.attacker.lives.remaining
    livesTotal.value      = s.attacker.lives.total
    timerSeconds.value    = s.attacker.timerSeconds
  }
}

watch(livesRemaining, (newV, oldV) => {
  if (oldV !== undefined && newV < oldV) {
    hitFlashing.value = false
    requestAnimationFrame(() => { hitFlashing.value = true })
  }
})

function onWeaponSelect(kind: WeaponKind) {
  engine?.selectWeapon(kind)
}

onUnmounted(() => {
  engine?.destroy()
  window.removeEventListener('keydown', onEscKey)
  soundManager.stopMusic()
})
</script>

<style scoped>
/* ── Pause Menu ─────────────────────────────────────────────────────────── */
.pause-overlay {
  position: fixed; inset: 0; z-index: 80;
  background: rgba(26, 26, 24, 0.85);
  display: flex; align-items: center; justify-content: center;
}
.pause-card {
  background: #2C2C2A; border: 3px solid #F0EDE6;
  padding: 40px 48px; min-width: 320px; position: relative;
}
.pause-card::after {
  content: ''; position: absolute; bottom: -7px; right: -7px;
  width: 100%; height: 100%; border: 3px solid #1D9E75; z-index: -1;
}
.pause-title {
  font-size: 28px; font-weight: 700; letter-spacing: 0.1em;
  text-transform: uppercase; color: #F0EDE6; margin-bottom: 28px;
}
.pause-section { margin-bottom: 28px; }
.pause-row {
  display: flex; align-items: center; justify-content: space-between;
  margin-bottom: 16px; gap: 12px;
}
.pause-row--col { flex-direction: column; align-items: flex-start; gap: 8px; }
.pause-label {
  font-family: 'Space Mono', monospace; font-size: 10px;
  color: #9B9891; letter-spacing: 0.18em; text-transform: uppercase;
}
.pause-slider {
  width: 100%; accent-color: #1D9E75; cursor: pointer;
}
.tweak-toggle {
  width: 36px; height: 20px; border: 2px solid #9B9891;
  background: transparent; cursor: pointer; position: relative;
  flex-shrink: 0; transition: border-color 0.15s;
}
.tweak-toggle.on { border-color: #1D9E75; }
.tweak-toggle::after {
  content: ''; position: absolute; top: 2px; left: 2px;
  width: 12px; height: 12px; background: #9B9891;
  transition: left 0.15s, background 0.15s;
}
.tweak-toggle.on::after { left: 18px; background: #1D9E75; }
.pause-btn {
  display: block; width: 100%; margin-top: 10px;
  font-family: 'Space Grotesk', sans-serif; font-size: 14px; font-weight: 700;
  letter-spacing: 0.12em; text-transform: uppercase; padding: 13px;
  border: 3px solid; cursor: pointer; transition: background 0.12s, color 0.12s;
}
.pause-btn--resume {
  border-color: #1D9E75; background: #1D9E75; color: #2C2C2A;
}
.pause-btn--resume:hover { background: transparent; color: #1D9E75; }
.pause-btn--exit {
  border-color: #9B9891; background: transparent; color: #9B9891;
}
.pause-btn--exit:hover { background: #9B9891; color: #2C2C2A; }

/* ── Game container ─────────────────────────────────────────────────────── */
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

.phase-overlay {
  position: absolute;
  top: 84px;
  left: 50%;
  transform: translateX(-50%);
  pointer-events: none;
}

.timer-overlay {
  position: absolute;
  top: 116px;
  left: 50%;
  transform: translateX(-50%);
  pointer-events: none;
}

.lives-overlay {
  position: absolute;
  top: 16px;
  right: 16px;
}

.weapons-overlay {
  position: absolute;
  bottom: 24px;
  left: 50%;
  transform: translateX(-50%);
}

/* — Treffer-Flash — kürzer und subtiler als der Menü-Flash (300ms statt 600ms) — */
.hit-flash-overlay {
  position: absolute; inset: 0; z-index: 50;
  background: #E24B4A;
  opacity: 0;
  pointer-events: none;
  mix-blend-mode: screen;
}
.hit-flash-overlay.flash { animation: deadlock-hit-flash 0.3s ease-out forwards; }
@keyframes deadlock-hit-flash {
  0%   { opacity: 0.45; }
  100% { opacity: 0; }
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

/* Game-over: dim the canvas and float a panel card on top (matches the pause menu). */
.game-over-overlay {
  background: rgba(26, 26, 24, 0.85);
  z-index: 60;
}

.game-over-card {
  position: relative;
  background: #2C2C2A;
  border: 3px solid #F0EDE6;
  padding: 40px 48px;
  min-width: 340px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1.4rem;
  text-align: center;
}
/* Offset accent border — violet by default, green on win, red on loss. */
.game-over-card::after {
  content: '';
  position: absolute;
  bottom: -7px; right: -7px;
  width: 100%; height: 100%;
  border: 3px solid #7F77DD;
  z-index: -1;
}
.game-over-card.won::after  { border-color: #1D9E75; }
.game-over-card.lost::after { border-color: #E24B4A; }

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
  align-items: stretch;
  gap: 0.75rem;
  width: 100%;
  margin-top: 0.4rem;
}

.game-over-btn {
  display: block;
  width: 100%;
  padding: 13px;
  border: 3px solid;
  background: transparent;
  font-family: 'Space Grotesk', sans-serif;
  font-size: 14px;
  font-weight: 700;
  letter-spacing: 0.12em;
  cursor: pointer;
  text-transform: uppercase;
  transition: background 0.12s, color 0.12s;
}

/* Primary action: return to menu (filled). */
.exit-btn {
  border-color: #7F77DD;
  background: #7F77DD;
  color: #2C2C2A;
}
.exit-btn:hover {
  background: transparent;
  color: #7F77DD;
}

/* Secondary action: restart vote (outline). */
.restart-btn {
  border-color: #9B9891;
  color: #9B9891;
}
.restart-btn:hover:not(:disabled) {
  background: #9B9891;
  color: #2C2C2A;
}
.restart-btn:disabled {
  opacity: 0.5;
  cursor: default;
}

.game-over-title {
  color: #F0EDE6;
  font-size: 1.5rem;
  font-family: 'Press Start 2P', monospace;
  letter-spacing: 0.05em;
  line-height: 1.4;
}
.game-over-card.won  .game-over-title { color: #1D9E75; }
.game-over-card.lost .game-over-title { color: #E24B4A; }

.elo-delta {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.35rem;
}

.elo-delta-value {
  font-family: 'Space Mono', monospace;
  font-size: 1.9rem;
  font-weight: bold;
  letter-spacing: 2px;
}

.elo-positive { color: #1D9E75; }
.elo-negative { color: #E24B4A; }

.rank-label {
  font-family: 'Space Grotesk', sans-serif;
  font-size: 0.85rem;
  color: #9B9891;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}

/* Rank movement: up = improved (green), down = worse (red), same = neutral. */
.rank-trend { font-weight: 700; }
.rank-up   { color: #1D9E75; }
.rank-down { color: #E24B4A; }
.rank-same { color: #9B9891; }
</style>
