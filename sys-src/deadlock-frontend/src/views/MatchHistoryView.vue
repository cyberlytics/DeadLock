<template>
  <div class="mh-root">
    <div class="bg-grid" />
    <div class="scanlines" />
    <div class="blob blob-a" />
    <div class="blob blob-b" />

    <div class="mh-shell">
      <header class="mh-header">
        <button
          class="back-btn"
          @click="router.back()"
        >
          ← Zurück
        </button>
        <div class="mh-eyebrow">
          WAE · DeadLock · Spielerhistorie
        </div>
        <h1 class="mh-title">
          Matchhistorie
        </h1>
        <p class="mh-sub">
          Deine letzten Matches · sortiert nach <span class="mh-sub-accent">Datum</span>
        </p>
      </header>

      <div class="filters">
        <label class="filter">
          <span class="filter-label">Modus</span>
          <div class="select-wrap">
            <select
              v-model="filterMode"
              class="filter-select mode-select"
              @change="reload"
            >
              <option value="all">Alle Modi</option>
              <option value="local">Lokal</option>
              <option value="online">Online</option>
            </select>
            <span class="select-caret">⌄</span>
          </div>
        </label>
        <label class="filter">
          <span class="filter-label">Ergebnis</span>
          <div class="select-wrap">
            <select
              v-model="filterResult"
              class="filter-select result-select"
              @change="reload"
            >
              <option value="all">Alle Ergebnisse</option>
              <option value="win">{{ filterMode === 'local' ? 'Angreifer siegt' : 'Siege' }}</option>
              <option value="loss">{{ filterMode === 'local' ? 'Verteidiger siegt' : 'Niederlagen' }}</option>
              <option value="draw">Unentschieden</option>
            </select>
            <span class="select-caret">⌄</span>
          </div>
        </label>
      </div>

      <div class="board">
        <div class="board-head">
          <span class="col">#</span>
          <span class="col">Map</span>
          <span class="col">Modus</span>
          <span class="col col-center">Runden</span>
          <span class="col col-center">Dauer</span>
          <span class="col col-center">Ergebnis</span>
          <span class="col col-right">Datum</span>
        </div>

        <div
          v-if="loading"
          class="board-state"
        >
          <span class="spinner" />
          <span class="state-text">Lade Matches…</span>
        </div>

        <div
          v-else-if="matches.length === 0"
          class="board-state"
        >
          <span class="state-text">Noch keine Matches</span>
        </div>

        <ul
          v-else
          class="board-body"
        >
          <li
            v-for="(match, i) in matches"
            :key="match.id"
            class="match-row"
            :class="[`result--${match.result}`, i % 2 ? 'row--odd' : '']"
          >
            <span class="col col-num">{{ (page - 1) * PAGE_SIZE + i + 1 }}</span>
            <span class="col col-map">
              <span class="map-badge">{{ match.mapId }}</span>
            </span>
            <span class="col col-mode">{{ match.mode }}</span>
            <span class="col col-center col-rounds">
              <span class="rounds-atk">{{ match.roundsWonAttacker }}</span>
              <span class="rounds-sep">:</span>
              <span class="rounds-def">{{ match.roundsWonDefender }}</span>
            </span>
            <span class="col col-center col-duration">{{ formatDuration(match.durationSeconds) }}</span>
            <span class="col col-center">
              <span
                class="result-badge"
                :class="resultBadgeClass(match)"
              >
                {{ resultLabel(match) }}
              </span>
            </span>
            <span class="col col-right col-date">{{ formatDate(match.createdAt) }}</span>
          </li>
        </ul>
      </div>

      <div
        v-if="hasMore"
        class="load-more-wrap"
      >
        <button
          class="ghost-btn"
          :disabled="loading"
          @click="loadMore"
        >
          Mehr laden
        </button>
      </div>
      <p
        v-else-if="matches.length > 0"
        class="end-hint"
      >
        — Ende der Historie —
      </p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'

interface MatchEntry {
  id: string
  mapId: string
  mode: string
  result: 'win' | 'loss' | 'draw'
  roundsPlayed: number
  roundsWonAttacker: number
  roundsWonDefender: number
  durationSeconds: number
  flagged: boolean
  createdAt: string
}

const PAGE_SIZE = 20
const router = useRouter()

const matches = ref<MatchEntry[]>([])
const loading = ref(false)
const page = ref(1)
const hasMore = ref(false)
const filterResult = ref('all')
const filterMode = ref('all')

function buildUrl(p: number): string {
  const result = filterResult.value !== 'all' ? `&result=${filterResult.value}` : ''
  const mode = filterMode.value !== 'all' ? `&mode=${filterMode.value}` : ''
  return `/api/matches/me?page=${p}${result}${mode}`
}

function resultLabel(match: MatchEntry): string {
  if (match.mode === 'local') {
    return match.result === 'win' ? 'Angreifer' : match.result === 'loss' ? 'Verteidiger' : 'Unentschieden'
  }
  if (match.result === 'win') return 'Sieg'
  if (match.result === 'loss') return 'Niederlage'
  return 'Unentschieden'
}

function resultBadgeClass(match: MatchEntry): string {
  if (match.mode === 'local') {
    return match.result === 'win' ? 'result-badge--local-atk' : match.result === 'loss' ? 'result-badge--local-def' : 'result-badge--draw'
  }
  return `result-badge--${match.result}`
}

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

async function reload() {
  loading.value = true
  page.value = 1
  try {
    const res = await fetch(buildUrl(1))
    const data: MatchEntry[] = await res.json()
    matches.value = data
    hasMore.value = data.length === PAGE_SIZE
  } finally {
    loading.value = false
  }
}

async function loadMore() {
  loading.value = true
  page.value++
  try {
    const res = await fetch(buildUrl(page.value))
    const data: MatchEntry[] = await res.json()
    matches.value.push(...data)
    hasMore.value = data.length === PAGE_SIZE
  } finally {
    loading.value = false
  }
}

onMounted(reload)
</script>

<style scoped>
.mh-root {
  --bg: #0a0a0f;
  --panel: #121219;
  --panel-2: #15151e;
  --fg: #f0ede6;
  --fg-dim: #8b8a93;
  --line: rgba(240, 237, 230, 0.08);
  --accent: #36a6ff;
  --win: #4caf7d;
  --loss: #f2542d;
  --draw: #e8c15a;

  position: relative;
  min-height: 100vh;
  background: var(--bg);
  color: var(--fg);
  font-family: 'Space Grotesk', system-ui, sans-serif;
  overflow-x: hidden;
  padding: 56px 24px 80px;
}

.bg-grid {
  position: fixed; inset: 0; z-index: 0; pointer-events: none;
  background-image:
    linear-gradient(rgba(240, 237, 230, 0.03) 1px, transparent 1px),
    linear-gradient(90deg, rgba(240, 237, 230, 0.03) 1px, transparent 1px);
  background-size: 60px 60px;
}

.scanlines {
  position: fixed; inset: 0; z-index: 1; pointer-events: none;
  background: repeating-linear-gradient(to bottom, transparent 0, transparent 3px,
    rgba(0, 0, 0, 0.12) 3px, rgba(0, 0, 0, 0.12) 4px);
}

.blob { position: fixed; z-index: 0; pointer-events: none; opacity: 0.07; filter: blur(4px); }
.blob-a {
  width: 400px; height: 400px; top: -100px; left: -80px;
  background: var(--accent);
  clip-path: polygon(0 20%, 80% 0, 100% 80%, 20% 100%);
}
.blob-b {
  width: 320px; height: 320px; bottom: -100px; right: -60px;
  background: var(--accent);
  clip-path: polygon(20% 0, 100% 20%, 80% 100%, 0 80%);
}

.mh-shell { position: relative; z-index: 2; max-width: 1080px; margin: 0 auto; }
.mh-header { margin-bottom: 32px; }

.back-btn {
  display: inline-flex; align-items: center; gap: 6px; margin-bottom: 20px;
  padding: 8px 16px; background: transparent; border: 2px solid var(--line);
  color: var(--fg-dim); font-family: 'Space Mono', monospace; font-size: 12px;
  letter-spacing: 0.14em; text-transform: uppercase; cursor: pointer;
  transition: color 0.16s, border-color 0.16s;
}
.back-btn:hover { color: var(--fg); border-color: rgba(240, 237, 230, 0.3); }

.mh-eyebrow {
  font-family: 'Space Mono', monospace; font-size: 11px; letter-spacing: 0.25em;
  text-transform: uppercase; color: var(--fg-dim); margin-bottom: 10px;
}

.mh-title {
  font-size: clamp(44px, 6vw, 72px); font-weight: 700;
  letter-spacing: -0.02em; line-height: 0.95;
}

.mh-sub {
  font-family: 'Space Mono', monospace; font-size: 12px; letter-spacing: 0.14em;
  text-transform: uppercase; color: var(--fg-dim); margin-top: 12px;
}
.mh-sub-accent { color: var(--accent); }

.filters { display: flex; gap: 14px; margin-bottom: 22px; }
.filter { display: flex; flex-direction: column; gap: 7px; max-width: 260px; }
.filter-label {
  font-family: 'Space Mono', monospace; font-size: 10px;
  letter-spacing: 0.2em; text-transform: uppercase; color: var(--fg-dim);
}
.select-wrap { position: relative; }
.filter-select {
  appearance: none; width: 100%; background: var(--panel); border: 2px solid var(--line);
  color: var(--fg); font-family: 'Space Grotesk', sans-serif; font-size: 15px;
  font-weight: 500; padding: 13px 40px 13px 16px; cursor: pointer; outline: none;
  transition: border-color 0.18s;
}
.filter-select:hover { border-color: rgba(240, 237, 230, 0.22); }
.filter-select:focus { border-color: var(--accent); }
.filter-select option { background: #15151e; }
.select-caret {
  position: absolute; right: 14px; top: 50%; transform: translateY(-50%);
  color: var(--fg-dim); font-size: 12px; pointer-events: none;
}

.board { background: var(--panel); border: 3px solid var(--line); position: relative; }
.board::after {
  content: ''; position: absolute; inset: -3px;
  border: 3px solid var(--accent); opacity: 0.18; pointer-events: none;
}

.board-head, .match-row {
  display: grid;
  grid-template-columns: 48px 1.4fr 0.8fr 0.9fr 0.8fr 1fr 1fr;
  align-items: center; gap: 8px; padding: 0 20px;
}

.board-head {
  height: 48px; border-bottom: 2px solid var(--line);
  font-family: 'Space Mono', monospace; font-size: 11px;
  letter-spacing: 0.16em; text-transform: uppercase; color: var(--fg-dim);
}

.board-body { list-style: none; }
.match-row {
  min-height: 58px; font-size: 15px; border-bottom: 1px solid var(--line);
  transition: background 0.14s; position: relative;
}
.match-row:last-child { border-bottom: none; }
.match-row::before {
  content: ''; position: absolute; left: 0; top: 0; bottom: 0;
  width: 3px;
}
.match-row.result--win::before { background: var(--win); }
.match-row.result--loss::before { background: var(--loss); }
.match-row.result--draw::before { background: var(--draw); }
.match-row.row--odd { background: var(--panel-2); }
.match-row:hover { background: rgba(54, 166, 255, 0.07); }

.col { display: flex; align-items: center; }
.col-center { justify-content: center; }
.col-right { justify-content: flex-end; }
.col-num { font-family: 'Space Mono', monospace; color: var(--fg-dim); font-size: 13px; }

.map-badge {
  font-family: 'Space Mono', monospace; font-size: 12px; letter-spacing: 0.08em;
  padding: 3px 8px; background: rgba(240, 237, 230, 0.06); border: 1px solid var(--line);
}

.col-mode { color: var(--fg-dim); font-size: 13px; text-transform: uppercase;
  font-family: 'Space Mono', monospace; letter-spacing: 0.08em; }

.col-rounds { gap: 6px; font-family: 'Space Mono', monospace; font-size: 16px; font-weight: 700; }
.rounds-atk { color: var(--loss); }
.rounds-sep { color: var(--fg-dim); }
.rounds-def { color: var(--accent); }

.col-duration { font-family: 'Space Mono', monospace; font-size: 13px; color: var(--fg-dim); }
.col-date { font-family: 'Space Mono', monospace; font-size: 12px; color: var(--fg-dim); }

.result-badge {
  font-family: 'Space Mono', monospace; font-size: 11px; font-weight: 700;
  letter-spacing: 0.12em; text-transform: uppercase; padding: 4px 10px;
}
.result-badge--win { color: var(--win); border: 1px solid var(--win); background: rgba(76, 175, 125, 0.1); }
.result-badge--loss { color: var(--loss); border: 1px solid var(--loss); background: rgba(242, 84, 45, 0.1); }
.result-badge--draw { color: var(--draw); border: 1px solid var(--draw); background: rgba(232, 193, 90, 0.1); }
.result-badge--local-atk { color: #f2542d; border: 1px solid #f2542d; background: rgba(242, 84, 45, 0.1); }
.result-badge--local-def { color: #36a6ff; border: 1px solid #36a6ff; background: rgba(54, 166, 255, 0.1); }

.board-state {
  display: flex; flex-direction: column; align-items: center;
  justify-content: center; gap: 16px; padding: 72px 24px;
}
.state-text {
  font-family: 'Space Mono', monospace; font-size: 13px;
  letter-spacing: 0.12em; text-transform: uppercase; color: var(--fg-dim);
}
.spinner {
  width: 34px; height: 34px; border: 3px solid var(--line);
  border-top-color: var(--accent); border-radius: 50%;
  animation: spin 0.8s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }

.load-more-wrap { display: flex; justify-content: center; margin-top: 28px; }
.ghost-btn {
  font-family: 'Space Grotesk', sans-serif; font-size: 14px; font-weight: 700;
  letter-spacing: 0.16em; text-transform: uppercase; padding: 15px 44px;
  background: transparent; border: 3px solid var(--accent); color: var(--accent);
  cursor: pointer; transition: background 0.16s, color 0.16s, transform 0.12s;
}
.ghost-btn:hover:not(:disabled) { background: var(--accent); color: #0a0a0f; transform: translateY(-2px); }
.ghost-btn:disabled { opacity: 0.5; cursor: progress; }

.end-hint {
  text-align: center; margin-top: 26px; font-family: 'Space Mono', monospace;
  font-size: 11px; letter-spacing: 0.2em; text-transform: uppercase;
  color: var(--fg-dim); opacity: 0.6;
}

@media (max-width: 720px) {
  .board-head, .match-row {
    grid-template-columns: 36px 1fr 0.7fr 1fr;
    padding: 0 12px;
  }
  .col-mode, .col-duration, .col-date { display: none; }
}
</style>
