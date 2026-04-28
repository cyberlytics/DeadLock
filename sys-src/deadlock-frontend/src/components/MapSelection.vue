<template>
  <div class="page">
    <!-- Background layers -->
    <div class="bg-grid"></div>
    <div class="blob blob-a"></div>
    <div class="blob blob-b"></div>
    <div class="scanlines"></div>

    <!-- Top bar -->
    <div class="topbar">
      <div class="topbar-left">
        <span class="topbar-eyebrow">WAE · {{ modeLabel }}</span>
        <div class="topbar-wordmark"><span class="dead">DEAD</span><span class="lock">LOCK</span></div>
      </div>
      <div class="topbar-right">
        <div v-if="props.mode === 'online'" class="ready-badge" :class="{ ready: selected !== null }">
          <div class="ready-dot"></div>
          <span>{{ selected ? '1 / 2' : '0 / 2' }} Players Ready</span>
        </div>
        <button class="topbar-back" @click="emit('cancel')">← Back</button>
      </div>
    </div>

    <!-- Stage label -->
    <div class="stage-label">
      <h1>// Select Battlefield</h1>
    </div>

    <!-- Map cards -->
    <div class="cards-wrap">
      <div
        v-for="map in maps"
        :key="map.id"
        class="map-card"
        :class="{ selected: selected === map.id }"
        tabindex="0"
        @click="selectMap(map.id)"
        @keydown.enter.prevent="selectMap(map.id)"
        @keydown.space.prevent="selectMap(map.id)"
      >
        <!-- Check mark -->
        <div class="card-check">
          <svg viewBox="0 0 14 14" fill="none">
            <polyline points="2,7 6,11 12,3" stroke="#2C2C2A" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </div>

        <!-- Thumbnail grid -->
        <div class="map-thumb">
          <div
            v-for="(tile, i) in getThumbTiles(map.id)"
            :key="i"
            :class="['tt', `tt-${tile.type}`, { ft: tile.faceTop }]"
          ></div>
        </div>

        <!-- Card body -->
        <div class="card-body">
          <div class="card-top">
            <div class="card-name">{{ map.name }}</div>
            <div class="card-badge" :style="{ borderColor: map.color, color: map.color }">
              {{ map.badge }}
            </div>
          </div>
          <div class="card-zone">{{ map.zone }}</div>
          <div class="stat-bars">
            <div v-for="stat in map.stats" :key="stat.label" class="stat-row">
              <div class="stat-header">
                <span class="stat-name">{{ stat.label }}</span>
                <span class="stat-val">{{ stat.val }}</span>
              </div>
              <div class="stat-track">
                <div class="stat-fill" :style="{ width: stat.pct + '%', background: map.color }"></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Bottom bar -->
    <div class="bottom-bar">
      <div class="selected-info" :class="{ visible: selected !== null }">
        Selected: <span>{{ selectedName }}</span>
      </div>
      <button
        class="start-btn"
        :class="{ active: selected !== null }"
        :disabled="selected === null"
        @click="confirm"
      >[ START MATCH ]</button>
      <div class="start-hint" :class="{ visible: selected === null }">
        Select a map to continue
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import type { GameMode } from '@/game/types'

const props = withDefaults(defineProps<{ mode?: GameMode }>(), { mode: 'local' })
const emit = defineEmits<{ confirm: [mapId: string]; cancel: [] }>()

const selected = ref<string | null>(null)

const modeLabel = computed(() => {
  if (props.mode === 'online') return 'Online Match'
  if (props.mode === 'single') return 'Singleplayer'
  return 'Local Match'
})

const maps = [
  {
    id: 'cavern',
    name: 'CAVERN',
    badge: 'BALANCED',
    color: 'var(--violet)',
    zone: 'Zone 1 · Training Grounds',
    stats: [
      { label: 'Routes',       val: '2',   pct: 40 },
      { label: 'Choke Points', val: 'Med', pct: 50 },
      { label: 'Vertical',     val: 'Mid', pct: 45 },
    ],
  },
  {
    id: 'open-sky',
    name: 'OPEN SKY',
    badge: 'ATTACKER+',
    color: 'var(--teal)',
    zone: 'Zone 1 · Training Grounds',
    stats: [
      { label: 'Routes',       val: '4+',  pct: 85 },
      { label: 'Choke Points', val: 'Low', pct: 18 },
      { label: 'Vertical',     val: 'High', pct: 80 },
    ],
  },
  {
    id: 'maze',
    name: 'MAZE',
    badge: 'DEFENDER+',
    color: 'var(--red)',
    zone: 'Zone 2 · The Grid',
    stats: [
      { label: 'Routes',       val: '1',   pct: 12 },
      { label: 'Choke Points', val: 'High', pct: 88 },
      { label: 'Vertical',     val: 'High', pct: 75 },
    ],
  },
]

const selectedName = computed(() => {
  const m = maps.find(m => m.id === selected.value)
  return m ? m.name : '–'
})

function selectMap(id: string) {
  selected.value = selected.value === id ? null : id
}

function confirm() {
  if (selected.value) emit('confirm', selected.value)
}

// ——— Thumbnail generation (15 × 10 grid) ———
type TileType = 'solid' | 'empty' | 'start' | 'goal' | 'hazard'

function buildRow(opts: {
  full?: boolean
  p?: Array<[number, number]>
  h?: number[]
  start?: boolean
  goal?: boolean
}): string {
  const t = Array<string>(15).fill('.')
  t[0] = '#'; t[14] = '#'
  if (opts.full) { t.fill('#'); return t.join('') }
  ;(opts.p ?? []).forEach(([a, b]) => { for (let c = a; c <= b; c++) t[c] = '#' })
  ;(opts.h ?? []).forEach(c => { t[c] = 'H' })
  if (opts.start) t[1] = 'S'
  if (opts.goal)  t[13] = 'G'
  return t.join('')
}

const thumbLayouts: Record<string, string[]> = {
  cavern: [
    buildRow({ full: true }),
    buildRow({ p: [[2,4],[10,13]] }),
    buildRow({}),
    buildRow({ p: [[4,6],[9,11]] }),
    buildRow({}),
    buildRow({ p: [[2,4],[11,13]] }),
    buildRow({ h: [3,11] }),
    buildRow({ p: [[3,5],[10,12]] }),
    buildRow({ start: true, goal: true }),
    buildRow({ full: true }),
  ],
  'open-sky': [
    buildRow({ full: true }),
    buildRow({}),
    buildRow({ p: [[3,5]] }),
    buildRow({}),
    buildRow({ p: [[7,9]] }),
    buildRow({}),
    buildRow({ p: [[3,5],[10,12]] }),
    buildRow({}),
    buildRow({ start: true, goal: true }),
    buildRow({ full: true }),
  ],
  maze: [
    buildRow({ full: true }),
    buildRow({ p: [[1,4],[6,9],[11,13]] }),
    buildRow({ h: [2,3,4] }),
    buildRow({}),
    buildRow({ p: [[1,4],[6,9]] }),
    buildRow({}),
    buildRow({ h: [6,7,8,9] }),
    buildRow({ p: [[6,9],[11,13]] }),
    buildRow({ start: true, goal: true, h: [11,12] }),
    buildRow({ full: true }),
  ],
}

function getThumbTiles(mapId: string): { type: TileType; faceTop: boolean }[] {
  const layout = thumbLayouts[mapId] ?? thumbLayouts['cavern']
  return layout.flatMap((rowStr, ri) =>
    [...rowStr].map((ch, ci) => ({
      type: (ch === '#' ? 'solid' : ch === 'S' ? 'start' : ch === 'G' ? 'goal' : ch === 'H' ? 'hazard' : 'empty') as TileType,
      faceTop: ch === '#' && ri > 0 && layout[ri - 1][ci] !== '#',
    }))
  )
}
</script>

<style scoped>
.page {
  position: fixed; inset: 0; overflow: hidden;
  background: var(--bg); color: var(--fg);
  font-family: 'Space Grotesk', sans-serif;
  display: flex; flex-direction: column;
}

/* — BG — */
.bg-grid {
  position: fixed; inset: 0; pointer-events: none; z-index: 0;
  background-image:
    linear-gradient(rgba(240,237,230,0.035) 1px, transparent 1px),
    linear-gradient(90deg, rgba(240,237,230,0.035) 1px, transparent 1px);
  background-size: 60px 60px;
}
.scanlines {
  position: fixed; inset: 0; pointer-events: none; z-index: 1;
  background: repeating-linear-gradient(
    to bottom, transparent 0px, transparent 3px,
    rgba(0,0,0,0.07) 3px, rgba(0,0,0,0.07) 4px
  );
}
.blob { position: fixed; pointer-events: none; z-index: 0; opacity: 0.07; }
.blob-a {
  width: 480px; height: 480px; background: var(--violet);
  top: -120px; left: -100px;
  clip-path: polygon(0 20%, 80% 0, 100% 80%, 20% 100%);
  animation: drift-a 10s ease-in-out infinite alternate;
}
.blob-b {
  width: 380px; height: 380px; background: var(--teal);
  bottom: -100px; right: -80px;
  clip-path: polygon(20% 0, 100% 20%, 80% 100%, 0 80%);
  animation: drift-b 12s ease-in-out infinite alternate;
}
@keyframes drift-a {
  from { transform: translate(0,0) rotate(0deg); }
  to   { transform: translate(50px,35px) rotate(14deg); }
}
@keyframes drift-b {
  from { transform: translate(0,0) rotate(0deg); }
  to   { transform: translate(-35px,-50px) rotate(-11deg); }
}

/* — TOP BAR — */
.topbar {
  position: relative; z-index: 10;
  display: flex; justify-content: space-between; align-items: center;
  padding: 20px 40px;
  border-bottom: 1px solid rgba(240,237,230,0.08);
  flex-shrink: 0;
}
.topbar-left { display: flex; flex-direction: column; gap: 2px; }
.topbar-eyebrow {
  font-family: 'Space Mono', monospace;
  font-size: 10px; letter-spacing: 0.25em;
  text-transform: uppercase; color: var(--fg-dim);
}
.topbar-wordmark { font-size: 22px; font-weight: 700; letter-spacing: 0.06em; line-height: 1; }
.topbar-wordmark .dead { color: var(--fg); }
.topbar-wordmark .lock { color: var(--teal); }

.topbar-right { display: flex; align-items: center; gap: 16px; }

.ready-badge {
  font-family: 'Space Mono', monospace;
  font-size: 11px; letter-spacing: 0.18em; text-transform: uppercase;
  padding: 6px 14px; border: 2px solid var(--fg-dim); color: var(--fg-dim);
  display: flex; align-items: center; gap: 8px;
  transition: border-color 0.3s, color 0.3s;
}
.ready-badge.ready { border-color: var(--teal); color: var(--teal); }
.ready-dot {
  width: 7px; height: 7px; border-radius: 50%; background: var(--fg-dim);
  transition: background 0.3s;
}
.ready-badge.ready .ready-dot {
  background: var(--teal); box-shadow: 0 0 8px var(--teal);
  animation: pulse-dot 1.8s ease-in-out infinite;
}
@keyframes pulse-dot {
  0%,100% { opacity:1; transform:scale(1); }
  50%      { opacity:0.4; transform:scale(0.6); }
}

.topbar-back {
  font-family: 'Space Mono', monospace;
  font-size: 10px; letter-spacing: 0.2em; text-transform: uppercase;
  color: var(--fg-dim); background: none; border: none; cursor: pointer;
  padding: 6px 0; position: relative; transition: color 0.15s;
}
.topbar-back::after {
  content: ''; position: absolute; bottom: 0; left: 0;
  width: 0; height: 1px; background: var(--fg); transition: width 0.2s;
}
.topbar-back:hover { color: var(--fg); }
.topbar-back:hover::after { width: 100%; }

/* — STAGE LABEL — */
.stage-label {
  position: relative; z-index: 10; text-align: center;
  padding: 28px 0 20px; flex-shrink: 0;
}
.stage-label h1 {
  font-family: 'Space Mono', monospace;
  font-size: 11px; letter-spacing: 0.32em;
  text-transform: uppercase; color: var(--fg-dim);
}

/* — CARDS CONTAINER — */
.cards-wrap {
  position: relative; z-index: 10; flex: 1;
  display: flex; align-items: center; justify-content: center;
  gap: 32px; padding: 0 40px; overflow: auto;
}

/* — MAP CARD — */
.map-card {
  width: 320px; flex-shrink: 0;
  border: 3px solid rgba(240,237,230,0.3);
  background: rgba(30,30,28,0.6); position: relative;
  cursor: pointer;
  transition: transform 0.2s, border-color 0.2s, box-shadow 0.2s;
  box-shadow: 6px 6px 0 rgba(240,237,230,0.12);
  outline: none; user-select: none;
}
.map-card:hover {
  transform: translateY(-4px);
  border-color: var(--teal);
  box-shadow: 10px 10px 0 rgba(29,158,117,0.4);
}
.map-card.selected {
  border-color: var(--teal);
  box-shadow: 10px 10px 0 rgba(29,158,117,0.5);
  transform: translateY(-4px);
}

/* — CHECK — */
.card-check {
  position: absolute; top: -14px; right: -14px; z-index: 20;
  width: 28px; height: 28px; background: var(--teal);
  border: 3px solid var(--bg); display: flex; align-items: center; justify-content: center;
  opacity: 0; transform: scale(0.5); transition: opacity 0.2s, transform 0.2s;
}
.map-card.selected .card-check { opacity: 1; transform: scale(1); }
.card-check svg { width: 14px; height: 14px; }

/* — THUMBNAIL — */
.map-thumb {
  display: grid;
  grid-template-columns: repeat(15, 16px);
  grid-template-rows: repeat(10, 16px);
  width: 240px; height: 160px;
  margin: 20px auto 0;
  border: 2px solid rgba(240,237,230,0.1);
  position: relative; overflow: hidden;
}
.map-thumb::after {
  content: ''; position: absolute; inset: 0; pointer-events: none;
  background: repeating-linear-gradient(
    to bottom, transparent 0, transparent 2px,
    rgba(0,0,0,0.15) 2px, rgba(0,0,0,0.15) 3px
  );
}
.tt { width: 16px; height: 16px; }
.tt-empty  { background: transparent; }
.tt-solid  { background: var(--solid); box-shadow: inset 0 0 0 1px rgba(127,119,221,0.25); }
.tt-solid.ft { box-shadow: inset 0 0 0 1px rgba(127,119,221,0.25), inset 0 2px 0 rgba(127,119,221,0.5); }
.tt-start  { background: var(--teal); animation: glow-t 1.8s ease-in-out infinite alternate; }
.tt-goal   { background: var(--red);  animation: glow-r 1.8s ease-in-out infinite alternate; }
.tt-hazard {
  background: var(--solid);
  background-image: repeating-linear-gradient(45deg,
    rgba(226,75,74,0.7) 0, rgba(226,75,74,0.7) 3px,
    rgba(127,119,221,0.2) 3px, rgba(127,119,221,0.2) 6px);
}
@keyframes glow-t {
  from { box-shadow: 0 0 4px 1px rgba(29,158,117,0.4); }
  to   { box-shadow: 0 0 10px 4px rgba(29,158,117,0.9); }
}
@keyframes glow-r {
  from { box-shadow: 0 0 4px 1px rgba(226,75,74,0.4); }
  to   { box-shadow: 0 0 10px 4px rgba(226,75,74,0.9); }
}

/* — CARD BODY — */
.card-body { padding: 16px 20px 22px; }
.card-top {
  display: flex; align-items: flex-start;
  justify-content: space-between; margin-bottom: 4px;
}
.card-name {
  font-size: clamp(18px, 2.2vw, 26px); font-weight: 700;
  letter-spacing: 0.07em; line-height: 1; white-space: nowrap;
}
.card-badge {
  font-family: 'Space Mono', monospace;
  font-size: 9px; font-weight: 700; letter-spacing: 0.2em;
  text-transform: uppercase; padding: 4px 10px; border: 2px solid;
  margin-top: 3px;
}
.card-zone {
  font-family: 'Space Mono', monospace;
  font-size: 10px; color: var(--fg-dim);
  letter-spacing: 0.15em; text-transform: uppercase; margin-bottom: 20px;
}
.stat-bars { display: flex; flex-direction: column; gap: 10px; }
.stat-row { display: flex; flex-direction: column; gap: 4px; }
.stat-header { display: flex; justify-content: space-between; align-items: center; }
.stat-name {
  font-family: 'Space Mono', monospace;
  font-size: 9px; letter-spacing: 0.18em;
  text-transform: uppercase; color: var(--fg-dim);
}
.stat-val { font-family: 'Space Mono', monospace; font-size: 9px; color: var(--fg-dim); }
.stat-track {
  height: 4px; background: rgba(240,237,230,0.1);
  position: relative; overflow: hidden;
}
.stat-fill {
  position: absolute; top: 0; left: 0; height: 100%;
  transition: width 0.4s 0.1s;
}

/* — BOTTOM BAR — */
.bottom-bar {
  position: relative; z-index: 10; flex-shrink: 0;
  display: flex; justify-content: center; align-items: center;
  padding: 20px 40px 28px; gap: 24px;
  border-top: 1px solid rgba(240,237,230,0.08);
}
.start-btn {
  font-family: 'Space Grotesk', sans-serif;
  font-size: 17px; font-weight: 700;
  letter-spacing: 0.18em; text-transform: uppercase;
  padding: 18px 60px; border: 3px solid; background: transparent;
  cursor: not-allowed; position: relative;
  transition: transform 0.12s, background 0.15s, color 0.15s, box-shadow 0.15s;
  border-color: var(--fg-dim); color: var(--fg-dim);
}
.start-btn::after {
  content: ''; position: absolute; bottom: -6px; right: -6px;
  width: 100%; height: 100%; border: 3px solid; border-color: inherit; z-index: -1;
  transition: bottom 0.12s, right 0.12s, border-color 0.15s;
}
.start-btn.active { border-color: var(--teal); color: var(--teal); cursor: pointer; }
.start-btn.active:hover {
  background: var(--teal); color: var(--bg);
  transform: translate(-3px,-3px);
}
.start-btn.active:hover::after { bottom: -9px; right: -9px; }
.start-btn.active:active { transform: translate(2px,2px); }
.start-btn.active:active::after { bottom: -4px; right: -4px; }

.start-hint {
  font-family: 'Space Mono', monospace;
  font-size: 10px; color: var(--fg-dim);
  letter-spacing: 0.15em; text-transform: uppercase;
  opacity: 0; transition: opacity 0.3s; text-align: center;
}
.start-hint.visible { opacity: 1; }

.selected-info {
  position: absolute; left: 40px;
  font-family: 'Space Mono', monospace;
  font-size: 10px; letter-spacing: 0.15em;
  text-transform: uppercase; color: var(--fg-dim);
  opacity: 0; transition: opacity 0.3s;
}
.selected-info.visible { opacity: 1; }
.selected-info span { color: var(--teal); }
</style>
