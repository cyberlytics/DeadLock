<template>
  <MapSelection
    v-if="showMapSelect"
    @confirm="onMapConfirm"
    @cancel="router.push('/')"
  />
  <div v-else class="game-container">
    <canvas ref="canvasRef" />
    <RoundProgressHUD
      class="hud-overlay"
      :rounds-completed="roundsCompleted"
      :total-rounds="ROUNDS_TO_WIN"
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
    <!-- US2: Treffer-Feedback — kurzer roter Schleier wenn ein Leben verloren geht.
         Selbe Bild-Sprache wie der Menü-Übergang in MainMenuView. -->
    <div
      class="hit-flash-overlay"
      :class="{ flash: hitFlashing }"
      @animationend="hitFlashing = false"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, nextTick, onUnmounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import MapSelection from '@/components/MapSelection.vue'
import RoundProgressHUD from '@/components/RoundProgressHUD.vue'
import LivesHUD from '@/components/LivesHUD.vue'
import WeaponHUD from '@/components/WeaponHUD.vue'
import { GameEngine, ROUNDS_TO_WIN } from '@/game/GameEngine'
import type { GameHudUpdate } from '@/game/GameEngine'
import type { WeaponState } from '@/game/defender/weapon-selection'
import type { WeaponKind } from '@/game/types'

const route = useRoute()
const router = useRouter()
const canvasRef = ref<HTMLCanvasElement | null>(null)
const showMapSelect = ref(!route.query.map)
const roundsCompleted = ref(0)

const phase = ref<'attacker' | 'defender' | 'transition'>('attacker')
const weaponState = ref<WeaponState | null>(null)
const livesRemaining = ref(0)
const livesTotal = ref(0)
const hitFlashing = ref(false)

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
  engine.start(
    (n) => { roundsCompleted.value = n },
    () => { router.push('/') },
    onHud,
  )
}

function onHud(s: GameHudUpdate) {
  phase.value = s.phase
  if (s.phase === 'transition') {
    // Während Phasen-Wechsel (Countdown-Overlay) keine phasen-spezifischen HUDs anzeigen.
    // Lives bleiben sichtbar, weil sie match-weit gelten.
    weaponState.value = null
    return
  }
  if (s.defender) {
    weaponState.value     = s.defender.weapons
    livesRemaining.value  = s.defender.lives.remaining
    livesTotal.value      = s.defender.lives.total
  } else if (s.attacker) {
    weaponState.value     = null
    livesRemaining.value  = s.attacker.lives.remaining
    livesTotal.value      = s.attacker.lives.total
  }
}

// Treffer-Flash: sobald der Lebens-Wert sinkt, kurz roten Schleier einblenden.
// Reset-fest gegen "lives steigt von 0 zurück auf total" beim Match-Neustart.
watch(livesRemaining, (newV, oldV) => {
  if (oldV !== undefined && newV < oldV) {
    hitFlashing.value = false
    requestAnimationFrame(() => { hitFlashing.value = true })
  }
})

function onWeaponSelect(kind: WeaponKind) {
  engine?.selectWeapon(kind)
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
</style>
