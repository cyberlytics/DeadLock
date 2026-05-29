<template>
  <div class="page">
    <div class="bg-grid"></div>

    <!-- Page header -->
    <div class="page-header">
      <div class="page-title"><span>//</span> Map Select · Zone 1</div>
      <div class="page-wordmark"><span class="dead">DEAD</span><span class="lock">LOCK</span></div>
    </div>

    <!-- Tab bar -->
    <div class="tab-bar">
      <button
        v-for="tab in tabs"
        :key="tab.id"
        class="tab"
        :class="{ active: activeTab === tab.id }"
        @click="activeTab = tab.id"
      >
        {{ tab.label }} <span class="tab-badge">{{ tab.badge }}</span>
      </button>
    </div>

    <!-- Eigene Karten -->
    <div class="custom-section">
      <div class="custom-section-header">
        <span class="custom-section-label"><span class="accent">//</span> Eigene Karten</span>
        <a href="/editor" class="custom-section-cta">+ Neue Karte</a>
      </div>

      <div v-if="customLoading" data-testid="custom-maps-loading" class="custom-status">
        Karten werden geladen…
      </div>
      <div
        v-else-if="customMaps.length === 0"
        data-testid="custom-maps-empty"
        class="custom-status"
      >
        Noch keine eigenen Karten. Erstelle deine erste Karte im Editor!
      </div>
      <div v-else data-testid="custom-maps-section" class="custom-grid">
        <div
          v-for="map in customMaps"
          :key="map._id"
          class="custom-card"
        >
          <div class="custom-card-name">{{ map.title }}</div>
          <div class="custom-card-meta">{{ map.cols }} × {{ map.rows }} Tiles</div>
          <div class="custom-card-date">{{ map.createdAt ? new Date(map.createdAt).toLocaleDateString('de-DE') : '' }}</div>
        </div>
      </div>
    </div>

    <!-- Eingebaute Maps -->
    <div
      v-for="tab in tabs"
      :key="tab.id"
      class="map-panel"
      :class="{ active: activeTab === tab.id }"
    >
      <div class="map-header">
        <div class="map-name" :style="{ color: tab.color }">{{ tab.label.toUpperCase() }}</div>
        <div class="map-meta">
          <span class="map-tag" :style="{ borderColor: tab.color, color: tab.color }">{{ tab.tag }}</span>
          <span class="map-desc">{{ tab.desc }}</span>
        </div>
      </div>

      <div class="map-card" :style="{ boxShadow: `6px 6px 0 ${tab.color}` }">
        <div class="map-grid" :style="gridStyle">
          <div
            v-for="(tile, i) in getMapTiles(tab.id)"
            :key="i"
            :class="['tile', `tile-${tile.type}`, { 'face-top': tile.faceTop }]"
          ></div>
        </div>
        <div class="overlay overlay-grid"></div>
        <div class="overlay overlay-scanlines"></div>
      </div>

      <div class="stats">
        <div class="stat-box">
          <span class="stat-label">Solid Tiles</span>
          <span class="stat-value">{{ countTiles(tab.id, 'solid') }}</span>
        </div>
        <div class="stat-box">
          <span class="stat-label">Routes</span>
          <span class="stat-value">{{ tab.routes }}</span>
        </div>
        <div class="stat-box">
          <span class="stat-label">Difficulty</span>
          <span class="stat-value">{{ tab.difficulty }} / 5</span>
        </div>
        <div class="stat-box">
          <span class="stat-label">Hazards</span>
          <span class="stat-value">{{ countTiles(tab.id, 'hazard') }}</span>
        </div>
      </div>

      <div class="legend">
        <div v-for="item in tab.legend" :key="item.type" class="legend-item">
          <div class="swatch" :class="item.type"></div>
          {{ item.label }}
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { getMaps } from '@/api/maps-api'
import type { SavedMap } from '@/api/maps-api'

const COLS = 30
const TILE = 32

const gridStyle = computed(() => ({
  display: 'grid',
  gridTemplateColumns: `repeat(${COLS}, ${TILE}px)`,
  gridTemplateRows: `repeat(20, ${TILE}px)`,
  width: `${COLS * TILE}px`,
  height: `${20 * TILE}px`,
  position: 'relative' as const,
  zIndex: 1,
}))

// ——— Row builder (30 wide) ———
function row(opts: {
  full?: boolean
  platforms?: Array<[number, number]>
  hazards?: number[]
  start?: boolean
  goal?: boolean
} = {}): string {
  const t = Array<string>(30).fill('.')
  t[0] = '#'; t[29] = '#'
  if (opts.full) { t.fill('#'); return t.join('') }
  ;(opts.platforms ?? []).forEach(([a, b]) => { for (let c = a; c <= b; c++) t[c] = '#' })
  ;(opts.hazards ?? []).forEach(c => { t[c] = 'H' })
  if (opts.start) t[1] = 'S'
  if (opts.goal)  t[28] = 'G'
  return t.join('')
}

// ——— Map layouts ———
const cavern: string[] = [
  row({ full: true }),
  row({ full: true }),
  row(),
  row({ platforms: [[3,8],[21,26]] }),
  row(),
  row({ platforms: [[8,13],[17,22]] }),
  row(),
  row({ platforms: [[3,7],[23,27]] }),
  row(),
  row({ platforms: [[6,11],[19,24]] }),
  row(),
  row({ platforms: [[2,6],[23,27]] }),
  row(),
  row({ hazards: [5,6,23,24] }),
  row(),
  row({ platforms: [[4,8],[21,26]] }),
  row({ start: true, goal: true }),
  (() => {
    const t = Array<string>(30).fill('#')
    for (let c = 11; c <= 18; c++) t[c] = 'H'
    t[0] = '#'; t[29] = '#'
    return t.join('')
  })(),
  row({ full: true }),
  row({ full: true }),
]

const openSky: string[] = [
  row({ full: true }),
  row(),
  row(),
  row({ platforms: [[5,8]] }),
  row(),
  row({ platforms: [[14,18]] }),
  row(),
  row({ platforms: [[22,26]] }),
  row(),
  row({ platforms: [[3,7]] }),
  row(),
  row({ platforms: [[12,16],[20,24]] }),
  row(),
  row({ platforms: [[6,10]] }),
  row(),
  row({ platforms: [[17,21]] }),
  row({ start: true, goal: true }),
  row({ full: true }),
  row({ full: true }),
  row({ full: true }),
]

const mazeLayout: string[] = (() => {
  const L: string[] = []
  for (let r = 0; r < 20; r++) {
    const t = Array<string>(30).fill('.')
    t[0] = '#'; t[29] = '#'
    if (r <= 1 || r >= 17) { t.fill('#'); L.push(t.join('')); continue }
    if (!(r === 6 || r === 7)) t[10] = '#'
    if (r >= 2 && r <= 13)  t[20] = '#'
    if (r === 14) for (let c = 2; c <= 9; c++) t[c] = '#'
    if (r === 11) for (let c = 2; c <= 9; c++) t[c] = '#'
    if (r ===  8) for (let c = 2; c <= 9; c++) t[c] = '#'
    if (r ===  8) for (let c = 11; c <= 19; c++) t[c] = '#'
    if (r === 13) for (let c = 11; c <= 19; c++) t[c] = '#'
    if (r === 5)  { t[3]='H'; t[4]='H'; t[5]='H'; t[6]='H'; t[7]='H' }
    if (r === 9)  { t[12]='H'; t[13]='H'; t[14]='H'; t[15]='H'; t[16]='H'; t[17]='H'; t[18]='H' }
    if (r === 16) { t[22]='H'; t[23]='H'; t[24]='H'; t[25]='H' }
    if (r === 16) { t[1] = 'S'; t[28] = 'G' }
    t[0] = '#'; t[29] = '#'
    L.push(t.join(''))
  }
  return L
})()

const flatlands: string[] = [
  row({ full: true }), row({ full: true }),
  row(), row(), row(), row(), row(), row(),
  row(), row(), row(), row(), row(), row(), row(), row(),
  row({ start: true, goal: true }),
  row({ full: true }), row({ full: true }), row({ full: true }),
]

const bridge: string[] = [
  row({ full: true }), row({ full: true }),
  row(), row(), row(), row(), row(), row(),
  row(), row(), row(), row(), row(), row(), row(), row(),
  row({ start: true, goal: true }),
  (() => {
    const t = Array<string>(30).fill('#')
    for (let c = 13; c <= 17; c++) t[c] = 'H'
    return t.join('')
  })(),
  row({ full: true }), row({ full: true }),
]

const stepsLayout: string[] = (() => {
  const L: string[] = []
  for (let r = 0; r < 20; r++) {
    const t = Array<string>(30).fill('.')
    t[0] = '#'; t[29] = '#'
    if (r <= 1 || r >= 18) { t.fill('#'); L.push(t.join('')); continue }
    if (r === 15) for (let c = 6;  c <= 9;  c++) t[c] = '#'
    if (r === 14) for (let c = 12; c <= 15; c++) t[c] = '#'
    if (r === 13) for (let c = 18; c <= 21; c++) t[c] = '#'
    if (r === 16) {
      for (let c = 1; c <= 5;  c++) t[c] = '#'
      for (let c = 22; c <= 28; c++) t[c] = '#'
      t[1] = 'S'; t[28] = 'G'
    }
    if (r === 17) t.fill('#')
    t[0] = '#'; t[29] = '#'
    L.push(t.join(''))
  }
  return L
})()

const mapLayouts: Record<string, string[]> = {
  cavern: cavern,
  opensky: openSky,
  maze: mazeLayout,
  flatlands: flatlands,
  bridge: bridge,
  steps: stepsLayout,
}

type TileType = 'solid' | 'empty' | 'start' | 'goal' | 'hazard'

function getMapTiles(mapId: string): { type: TileType; faceTop: boolean }[] {
  const layout = mapLayouts[mapId] ?? []
  return layout.flatMap((rowStr, ri) =>
    [...rowStr].map((ch, ci) => ({
      type: (ch === '#' ? 'solid' : ch === 'S' ? 'start' : ch === 'G' ? 'goal' : ch === 'H' ? 'hazard' : 'empty') as TileType,
      faceTop: ch === '#' && ri > 0 && layout[ri - 1][ci] !== '#',
    }))
  )
}

function countTiles(mapId: string, type: TileType): number {
  return getMapTiles(mapId).filter(t => t.type === type).length
}

// ——— Tab config ———
const baseLegend = [
  { type: 'empty', label: 'Empty' },
  { type: 'solid', label: 'Solid' },
  { type: 'start', label: 'Start' },
  { type: 'goal',  label: 'Goal' },
]
const withHazard = [...baseLegend, { type: 'hazard', label: 'Hazard' }]

const tabs = [
  { id: 'cavern',    label: 'Cavern',    badge: '2/5', color: 'var(--fg-dim)',  tag: 'Balanced',          desc: '50/50 · 2 Routes · Moderate Choke-Points',    routes: '2',  difficulty: 2, legend: withHazard },
  { id: 'opensky',   label: 'Open Sky',  badge: '1/5', color: 'var(--teal)',    tag: 'Attacker-Friendly',  desc: 'Wide open · 4+ Routes · Few Choke-Points',      routes: '4+', difficulty: 1, legend: withHazard },
  { id: 'maze',      label: 'Maze',      badge: '4/5', color: 'var(--red)',     tag: 'Defender-Friendly',  desc: 'Tight corridors · 1 Route · Heavy Choke-Points', routes: '1',  difficulty: 4, legend: withHazard },
  { id: 'flatlands', label: 'Flatlands', badge: '1/5', color: 'var(--teal)',    tag: 'Tutorial',           desc: 'No jumps needed · Straight path · Zone 1',       routes: '1',  difficulty: 1, legend: baseLegend },
  { id: 'bridge',    label: 'Bridge',    badge: '1/5', color: 'var(--violet)',  tag: 'Beginner',           desc: 'One gap · One jump · Zone 1',                    routes: '1',  difficulty: 1, legend: withHazard },
  { id: 'steps',     label: 'Steps',     badge: '1/5', color: 'var(--fg)',      tag: 'Beginner',           desc: 'Gentle staircases · 3 small jumps · Zone 1',     routes: '1',  difficulty: 1, legend: baseLegend },
]

const activeTab = ref('cavern')

const customMaps = ref<SavedMap[]>([])
const customLoading = ref(true)

onMounted(async () => {
  try {
    customMaps.value = await getMaps()
  } finally {
    customLoading.value = false
  }
})
</script>

<style scoped>
.page {
  background: var(--bg); color: var(--fg);
  font-family: 'Space Grotesk', sans-serif;
  min-height: 100vh;
  display: flex; flex-direction: column; align-items: center;
  padding: 40px 20px 60px; position: relative;
  overflow-x: auto;
}

.bg-grid {
  position: fixed; inset: 0; pointer-events: none; z-index: 0;
  background-image:
    linear-gradient(rgba(240,237,230,0.035) 1px, transparent 1px),
    linear-gradient(90deg, rgba(240,237,230,0.035) 1px, transparent 1px);
  background-size: 60px 60px;
}

/* — PAGE HEADER — */
.page-header { position: relative; z-index: 1; align-self: flex-start; margin-bottom: 32px; }
.page-title {
  font-size: 13px; font-family: 'Space Mono', monospace;
  letter-spacing: 0.22em; color: var(--fg-dim); text-transform: uppercase; margin-bottom: 6px;
}
.page-title span { color: var(--violet); }
.page-wordmark { font-size: 48px; font-weight: 700; letter-spacing: 0.04em; line-height: 1; }
.page-wordmark .dead { color: var(--fg); }
.page-wordmark .lock { color: var(--teal); }

/* — EIGENE KARTEN — */
.custom-section {
  position: relative; z-index: 1; width: 100%;
  max-width: 960px; margin-bottom: 48px;
}
.custom-section-header {
  display: flex; align-items: center; justify-content: space-between;
  margin-bottom: 16px;
  padding-bottom: 10px;
  border-bottom: 2px solid rgba(127,119,221,0.35);
}
.custom-section-label {
  font-family: 'Space Mono', monospace; font-size: 11px;
  letter-spacing: 0.26em; text-transform: uppercase; color: var(--fg-dim);
}
.accent { color: var(--violet); }
.custom-section-cta {
  font-family: 'Space Mono', monospace; font-size: 10px;
  letter-spacing: 0.18em; text-transform: uppercase;
  color: var(--violet); text-decoration: none; border: 2px solid var(--violet);
  padding: 5px 14px; transition: background 0.15s, color 0.15s;
}
.custom-section-cta:hover { background: var(--violet); color: var(--bg); }
.custom-status {
  font-family: 'Space Mono', monospace; font-size: 10px;
  letter-spacing: 0.14em; color: var(--fg-dim); padding: 16px 0;
}
.custom-grid {
  display: flex; flex-wrap: wrap; gap: 16px;
}
.custom-card {
  border: 2px solid rgba(127,119,221,0.4);
  background: rgba(127,119,221,0.06);
  padding: 14px 18px; min-width: 180px;
  box-shadow: 4px 4px 0 rgba(127,119,221,0.25);
  transition: box-shadow 0.15s, border-color 0.15s;
}
.custom-card:hover {
  border-color: var(--violet);
  box-shadow: 4px 4px 0 var(--violet);
}
.custom-card-name {
  font-size: 15px; font-weight: 700; letter-spacing: 0.06em;
  color: var(--fg); margin-bottom: 6px;
}
.custom-card-meta {
  font-family: 'Space Mono', monospace; font-size: 10px;
  color: var(--violet); letter-spacing: 0.14em; text-transform: uppercase;
}
.custom-card-date {
  font-family: 'Space Mono', monospace; font-size: 9px;
  color: var(--fg-dim); margin-top: 4px; letter-spacing: 0.1em;
}

/* — TAB BAR — */
.tab-bar {
  position: relative; z-index: 1;
  display: flex; gap: 0; margin-bottom: 24px; align-self: flex-start; flex-wrap: wrap;
}
.tab {
  font-family: 'Space Mono', monospace; font-size: 11px;
  letter-spacing: 0.18em; text-transform: uppercase;
  padding: 10px 28px; border: 3px solid var(--fg-dim);
  background: transparent; color: var(--fg-dim); cursor: pointer;
  transition: all 0.15s; position: relative;
}
.tab:not(:first-child) { margin-left: -3px; }
.tab.active { border-color: var(--fg); background: var(--fg); color: var(--bg); z-index: 2; }
.tab-badge {
  display: inline-block; font-size: 8px;
  padding: 1px 5px; border: 1px solid currentColor;
  margin-left: 7px; vertical-align: middle; letter-spacing: 0.1em; opacity: 0.7;
}
.tab.active .tab-badge { opacity: 1; }

/* — MAP PANEL — */
.map-panel { display: none; flex-direction: column; align-items: flex-start; position: relative; z-index: 1; }
.map-panel.active { display: flex; }

.map-header { margin-bottom: 14px; }
.map-name { font-size: 38px; font-weight: 700; letter-spacing: 0.07em; line-height: 1; }
.map-meta { display: flex; gap: 16px; align-items: center; margin-top: 6px; }
.map-tag {
  font-family: 'Space Mono', monospace; font-size: 10px;
  letter-spacing: 0.22em; text-transform: uppercase; padding: 3px 10px; border: 2px solid;
}
.map-desc { font-family: 'Space Mono', monospace; font-size: 10px; color: var(--fg-dim); letter-spacing: 0.1em; text-transform: uppercase; }

/* — MAP CARD (brutalist border) — */
.map-card { position: relative; border: 3px solid var(--fg); line-height: 0; overflow: auto; }

/* — OVERLAY — */
.overlay { position: absolute; inset: 0; pointer-events: none; z-index: 3; }
.overlay-grid {
  background-image:
    linear-gradient(rgba(240,237,230,0.035) 1px, transparent 1px),
    linear-gradient(90deg, rgba(240,237,230,0.035) 1px, transparent 1px);
  background-size: 32px 32px;
}
.overlay-scanlines {
  background: repeating-linear-gradient(
    to bottom, transparent 0px, transparent 3px,
    rgba(0,0,0,0.10) 3px, rgba(0,0,0,0.10) 4px
  );
}

/* — TILES — */
.tile { width: 32px; height: 32px; }
.tile-empty { background: transparent; }
.tile-solid { background: #1E1E1C; box-shadow: inset 0 0 0 1px rgba(127,119,221,0.3); }
.tile-solid.face-top { box-shadow: inset 0 0 0 1px rgba(127,119,221,0.3), inset 0 3px 0 rgba(127,119,221,0.55); }
.tile-start {
  background: var(--teal);
  box-shadow: inset 0 0 0 2px rgba(255,255,255,0.25), 0 0 14px 5px rgba(29,158,117,0.65);
  animation: glow-teal 1.8s ease-in-out infinite alternate;
  position: relative; z-index: 2;
}
.tile-start::before {
  content: 'S'; position: absolute; top: 50%; left: 50%;
  transform: translate(-50%,-50%);
  font-family: 'Space Mono', monospace; font-size: 10px; font-weight: 700;
  color: rgba(0,0,0,0.6);
}
@keyframes glow-teal {
  from { box-shadow: inset 0 0 0 2px rgba(255,255,255,0.15), 0 0 8px 2px rgba(29,158,117,0.45); }
  to   { box-shadow: inset 0 0 0 2px rgba(255,255,255,0.35), 0 0 20px 8px rgba(29,158,117,0.85); }
}
.tile-goal {
  background: var(--red);
  box-shadow: inset 0 0 0 2px rgba(255,255,255,0.25), 0 0 14px 5px rgba(226,75,74,0.65);
  animation: glow-red 1.8s ease-in-out infinite alternate;
  position: relative; z-index: 2;
}
.tile-goal::before {
  content: 'G'; position: absolute; top: 50%; left: 50%;
  transform: translate(-50%,-50%);
  font-family: 'Space Mono', monospace; font-size: 10px; font-weight: 700;
  color: rgba(0,0,0,0.6);
}
@keyframes glow-red {
  from { box-shadow: inset 0 0 0 2px rgba(255,255,255,0.15), 0 0 8px 2px rgba(226,75,74,0.45); }
  to   { box-shadow: inset 0 0 0 2px rgba(255,255,255,0.35), 0 0 20px 8px rgba(226,75,74,0.85); }
}
.tile-hazard {
  background-color: #1A1A18;
  background-image: repeating-linear-gradient(
    45deg,
    rgba(226,75,74,0.7) 0px, rgba(226,75,74,0.7) 4px,
    rgba(127,119,221,0.25) 4px, rgba(127,119,221,0.25) 8px
  );
  box-shadow: inset 0 0 0 1px rgba(226,75,74,0.4);
}

/* — STATS — */
.stats { display: flex; gap: 0; margin-top: 14px; }
.stat-box {
  font-family: 'Space Mono', monospace; font-size: 11px; font-weight: 700;
  letter-spacing: 0.1em; text-transform: uppercase; color: var(--fg);
  border: 3px solid var(--fg); padding: 9px 20px;
  cursor: default; user-select: none; transition: background 0.15s, color 0.15s;
  line-height: 1.4;
}
.stat-box:not(:first-child) { margin-left: -3px; }
.stat-box:hover { background: var(--fg); color: var(--bg); }
.stat-label { display: block; font-size: 8px; color: var(--fg-dim); letter-spacing: 0.2em; margin-bottom: 2px; font-weight: 400; }
.stat-box:hover .stat-label { color: rgba(44,44,42,0.55); }
.stat-value { font-size: 16px; }

/* — LEGEND — */
.legend { display: flex; gap: 18px; margin-top: 16px; flex-wrap: wrap; }
.legend-item {
  display: flex; align-items: center; gap: 7px;
  font-family: 'Space Mono', monospace; font-size: 10px;
  color: var(--fg-dim); letter-spacing: 0.1em; text-transform: uppercase;
}
.swatch {
  width: 14px; height: 14px;
  border: 2px solid rgba(240,237,230,0.2); flex-shrink: 0;
}
.swatch.solid  { background: #1E1E1C; box-shadow: inset 0 0 0 1px rgba(127,119,221,0.4); }
.swatch.start  { background: var(--teal); }
.swatch.goal   { background: var(--red); }
.swatch.hazard {
  background: #1E1E1C;
  background-image: repeating-linear-gradient(45deg,rgba(226,75,74,0.8) 0,rgba(226,75,74,0.8) 3px,rgba(127,119,221,0.4) 3px,rgba(127,119,221,0.4) 6px);
}
.swatch.empty  { background: rgba(240,237,230,0.05); }
</style>
