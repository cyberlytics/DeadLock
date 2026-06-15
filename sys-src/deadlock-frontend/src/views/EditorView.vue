<template>
  <div class="page">
    <div class="bg-grid" />

    <header class="topbar">
      <div class="topbar-left">
        <div class="brand-block">
          <span class="brand-eyebrow">WAE · Map Editor</span>
          <div class="brand-wordmark">
            <span class="dead">DEAD</span><span class="lock">LOCK</span>
          </div>
        </div>
        <nav class="breadcrumb">
          <RouterLink
            to="/"
            class="crumb"
          >
            Hauptmenü
          </RouterLink>
          <span class="sep">/</span>
          <span class="crumb-active">Editor</span>
        </nav>
      </div>
      <div class="topbar-right">
        <RouterLink
          to="/"
          class="back-link"
        >
          ← Zurück
        </RouterLink>
      </div>
    </header>

    <main class="workspace">
      <EditorToolbar
        :active-tool="activeTool"
        :counts="counts"
        @select="activeTool = $event"
      />

      <section class="canvas-area">
        <div
          class="canvas-header"
          :style="headerStyle"
        >
          <div class="title-wrap">
            <input
              v-model="mapTitle"
              class="canvas-title-input"
            >
            <div
              v-if="isDuplicateTitle"
              data-testid="duplicate-title-warning"
              class="duplicate-warning"
            >
              ⚠ Eine Karte mit diesem Namen existiert bereits
            </div>
          </div>
          <div class="canvas-meta">
            <span>Grid · <span class="dim-val">30 × 20</span></span>
            <span>Tile · <span class="dim-val">{{ tileSize }} px</span></span>
          </div>
        </div><!-- canvas-header -->
        <div class="editor-card">
          <div
            class="editor-grid"
            :class="{ 'tool-eraser': activeTool === 'eraser' }"
            :style="gridStyle"
            @mousedown.prevent="onMouseDown"
            @mouseover="onMouseOver"
            @mouseup="isPainting = false"
            @mouseleave="isPainting = false"
            @contextmenu.prevent
          >
            <div
              v-for="(cell, idx) in flatGrid"
              :key="idx"
              class="cell"
              :class="cellClass(cell, idx)"
              :data-idx="idx"
            />
          </div>
          <div
            class="overlay overlay-grid"
            :style="overlayStyle"
          />
          <div class="overlay overlay-scanlines" />
        </div>
        <div class="canvas-hint">
          <span>Klick · Einzelne Kachel</span>
          <span>Drag · Mehrere Kacheln</span>
          <span>RMB · Radierer</span>
        </div>
      </section>

      <aside class="properties">
        <div class="prop-group">
          <div class="prop-group-label">
            <span class="accent">//</span> Map Properties
          </div>
          <div class="prop-row">
            <span class="prop-key">Erstellt</span>
            <span class="prop-val">{{ today }}</span>
          </div>
          <div class="prop-row">
            <span class="prop-key">Sichtbarkeit</span>
            <span
              class="prop-val"
              style="color: var(--violet)"
            >Privat</span>
          </div>
        </div>
        <div class="prop-group">
          <div class="prop-group-label">
            <span class="accent">//</span> Validierung
          </div>
          <div class="validation-list">
            <div
              class="validation-item"
              :class="counts.start > 0 ? 'ok' : 'fail'"
            >
              <span class="val-icon">{{ counts.start > 0 ? '✓' : '✕' }}</span>
              <span>{{ counts.start > 0 ? 'Start platziert' : 'Start fehlt' }}</span>
            </div>
            <div
              class="validation-item"
              :class="counts.goal > 0 ? 'ok' : 'fail'"
            >
              <span class="val-icon">{{ counts.goal > 0 ? '✓' : '✕' }}</span>
              <span>{{ counts.goal > 0 ? 'Ziel platziert' : 'Ziel fehlt' }}</span>
            </div>
          </div>
        </div>
      </aside>
    </main>

    <Transition name="toast">
      <div
        v-if="showErrors"
        class="error-toast"
      >
        <span class="error-toast-title">// Speichern nicht möglich</span>
        <ul class="error-list">
          <li
            v-for="msg in validationErrors"
            :key="msg"
          >
            {{ msg }}
          </li>
        </ul>
        <button
          class="error-close"
          @click="showErrors = false"
        >
          ✕
        </button>
      </div>
    </Transition>

    <Transition name="toast">
      <div
        v-if="saveSuccessMsg"
        class="success-toast"
      >
        <span class="success-toast-icon">✓</span>
        <span class="success-toast-msg">{{ saveSuccessMsg }}</span>
        <button
          class="error-close"
          @click="saveSuccessMsg = ''"
        >
          ✕
        </button>
      </div>
    </Transition>

    <footer class="action-bar">
      <div
        class="action-status"
        :class="readyToSave ? 'ready' : canSave ? 'tested' : 'draft'"
      >
        <div class="dot" />
        <span>{{
          playtestState.saved ? 'Gespeichert · Grid ändern um erneut zu speichern' :
          readyToSave ? 'Bereit · Karte kann gespeichert werden' :
          canSave ? 'Probelauf erforderlich · Karte erst testen' :
          'Entwurf · Fehlende Pflicht-Tiles'
        }}</span>
      </div>
      <div class="action-buttons">
        <RouterLink
          to="/"
          class="btn btn-ghost"
        >
          Zurück
        </RouterLink>
        <button
          v-if="canSave && !playtestState.completed"
          class="btn btn-test"
          @click="startPlaytest"
        >
          ▶ Probelauf
        </button>
        <button
          class="btn btn-save"
          :disabled="!readyToSave || isSaving"
          @click="trySave"
        >
          {{ isSaving ? 'Wird gespeichert…' : 'Speichern →' }}
        </button>
      </div>
    </footer>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import EditorToolbar from '@/components/EditorToolbar.vue'
import { createEmptyGrid, EditorTileType, type EditorTileTypeValue } from '@/game/editor/editor-grid'
import { paintTile } from '@/game/editor/editor-paint'
import { toolFromKey } from '@/game/editor/editor-toolbar'
import { serializeMap, deserializeMap, editorGridToTileMapData } from '@/game/editor/editor-serial'
import { validateMap } from '@/game/editor/editor-validation'
import {
  createPlaytestState,
  markPlaytestComplete,
  markSaved,
  resetPlaytest,
  canSaveWithPlaytest,
  gridChanged,
} from '@/game/editor/editor-playtest'
import { saveMap, getMaps } from '@/api/maps-api'
import type { SavedMap } from '@/api/maps-api'

const route = useRoute()
const router = useRouter()

const COLS = 30
const ROWS = 20

const tileSize = ref(36)

function computeTileSize() {
  const availW = window.innerWidth  - 200 - 260 - 48   // sidebar + properties + padding
  const availH = window.innerHeight - 68  - 76  - 100  // topbar + actionbar + header/hint
  tileSize.value = Math.max(16, Math.floor(Math.min(availW / COLS, availH / ROWS)))
}

const gridStyle = computed(() => ({
  gridTemplateColumns: `repeat(${COLS}, ${tileSize.value}px)`,
  gridTemplateRows:    `repeat(${ROWS}, ${tileSize.value}px)`,
}))
const overlayStyle  = computed(() => ({ backgroundSize: `${tileSize.value}px ${tileSize.value}px` }))
const headerStyle   = computed(() => ({ width: `${COLS * tileSize.value}px` }))

const mapTitle = ref('UNTITLED MAP')
const activeTool = ref('solid')
const grid = ref(createEmptyGrid(COLS, ROWS))
const isPainting = ref(false)
const paintButton = ref(0)

const flatGrid = computed(() => grid.value.flat())

const counts = computed(() => {
  let start = 0, goal = 0, solid = 0, platform = 0
  for (const row of grid.value) {
    for (const cell of row) {
      if (cell === EditorTileType.START)    start++
      if (cell === EditorTileType.GOAL)     goal++
      if (cell === EditorTileType.SOLID)    solid++
      if (cell === EditorTileType.PLATFORM) platform++
    }
  }
  return { start, goal, solid, platform }
})

const validationErrors = ref<string[]>([])
const showErrors = ref(false)
const saveSuccessMsg = ref('')
const isSaving = ref(false)
const playtestState = ref(createPlaytestState())

const canSave = computed(() => counts.value.start > 0 && counts.value.goal > 0)
const readyToSave = computed(() => canSaveWithPlaytest(canSave.value, playtestState.value))

const existingMaps = ref<SavedMap[]>([])
const isDuplicateTitle = computed(() =>
  existingMaps.value.some(m => m.title.trim().toLowerCase() === mapTitle.value.trim().toLowerCase())
)

let errorTimer: ReturnType<typeof setTimeout> | null = null

async function trySave() {
  const result = validateMap(grid.value, mapTitle.value)
  if (!result.valid) {
    validationErrors.value = result.errors.map(e => e.message)
    showErrors.value = true
    if (errorTimer) clearTimeout(errorTimer)
    errorTimer = setTimeout(() => { showErrors.value = false }, 3500)
    return
  }
  if (!playtestState.value.completed) {
    validationErrors.value = ['Karte muss zuerst getestet werden']
    showErrors.value = true
    if (errorTimer) clearTimeout(errorTimer)
    errorTimer = setTimeout(() => { showErrors.value = false }, 3500)
    return
  }
  showErrors.value = false
  isSaving.value = true
  try {
    await saveMap(serializeMap(grid.value, mapTitle.value))
    playtestState.value = markSaved(playtestState.value)
    saveSuccessMsg.value = `"${mapTitle.value}" gespeichert`
    if (errorTimer) clearTimeout(errorTimer)
    errorTimer = setTimeout(() => { saveSuccessMsg.value = '' }, 3500)
  } catch (err: unknown) {
    const msg = (err as Error).message
    if (msg === 'UNAUTHORIZED') {
      validationErrors.value = ['Bitte zuerst einloggen']
    } else if (msg === 'NETWORK_ERROR') {
      validationErrors.value = ['Keine Verbindung zum Server']
    } else {
      validationErrors.value = ['Speichern fehlgeschlagen']
    }
    showErrors.value = true
    if (errorTimer) clearTimeout(errorTimer)
    errorTimer = setTimeout(() => { showErrors.value = false }, 3500)
  } finally {
    isSaving.value = false
  }
}

function startPlaytest() {
  const tileMapData = editorGridToTileMapData(grid.value, mapTitle.value)
  sessionStorage.setItem('playtest-map', JSON.stringify(tileMapData))
  sessionStorage.setItem('editor-draft', JSON.stringify(serializeMap(grid.value, mapTitle.value)))
  router.push('/playtest')
}

function paint(idx: number, tool: string) {
  const { col, row } = idxToColRow(idx)
  const prev = grid.value
  grid.value = paintTile(prev, col, row, tool)
  if (gridChanged(prev, grid.value)) {
    playtestState.value = resetPlaytest(playtestState.value)
  }
}

const today = new Date().toLocaleDateString('de-DE', { day: '2-digit', month: 'short', year: 'numeric' })

function idxToColRow(idx: number) {
  return { col: idx % COLS, row: Math.floor(idx / COLS) }
}

function onMouseDown(e: MouseEvent) {
  const target = e.target as HTMLElement
  const idx = Number(target.dataset.idx)
  if (isNaN(idx)) return
  isPainting.value = true
  paintButton.value = e.button
  paint(idx, e.button === 2 ? 'eraser' : activeTool.value)
}

function onMouseOver(e: MouseEvent) {
  if (!isPainting.value) return
  const target = e.target as HTMLElement
  const idx = Number(target.dataset.idx)
  if (isNaN(idx)) return
  paint(idx, paintButton.value === 2 ? 'eraser' : activeTool.value)
}

function cellClass(cell: EditorTileTypeValue, idx: number): string {
  const row = Math.floor(idx / COLS)
  const col = idx % COLS
  if (cell === EditorTileType.SOLID) {
    const above = row > 0 ? grid.value[row - 1][col] : EditorTileType.SOLID
    return above !== EditorTileType.SOLID ? 'solid face-top' : 'solid'
  }
  if (cell === EditorTileType.START)    return 'start'
  if (cell === EditorTileType.GOAL)     return 'goal'
  if (cell === EditorTileType.PLATFORM) return 'platform'
  return 'empty'
}

function onKeydown(e: KeyboardEvent) {
  if ((e.target as HTMLElement).tagName === 'INPUT') return
  const tool = toolFromKey(e.key)
  if (tool) activeTool.value = tool
  if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); /* MAP-6/7 */ }
}

onMounted(() => {
  const draft = sessionStorage.getItem('editor-draft')
  if (draft) {
    try {
      const { grid: saved, title } = deserializeMap(JSON.parse(draft))
      grid.value = saved
      mapTitle.value = title
    } catch { /* ignorieren wenn Draft korrupt */ }
    sessionStorage.removeItem('editor-draft')
  }

  if (route.query.playtested === '1') {
    playtestState.value = markPlaytestComplete(playtestState.value)
    router.replace('/editor')
  }

  getMaps().then(maps => { existingMaps.value = maps }).catch(() => {})
  computeTileSize()
  window.addEventListener('resize', computeTileSize)
  document.addEventListener('keydown', onKeydown)
  document.addEventListener('mouseup', () => { isPainting.value = false })
})
onUnmounted(() => {
  window.removeEventListener('resize', computeTileSize)
  document.removeEventListener('keydown', onKeydown)
  if (errorTimer) clearTimeout(errorTimer)
})
</script>

<style scoped>
.page {
  position: fixed;
  inset: 0;
  background: var(--bg);
  color: var(--fg);
  font-family: 'Space Grotesk', sans-serif;
  display: flex;
  flex-direction: column;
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
  padding: 16px 32px;
  border-bottom: 1px solid rgba(240,237,230,0.08);
  height: 68px;
  flex-shrink: 0;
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
  letter-spacing: 0.2em; text-transform: uppercase; color: var(--fg-dim);
  text-decoration: none; transition: color 0.15s;
}
.back-link:hover { color: var(--fg); }

/* — WORKSPACE — */
.workspace {
  position: relative; z-index: 5;
  display: grid;
  grid-template-columns: 200px 1fr 260px;
  flex: 1;
  overflow: hidden;
}

/* — CANVAS — */
.canvas-area {
  display: flex; flex-direction: column;
  align-items: center; justify-content: center;
  padding: 24px 20px; overflow: hidden;
}
.canvas-header {
  display: flex; align-items: center; justify-content: space-between;
  margin-bottom: 12px; gap: 16px; flex-shrink: 0;
}
.canvas-title-input {
  background: transparent; border: none;
  font-family: 'Space Grotesk', sans-serif;
  font-size: 20px; font-weight: 700; letter-spacing: 0.06em;
  color: var(--fg); padding: 4px 8px;
  border-bottom: 2px dashed transparent; outline: none; width: 240px;
  transition: border-color 0.15s;
}
.canvas-title-input:hover, .canvas-title-input:focus { border-bottom-color: var(--violet); }
.title-wrap { display: flex; flex-direction: column; gap: 4px; }
.duplicate-warning {
  font-family: 'Space Mono', monospace; font-size: 10px;
  letter-spacing: 0.12em; color: #ffaa44;
  display: flex; align-items: center; gap: 6px;
}
.canvas-meta {
  font-family: 'Space Mono', monospace; font-size: 10px;
  color: var(--fg-dim); letter-spacing: 0.18em; text-transform: uppercase;
  display: flex; gap: 16px; align-items: center;
}
.dim-val { color: var(--fg); }
.editor-card {
  border: 3px solid var(--fg);
  box-shadow: 6px 6px 0 var(--violet);
  background: var(--bg);
  position: relative;
  line-height: 0;
}

.editor-grid {
  display: grid;
  cursor: cell;
  user-select: none;
  position: relative;
  z-index: 1;
}
.editor-grid.tool-eraser {
  cursor: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='20' height='20' viewBox='0 0 20 20'%3E%3Crect x='2' y='5' width='16' height='10' rx='1' fill='%23f0ede6' stroke='%23666' stroke-width='1.5'/%3E%3C/svg%3E") 10 15, cell;
}

.overlay {
  position: absolute; inset: 0; pointer-events: none; z-index: 3;
}
.overlay-grid {
  background-image:
    linear-gradient(rgba(240,237,230,0.07) 1px, transparent 1px),
    linear-gradient(90deg, rgba(240,237,230,0.07) 1px, transparent 1px);
}
.overlay-scanlines {
  background: repeating-linear-gradient(
    to bottom, transparent 0, transparent 3px,
    rgba(0,0,0,0.1) 3px, rgba(0,0,0,0.1) 4px
  );
}

/* — CELLS — */
.cell { position: relative; }
.cell:hover { box-shadow: inset 0 0 0 1px var(--violet); z-index: 4; }
.cell.empty    { background: transparent; }
.cell.solid    { background: #1e1e1c; box-shadow: inset 0 0 0 1px rgba(127,119,221,0.3); }
.cell.solid.face-top { box-shadow: inset 0 0 0 1px rgba(127,119,221,0.3), inset 0 2px 0 rgba(127,119,221,0.55); }
.cell.platform {
  background: #4a3b1a;
  box-shadow: inset 0 2px 0 #ffaa44;
}
.cell.start {
  background: var(--teal);
  box-shadow: inset 0 0 0 2px rgba(255,255,255,0.25), 0 0 10px 2px rgba(29,158,117,0.6);
  animation: glow-t 1.8s ease-in-out infinite alternate;
  z-index: 2;
}
.cell.start::before {
  content: 'S'; position: absolute; inset: 0;
  display: flex; align-items: center; justify-content: center;
  font-family: 'Space Mono', monospace; font-size: 10px; font-weight: 700;
  color: rgba(0,0,0,0.65);
}
.cell.goal {
  background: var(--red);
  box-shadow: inset 0 0 0 2px rgba(255,255,255,0.25), 0 0 10px 2px rgba(226,75,74,0.6);
  animation: glow-r 1.8s ease-in-out infinite alternate;
  z-index: 2;
}
.cell.goal::before {
  content: 'G'; position: absolute; inset: 0;
  display: flex; align-items: center; justify-content: center;
  font-family: 'Space Mono', monospace; font-size: 10px; font-weight: 700;
  color: rgba(0,0,0,0.65);
}
@keyframes glow-t {
  from { box-shadow: inset 0 0 0 2px rgba(255,255,255,0.15), 0 0 6px 1px rgba(29,158,117,0.4); }
  to   { box-shadow: inset 0 0 0 2px rgba(255,255,255,0.35), 0 0 14px 4px rgba(29,158,117,0.8); }
}
@keyframes glow-r {
  from { box-shadow: inset 0 0 0 2px rgba(255,255,255,0.15), 0 0 6px 1px rgba(226,75,74,0.4); }
  to   { box-shadow: inset 0 0 0 2px rgba(255,255,255,0.35), 0 0 14px 4px rgba(226,75,74,0.8); }
}

.canvas-hint {
  margin-top: 10px;
  font-family: 'Space Mono', monospace; font-size: 9px;
  color: var(--fg-dim); letter-spacing: 0.14em; text-transform: uppercase;
  display: flex; gap: 20px;
}

/* — PROPERTIES — */
.properties {
  border-left: 1px solid rgba(240,237,230,0.08);
  padding: 24px 18px; display: flex; flex-direction: column;
  gap: 18px; overflow-y: auto;
}
.prop-group {
  border: 2px solid rgba(240,237,230,0.15);
  padding: 14px; background: rgba(26,26,24,0.4);
}
.prop-group-label {
  font-family: 'Space Mono', monospace; font-size: 9px;
  letter-spacing: 0.22em; text-transform: uppercase;
  color: var(--fg-dim); margin-bottom: 12px;
}
.accent { color: var(--violet); }
.prop-row {
  display: flex; justify-content: space-between; align-items: center;
  padding: 6px 0; font-family: 'Space Mono', monospace; font-size: 10px;
}
.prop-key { color: var(--fg-dim); letter-spacing: 0.14em; text-transform: uppercase; }
.prop-val { color: var(--fg); font-weight: 700; letter-spacing: 0.06em; }
.validation-list { display: flex; flex-direction: column; gap: 8px; }
.validation-item {
  display: flex; align-items: center; gap: 10px;
  font-family: 'Space Mono', monospace; font-size: 10px;
  letter-spacing: 0.1em; text-transform: uppercase;
  padding: 8px 10px; border: 2px solid rgba(240,237,230,0.12);
  background: rgba(0,0,0,0.15);
}
.validation-item.ok   { border-color: var(--teal); color: var(--teal); }
.validation-item.fail { border-color: var(--red);  color: var(--red); }
.val-icon { font-family: 'Space Mono', monospace; font-size: 12px; }

/* — ERROR TOAST — */
.error-toast {
  position: fixed; top: 80px; left: 50%; transform: translateX(-50%);
  z-index: 100;
  display: flex; align-items: center; gap: 16px;
  padding: 12px 20px;
  background: #1a1a18;
  border: 2px solid var(--red);
  box-shadow: 4px 4px 0 var(--red);
  white-space: nowrap;
}
.error-toast-title {
  font-family: 'Space Mono', monospace; font-size: 10px;
  letter-spacing: 0.2em; text-transform: uppercase; color: var(--red);
  flex-shrink: 0;
}
.error-list {
  list-style: none; margin: 0; padding: 0;
  display: flex; gap: 16px;
  font-family: 'Space Mono', monospace; font-size: 10px;
  letter-spacing: 0.1em; color: var(--fg);
}
.error-list li::before { content: '✕ '; color: var(--red); }
.error-close {
  background: none; border: none;
  color: var(--fg-dim); font-size: 14px; cursor: pointer; padding: 2px 6px;
  transition: color 0.15s; flex-shrink: 0;
}
.error-close:hover { color: var(--fg); }

.success-toast {
  position: fixed; top: 80px; left: 50%; transform: translateX(-50%);
  z-index: 100;
  display: flex; align-items: center; gap: 12px;
  padding: 12px 20px;
  background: #1a1a18;
  border: 2px solid var(--teal);
  box-shadow: 4px 4px 0 var(--teal);
  white-space: nowrap;
}
.success-toast-icon {
  font-family: 'Space Mono', monospace; font-size: 14px; color: var(--teal);
}
.success-toast-msg {
  font-family: 'Space Mono', monospace; font-size: 10px;
  letter-spacing: 0.15em; text-transform: uppercase; color: var(--fg);
}

.toast-enter-active { transition: opacity 0.2s ease, transform 0.2s ease; }
.toast-leave-active { transition: opacity 0.3s ease, transform 0.3s ease; }
.toast-enter-from  { opacity: 0; transform: translateX(-50%) translateY(-8px); }
.toast-leave-to    { opacity: 0; transform: translateX(-50%) translateY(-8px); }

/* — ACTION BAR — */
.action-bar {
  position: relative; z-index: 10;
  height: 76px; flex-shrink: 0;
  display: flex; align-items: center; justify-content: space-between;
  padding: 0 32px; border-top: 1px solid rgba(240,237,230,0.08); gap: 16px;
}
.action-status {
  font-family: 'Space Mono', monospace; font-size: 10px;
  letter-spacing: 0.18em; text-transform: uppercase; color: var(--fg-dim);
  display: flex; align-items: center; gap: 12px;
}
.dot { width: 8px; height: 8px; border-radius: 50%; background: var(--fg-dim); }
.action-status.draft  .dot { background: var(--violet); box-shadow: 0 0 8px var(--violet); animation: pulse 1.8s ease-in-out infinite; }
.action-status.tested .dot { background: #ffaa44; box-shadow: 0 0 8px #ffaa44; }
.action-status.ready  .dot { background: var(--teal); box-shadow: 0 0 8px var(--teal); }
@keyframes pulse { 0%,100% { opacity: 1; } 50% { opacity: 0.3; } }
.action-buttons { display: flex; gap: 16px; align-items: center; }
.btn {
  font-family: 'Space Grotesk', sans-serif; font-size: 13px; font-weight: 700;
  letter-spacing: 0.16em; text-transform: uppercase;
  padding: 14px 36px; border: 3px solid; background: transparent;
  cursor: pointer; position: relative; outline: none; text-decoration: none;
  display: inline-block;
  transition: transform 0.12s, background 0.12s, color 0.12s;
}
.btn::after {
  content: ''; position: absolute; bottom: -5px; right: -5px;
  width: 100%; height: 100%; border: 3px solid; z-index: -1;
  transition: bottom 0.12s, right 0.12s;
}
.btn:hover { transform: translate(-2px,-2px); }
.btn:hover::after { bottom: -7px; right: -7px; }
.btn-ghost { border-color: var(--fg-dim); color: var(--fg-dim); }
.btn-ghost::after { border-color: var(--fg-dim); }
.btn-ghost:hover { border-color: var(--fg); color: var(--fg); }
.btn-test { border-color: #ffaa44; color: #ffaa44; }
.btn-test::after { border-color: #ffaa44; }
.btn-test:hover { background: rgba(255,170,68,0.08); }
.btn-save { border-color: var(--teal); background: var(--teal); color: var(--bg); }
.btn-save::after { border-color: var(--teal); }
.btn-save:hover:not(:disabled) { background: transparent; color: var(--teal); }
.btn-save:disabled { border-color: var(--fg-dim); background: transparent; color: var(--fg-dim); cursor: not-allowed; transform: none; }
.btn-save:disabled::after { border-color: var(--fg-dim); }
</style>
