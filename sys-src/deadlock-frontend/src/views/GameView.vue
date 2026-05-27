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
  </div>
</template>

<script setup lang="ts">
import { ref, nextTick, onUnmounted } from 'vue'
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

const phase = ref<'attacker' | 'defender'>('attacker')
const weaponState = ref<WeaponState | null>(null)
const livesRemaining = ref(0)
const livesTotal = ref(0)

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
</style>
