<template>
  <div class="page">
    <div class="bg-grid" />

    <header class="topbar">
      <div class="topbar-left">
        <div class="brand-block">
          <span class="brand-eyebrow">WAE · Karten-Galerie</span>
          <div class="brand-wordmark">
            <span class="dead">DEAD</span><span class="lock">LOCK</span>
          </div>
        </div>
        <nav class="breadcrumb">
          <a
            href="/"
            class="crumb"
          >Hauptmenü</a>
          <span class="sep">/</span>
          <span class="crumb-active">Galerie</span>
        </nav>
      </div>
      <div class="topbar-right">
        <a
          data-testid="back-link"
          href="/"
          class="back-link"
        >← Zurück</a>
      </div>
    </header>

    <main class="content">
      <!-- Section tabs -->
      <div class="section-tabs">
        <button
          v-for="s in sections"
          :key="s.id"
          data-testid="section-tab"
          class="section-tab"
          :class="{ active: activeSection === s.id }"
          @click="activeSection = s.id; selectedId = null"
        >
          {{ s.label }} <span class="tab-badge">{{ s.count }}</span>
        </button>
        <a
          href="/editor"
          class="new-map-btn"
        >+ Neue Karte</a>
      </div>

      <!-- Vorgefertigte Karten -->
      <div
        v-if="activeSection === 'builtin'"
        data-testid="builtin-maps-section"
        class="cards-grid"
      >
        <div
          v-for="tab in tabs"
          :key="tab.id"
          class="map-card-item"
          :class="{ selected: selectedId === tab.id }"
          :style="selectedId === tab.id ? { borderColor: tab.color, boxShadow: `4px 4px 0 ${tab.color}` } : {}"
          @click="selectedId = tab.id"
        >
          <div
            class="card-label"
            :style="{ color: tab.color }"
          >
            {{ tab.label.toUpperCase() }}
          </div>
          <div
            class="card-tag"
            :style="{ borderColor: tab.color, color: tab.color }"
          >
            {{ tab.tag }}
          </div>
          <div class="card-desc">
            {{ tab.desc }}
          </div>
          <div class="card-badge">
            {{ tab.badge }}
          </div>
        </div>
      </div>

      <!-- Eigene Karten -->
      <div
        v-else
        data-testid="custom-maps-section"
        class="cards-grid-wrap"
      >
        <div
          v-if="customLoading"
          data-testid="custom-maps-loading"
          class="status-msg"
        >
          Karten werden geladen…
        </div>
        <div
          v-else-if="customMaps.length === 0"
          data-testid="custom-maps-empty"
          class="status-msg"
        >
          Noch keine eigenen Karten. Erstelle deine erste Karte im Editor!
        </div>
        <div
          v-else
          class="cards-grid"
        >
          <div
            v-for="map in customMaps"
            :key="map._id"
            class="map-card-item"
            :class="{ selected: selectedId === map._id }"
            :style="selectedId === map._id ? { borderColor: 'var(--violet)', boxShadow: '4px 4px 0 var(--violet)' } : {}"
            @click="selectedId = map._id"
          >
            <div
              class="card-label"
              style="color: var(--violet)"
            >
              {{ map.title.toUpperCase() }}
            </div>
            <div
              class="card-tag"
              style="border-color: var(--violet); color: var(--violet)"
            >
              Custom
            </div>
            <div class="card-desc">
              {{ map.cols }} × {{ map.rows }} Tiles · {{ map.createdAt ? new Date(map.createdAt).toLocaleDateString('de-DE') : '' }}
            </div>
            <button
              data-testid="delete-map-btn"
              class="delete-btn"
              title="Karte löschen"
              @click.stop="requestDelete(map._id, map.title)"
            >
              ✕
            </button>
          </div>
        </div>
      </div>

      <!-- Confirmation dialog -->
      <Transition name="dialog">
        <div
          v-if="confirmDeleteId"
          class="dialog-backdrop"
          @click.self="cancelDelete"
        >
          <div
            data-testid="delete-confirm-dialog"
            class="dialog"
          >
            <div class="dialog-title">
              Karte löschen?
            </div>
            <div class="dialog-msg">
              <span class="dialog-map-name">„{{ confirmDeleteTitle }}"</span> wird unwiderruflich gelöscht.
            </div>
            <div class="dialog-actions">
              <button
                data-testid="delete-cancel-btn"
                class="dialog-btn dialog-btn--cancel"
                @click="cancelDelete"
              >
                Abbrechen
              </button>
              <button
                data-testid="delete-confirm-btn"
                class="dialog-btn dialog-btn--confirm"
                @click="confirmDelete"
              >
                Löschen
              </button>
            </div>
          </div>
        </div>
      </Transition>

      <!-- Detail view -->
      <div
        v-if="selectedId && detailTiles.length"
        data-testid="map-detail"
        class="detail"
      >
        <div class="detail-header">
          <div
            class="detail-name"
            :style="{ color: detailColor }"
          >
            {{ detailLabel }}
          </div>
          <div
            class="detail-tag"
            :style="{ borderColor: detailColor, color: detailColor }"
          >
            {{ detailTag }}
          </div>
        </div>

        <div class="detail-body">
          <div
            class="map-card-preview"
            :style="{ boxShadow: `6px 6px 0 ${detailColor}` }"
          >
            <div
              class="map-grid"
              :style="detailGridStyle"
            >
              <div
                v-for="(tile, i) in detailTiles"
                :key="i"
                :class="['tile', `tile-${tile.type}`, { 'face-top': tile.faceTop }]"
              />
            </div>
            <div class="overlay overlay-grid" />
            <div class="overlay overlay-scanlines" />
          </div>

          <aside class="detail-sidebar">
            <div
              v-for="stat in detailStats"
              :key="stat.label"
              class="stat-box"
            >
              <span class="stat-label">{{ stat.label }}</span>
              <span class="stat-value">{{ stat.value }}</span>
            </div>
          </aside>
        </div>
      </div><!-- detail -->
    </main>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { getMaps, deleteMap } from '@/api/maps-api'
import type { SavedMap } from '@/api/maps-api'

// ——— Section state ———
const activeSection = ref<'builtin' | 'custom'>('builtin')
const selectedId = ref<string | null>(null)

// ——— Built-in maps ———
function row(opts: { full?: boolean; platforms?: Array<[number, number]>; hazards?: number[]; start?: boolean; goal?: boolean } = {}): string {
  const t = Array<string>(30).fill('.')
  t[0] = '#'; t[29] = '#'
  if (opts.full) { t.fill('#'); return t.join('') }
  ;(opts.platforms ?? []).forEach(([a, b]) => { for (let c = a; c <= b; c++) t[c] = '#' })
  ;(opts.hazards ?? []).forEach(c => { t[c] = 'H' })
  if (opts.start) t[1] = 'S'
  if (opts.goal)  t[28] = 'G'
  return t.join('')
}

const mapLayouts: Record<string, string[]> = {
  cavern: [
    row({ full: true }), row({ full: true }), row(),
    row({ platforms: [[3,8],[21,26]] }), row(),
    row({ platforms: [[8,13],[17,22]] }), row(),
    row({ platforms: [[3,7],[23,27]] }), row(),
    row({ platforms: [[6,11],[19,24]] }), row(),
    row({ platforms: [[2,6],[23,27]] }), row(),
    row({ hazards: [5,6,23,24] }), row(),
    row({ platforms: [[4,8],[21,26]] }),
    row({ start: true, goal: true }),
    (() => { const t = Array<string>(30).fill('#'); for (let c=11;c<=18;c++) t[c]='H'; return t.join('') })(),
    row({ full: true }), row({ full: true }),
  ],
  opensky: [
    row({ full: true }), row(), row(), row({ platforms: [[5,8]] }), row(),
    row({ platforms: [[14,18]] }), row(), row({ platforms: [[22,26]] }), row(),
    row({ platforms: [[3,7]] }), row(), row({ platforms: [[12,16],[20,24]] }), row(),
    row({ platforms: [[6,10]] }), row(), row({ platforms: [[17,21]] }),
    row({ start: true, goal: true }), row({ full: true }), row({ full: true }), row({ full: true }),
  ],
  maze: (() => {
    const L: string[] = []
    for (let r = 0; r < 20; r++) {
      const t = Array<string>(30).fill('.'); t[0]='#'; t[29]='#'
      if (r<=1||r>=17){t.fill('#');L.push(t.join(''));continue}
      if(!(r===6||r===7))t[10]='#'
      if(r>=2&&r<=13)t[20]='#'
      if(r===14)for(let c=2;c<=9;c++)t[c]='#'
      if(r===11)for(let c=2;c<=9;c++)t[c]='#'
      if(r===8){for(let c=2;c<=9;c++)t[c]='#';for(let c=11;c<=19;c++)t[c]='#'}
      if(r===13)for(let c=11;c<=19;c++)t[c]='#'
      if(r===5){t[3]=t[4]=t[5]=t[6]=t[7]='H'}
      if(r===9){for(let c=12;c<=18;c++)t[c]='H'}
      if(r===16){t[22]=t[23]=t[24]=t[25]='H';t[1]='S';t[28]='G'}
      t[0]='#';t[29]='#';L.push(t.join(''))
    }
    return L
  })(),
  flatlands: [
    row({full:true}),row({full:true}),row(),row(),row(),row(),row(),row(),
    row(),row(),row(),row(),row(),row(),row(),row(),
    row({start:true,goal:true}),row({full:true}),row({full:true}),row({full:true}),
  ],
  bridge: [
    row({full:true}),row({full:true}),row(),row(),row(),row(),row(),row(),
    row(),row(),row(),row(),row(),row(),row(),row(),
    row({start:true,goal:true}),
    (()=>{const t=Array<string>(30).fill('#');for(let c=13;c<=17;c++)t[c]='H';return t.join('')})(),
    row({full:true}),row({full:true}),
  ],
  steps: (() => {
    const L: string[] = []
    for (let r=0;r<20;r++){
      const t=Array<string>(30).fill('.');t[0]='#';t[29]='#'
      if(r<=1||r>=18){t.fill('#');L.push(t.join(''));continue}
      if(r===15)for(let c=6;c<=9;c++)t[c]='#'
      if(r===14)for(let c=12;c<=15;c++)t[c]='#'
      if(r===13)for(let c=18;c<=21;c++)t[c]='#'
      if(r===16){for(let c=1;c<=5;c++)t[c]='#';for(let c=22;c<=28;c++)t[c]='#';t[1]='S';t[28]='G'}
      if(r===17)t.fill('#')
      t[0]='#';t[29]='#';L.push(t.join(''))
    }
    return L
  })(),
}

type TileType = 'solid' | 'empty' | 'start' | 'goal' | 'hazard' | 'platform'

function builtinTiles(mapId: string): { type: TileType; faceTop: boolean }[] {
  const layout = mapLayouts[mapId] ?? []
  return layout.flatMap((rowStr, ri) =>
    [...rowStr].map((ch, ci) => ({
      type: (ch==='#'?'solid':ch==='S'?'start':ch==='G'?'goal':ch==='H'?'hazard':'empty') as TileType,
      faceTop: ch==='#' && ri>0 && layout[ri-1][ci]!=='#',
    }))
  )
}

function countBuiltin(mapId: string, type: TileType) {
  return builtinTiles(mapId).filter(t => t.type === type).length
}

const tabs = [
  { id:'cavern',    label:'Cavern',    color:'var(--fg-dim)', tag:'Balanced',         desc:'50/50 · 2 Routes · Moderate Choke-Points',    badge:'2/5', cols:30, rows:20 },
  { id:'opensky',   label:'Open Sky',  color:'var(--teal)',   tag:'Attacker-Friendly', desc:'Wide open · 4+ Routes · Few Choke-Points',    badge:'1/5', cols:30, rows:20 },
  { id:'maze',      label:'Maze',      color:'var(--red)',    tag:'Defender-Friendly', desc:'Tight corridors · 1 Route · Heavy Choke-Points',badge:'4/5',cols:30, rows:20 },
  { id:'flatlands', label:'Flatlands', color:'var(--teal)',   tag:'Tutorial',          desc:'No jumps needed · Straight path · Zone 1',    badge:'1/5', cols:30, rows:20 },
  { id:'bridge',    label:'Bridge',    color:'var(--violet)', tag:'Beginner',          desc:'One gap · One jump · Zone 1',                  badge:'1/5', cols:30, rows:20 },
  { id:'steps',     label:'Steps',     color:'var(--fg)',     tag:'Beginner',          desc:'Gentle staircases · 3 small jumps · Zone 1',  badge:'1/5', cols:30, rows:20 },
]

// ——— Custom maps ———
const customMaps = ref<SavedMap[]>([])
const customLoading = ref(true)

onMounted(async () => {
  try { customMaps.value = await getMaps() }
  finally { customLoading.value = false }
})

const confirmDeleteId = ref<string | null>(null)
const confirmDeleteTitle = ref('')

function requestDelete(id: string, title: string) {
  confirmDeleteId.value = id
  confirmDeleteTitle.value = title
}

function cancelDelete() {
  confirmDeleteId.value = null
}

async function confirmDelete() {
  if (!confirmDeleteId.value) return
  const id = confirmDeleteId.value
  confirmDeleteId.value = null
  await deleteMap(id)
  customMaps.value = customMaps.value.filter(m => m._id !== id)
  if (selectedId.value === id) selectedId.value = null
}

function customTiles(map: SavedMap): { type: TileType; faceTop: boolean }[] {
  const result: { type: TileType; faceTop: boolean }[] = []
  for (let r = 0; r < map.rows; r++) {
    for (let c = 0; c < map.cols; c++) {
      const t = map.tiles[r * map.cols + c]
      const type: TileType = t===1?'solid':t===2?'platform':t===3?'start':t===4?'goal':'empty'
      const faceTop = t===1 && r>0 && map.tiles[(r-1)*map.cols+c]!==1
      result.push({ type, faceTop })
    }
  }
  return result
}

// ——— Section tabs config ———
const sections = computed(() => [
  { id: 'builtin' as const, label: 'Vorgefertigte Karten', count: tabs.length },
  { id: 'custom'  as const, label: 'Eigene Karten',        count: customMaps.value.length },
])

// ——— Detail view (computed from selected) ———
const selectedBuiltin = computed(() => tabs.find(t => t.id === selectedId.value) ?? null)
const selectedCustom  = computed(() => customMaps.value.find(m => m._id === selectedId.value) ?? null)

const detailTiles = computed<{ type: TileType; faceTop: boolean }[]>(() => {
  if (selectedBuiltin.value) return builtinTiles(selectedBuiltin.value.id)
  if (selectedCustom.value)  return customTiles(selectedCustom.value)
  return []
})

const detailCols = computed(() =>
  selectedBuiltin.value?.cols ?? selectedCustom.value?.cols ?? 30
)
const detailRows = computed(() =>
  selectedBuiltin.value?.rows ?? selectedCustom.value?.rows ?? 20
)

const TILE = 40
const detailGridStyle = computed(() => ({
  display: 'grid',
  gridTemplateColumns: `repeat(${detailCols.value}, ${TILE}px)`,
  gridTemplateRows:    `repeat(${detailRows.value}, ${TILE}px)`,
  width:  `${detailCols.value * TILE}px`,
  height: `${detailRows.value * TILE}px`,
  position: 'relative' as const,
  zIndex: 1,
}))

const detailColor = computed(() =>
  selectedBuiltin.value?.color ?? 'var(--violet)'
)
const detailLabel = computed(() =>
  (selectedBuiltin.value?.label ?? selectedCustom.value?.title ?? '').toUpperCase()
)
const detailTag = computed(() =>
  selectedBuiltin.value?.tag ?? 'Custom'
)
const detailStats = computed(() => {
  if (selectedBuiltin.value) {
    const id = selectedBuiltin.value.id
    return [
      { label: 'Solid Tiles', value: countBuiltin(id, 'solid') },
      { label: 'Hazards',     value: countBuiltin(id, 'hazard') },
    ]
  }
  if (selectedCustom.value) {
    const m = selectedCustom.value
    return [
      { label: 'Tiles',   value: `${m.cols} × ${m.rows}` },
      { label: 'Erstellt', value: m.createdAt ? new Date(m.createdAt).toLocaleDateString('de-DE') : '–' },
    ]
  }
  return []
})
</script>

<style scoped>
.page {
  position: fixed; inset: 0;
  background: var(--bg); color: var(--fg);
  font-family: 'Space Grotesk', sans-serif;
  display: flex; flex-direction: column;
}

.bg-grid {
  position: fixed; inset: 0; pointer-events: none; z-index: 0;
  background-image:
    linear-gradient(rgba(240,237,230,0.035) 1px, transparent 1px),
    linear-gradient(90deg, rgba(240,237,230,0.035) 1px, transparent 1px);
  background-size: 60px 60px;
}

/* — TOPBAR — */
.topbar {
  position: relative; z-index: 10;
  display: flex; justify-content: space-between; align-items: center;
  padding: 16px 32px; border-bottom: 1px solid rgba(240,237,230,0.08);
  height: 68px; flex-shrink: 0;
}
.topbar-left { display: flex; align-items: center; gap: 36px; }
.brand-block { display: flex; flex-direction: column; gap: 2px; }
.brand-eyebrow {
  font-family: 'Space Mono', monospace; font-size: 9px;
  letter-spacing: 0.28em; text-transform: uppercase; color: var(--fg-dim);
}
.brand-wordmark { font-size: 20px; font-weight: 700; letter-spacing: 0.06em; line-height: 1; }
.dead { color: var(--fg); }
.lock { color: var(--teal); }
.breadcrumb {
  display: flex; align-items: center; gap: 10px;
  font-family: 'Space Mono', monospace; font-size: 10px;
  letter-spacing: 0.18em; text-transform: uppercase; color: var(--fg-dim);
}
.sep { opacity: 0.4; }
.crumb { color: var(--fg-dim); text-decoration: none; transition: color 0.15s; }
.crumb:hover { color: var(--fg); }
.crumb-active { color: var(--violet); }
.back-link {
  font-family: 'Space Mono', monospace; font-size: 10px;
  letter-spacing: 0.2em; text-transform: uppercase;
  color: var(--fg-dim); text-decoration: none; transition: color 0.15s;
}
.back-link:hover { color: var(--fg); }

/* — MAIN CONTENT — */
.content {
  position: relative; z-index: 5;
  flex: 1; overflow-y: auto; overflow-x: hidden;
  padding: 32px 32px 60px;
}

/* — SECTION TABS — */
.section-tabs {
  display: flex; gap: 0; margin-bottom: 32px; align-items: center;
}
.section-tab {
  font-family: 'Space Mono', monospace; font-size: 11px;
  letter-spacing: 0.18em; text-transform: uppercase;
  padding: 10px 28px; border: 3px solid var(--fg-dim);
  background: transparent; color: var(--fg-dim); cursor: pointer;
  transition: all 0.15s;
}
.section-tab:not(:first-child) { margin-left: -3px; }
.section-tab.active { border-color: var(--fg); background: var(--fg); color: var(--bg); z-index: 2; }
.tab-badge {
  display: inline-block; font-size: 8px; padding: 1px 5px;
  border: 1px solid currentColor; margin-left: 7px; vertical-align: middle;
  letter-spacing: 0.1em; opacity: 0.7;
}
.section-tab.active .tab-badge { opacity: 1; }
.new-map-btn {
  font-family: 'Space Mono', monospace; font-size: 10px;
  letter-spacing: 0.18em; text-transform: uppercase;
  color: var(--violet); text-decoration: none; border: 2px solid var(--violet);
  padding: 9px 18px; margin-left: 16px;
  transition: background 0.15s, color 0.15s;
}
.new-map-btn:hover { background: var(--violet); color: var(--bg); }

/* — CARDS GRID — */
.cards-grid-wrap { position: relative; z-index: 1; width: 100%; }
.cards-grid {
  position: relative; z-index: 1;
  display: flex; flex-wrap: wrap; gap: 16px;
  width: 100%;
}
.map-card-item {
  border: 2px solid rgba(240,237,230,0.2);
  background: rgba(26,26,24,0.6);
  padding: 16px 20px; min-width: 200px; flex: 1;
  position: relative;
  cursor: pointer; user-select: none;
  transition: border-color 0.15s, box-shadow 0.15s, transform 0.12s;
  box-shadow: 4px 4px 0 rgba(240,237,230,0.08);
}
.map-card-item:hover { transform: translateY(-3px); border-color: rgba(240,237,230,0.5); }
.map-card-item.selected { transform: translateY(-3px); }
.card-label { font-size: 18px; font-weight: 700; letter-spacing: 0.07em; margin-bottom: 6px; }
.card-tag {
  display: inline-block; font-family: 'Space Mono', monospace;
  font-size: 9px; letter-spacing: 0.2em; text-transform: uppercase;
  padding: 3px 8px; border: 2px solid; margin-bottom: 8px;
}
.card-desc {
  font-family: 'Space Mono', monospace; font-size: 10px;
  color: var(--fg-dim); letter-spacing: 0.1em; text-transform: uppercase; margin-bottom: 8px;
}
.card-badge {
  font-family: 'Space Mono', monospace; font-size: 9px; color: var(--fg-dim); letter-spacing: 0.12em;
}
.delete-btn {
  position: absolute; top: 8px; right: 8px;
  background: none; border: 2px solid rgba(226,75,74,0.4);
  color: rgba(226,75,74,0.6); font-size: 11px; cursor: pointer;
  width: 24px; height: 24px; display: flex; align-items: center; justify-content: center;
  transition: background 0.15s, color 0.15s, border-color 0.15s;
  line-height: 1;
}
.delete-btn:hover { background: var(--red); color: var(--bg); border-color: var(--red); }

/* — CONFIRMATION DIALOG — */
.dialog-backdrop {
  position: fixed; inset: 0; z-index: 100;
  background: rgba(26,26,24,0.75);
  display: flex; align-items: center; justify-content: center;
  backdrop-filter: blur(2px);
}
.dialog {
  background: var(--bg); border: 3px solid var(--red);
  box-shadow: 8px 8px 0 var(--red);
  padding: 32px 40px; min-width: 320px; max-width: 480px;
}
.dialog-title {
  font-family: 'Space Mono', monospace; font-size: 13px;
  letter-spacing: 0.24em; text-transform: uppercase;
  color: var(--red); margin-bottom: 16px;
}
.dialog-msg {
  font-size: 14px; color: var(--fg); line-height: 1.5; margin-bottom: 28px;
}
.dialog-map-name { color: var(--violet); font-weight: 700; }
.dialog-actions { display: flex; gap: 12px; justify-content: flex-end; }
.dialog-btn {
  font-family: 'Space Grotesk', sans-serif; font-size: 12px; font-weight: 700;
  letter-spacing: 0.14em; text-transform: uppercase;
  padding: 10px 24px; border: 3px solid; background: transparent; cursor: pointer;
  transition: background 0.15s, color 0.15s;
}
.dialog-btn--cancel { border-color: var(--fg-dim); color: var(--fg-dim); }
.dialog-btn--cancel:hover { border-color: var(--fg); color: var(--fg); }
.dialog-btn--confirm { border-color: var(--red); color: var(--red); }
.dialog-btn--confirm:hover { background: var(--red); color: var(--bg); }
.dialog-enter-active, .dialog-leave-active { transition: opacity 0.15s ease; }
.dialog-enter-from, .dialog-leave-to { opacity: 0; }

/* — STATUS — */
.status-msg {
  font-family: 'Space Mono', monospace; font-size: 10px;
  letter-spacing: 0.14em; color: var(--fg-dim); padding: 20px 0;
}

/* — DETAIL — */
.detail {
  position: relative; z-index: 1;
  margin-top: 40px; width: 100%;
  border-top: 2px solid rgba(240,237,230,0.12); padding-top: 32px;
}
.detail-header { margin-bottom: 16px; display: flex; align-items: center; gap: 16px; }
.detail-name { font-size: 38px; font-weight: 700; letter-spacing: 0.07em; line-height: 1; }
.detail-tag {
  font-family: 'Space Mono', monospace; font-size: 10px;
  letter-spacing: 0.22em; text-transform: uppercase; padding: 4px 12px; border: 2px solid;
}

/* — DETAIL BODY — */
.detail-body {
  display: flex; gap: 24px; align-items: flex-start;
}
.detail-sidebar {
  display: flex; flex-direction: column; gap: 0;
  flex-shrink: 0; width: 180px;
}
.detail-sidebar .stat-box {
  font-family: 'Space Mono', monospace; font-size: 11px; font-weight: 700;
  letter-spacing: 0.1em; text-transform: uppercase;
  border: 3px solid var(--fg); padding: 12px 16px; cursor: default; line-height: 1.4;
}
.detail-sidebar .stat-box:not(:first-child) { margin-top: -3px; }
.detail-sidebar .stat-box:hover { background: var(--fg); color: var(--bg); }
.detail-sidebar .stat-label { display: block; font-size: 8px; color: var(--fg-dim); letter-spacing: 0.2em; margin-bottom: 4px; font-weight: 400; }
.detail-sidebar .stat-box:hover .stat-label { color: rgba(44,44,42,0.55); }
.detail-sidebar .stat-value { font-size: 20px; }

/* — MAP PREVIEW — */
.map-card-preview { position: relative; border: 3px solid var(--fg); line-height: 0; overflow: auto; flex-shrink: 0; }
/* — TILES — */
.tile { width: 100%; height: 100%; }
.map-grid { }
.overlay { position: absolute; inset: 0; pointer-events: none; z-index: 3; }
.overlay-grid {
  background-image:
    linear-gradient(rgba(240,237,230,0.035) 1px, transparent 1px),
    linear-gradient(90deg, rgba(240,237,230,0.035) 1px, transparent 1px);
  background-size: 32px 32px;
}
.overlay-scanlines {
  background: repeating-linear-gradient(
    to bottom, transparent 0px, transparent 3px, rgba(0,0,0,0.10) 3px, rgba(0,0,0,0.10) 4px
  );
}

.tile-empty    { background: transparent; }
.tile-solid    { background: #1E1E1C; box-shadow: inset 0 0 0 1px rgba(127,119,221,0.3); }
.tile-solid.face-top { box-shadow: inset 0 0 0 1px rgba(127,119,221,0.3), inset 0 3px 0 rgba(127,119,221,0.55); }
.tile-platform { background: #4a3b1a; box-shadow: inset 0 2px 0 #ffaa44; }
.tile-start    { background: var(--teal); box-shadow: inset 0 0 0 2px rgba(255,255,255,0.25), 0 0 14px 5px rgba(29,158,117,0.65); animation: glow-teal 1.8s ease-in-out infinite alternate; position: relative; z-index: 2; }
.tile-goal     { background: var(--red);  box-shadow: inset 0 0 0 2px rgba(255,255,255,0.25), 0 0 14px 5px rgba(226,75,74,0.65);  animation: glow-red  1.8s ease-in-out infinite alternate; position: relative; z-index: 2; }
.tile-hazard   { background: #1A1A18; background-image: repeating-linear-gradient(45deg, rgba(226,75,74,0.7) 0px, rgba(226,75,74,0.7) 4px, rgba(127,119,221,0.25) 4px, rgba(127,119,221,0.25) 8px); box-shadow: inset 0 0 0 1px rgba(226,75,74,0.4); }
@keyframes glow-teal { from { box-shadow: inset 0 0 0 2px rgba(255,255,255,0.15), 0 0 8px 2px rgba(29,158,117,0.45); } to { box-shadow: inset 0 0 0 2px rgba(255,255,255,0.35), 0 0 20px 8px rgba(29,158,117,0.85); } }
@keyframes glow-red  { from { box-shadow: inset 0 0 0 2px rgba(255,255,255,0.15), 0 0 8px 2px rgba(226,75,74,0.45);  } to { box-shadow: inset 0 0 0 2px rgba(255,255,255,0.35), 0 0 20px 8px rgba(226,75,74,0.85);  } }

</style>
