<template>
  <div class="lb-root">
    <div class="bg-grid" />
    <div class="scanlines" />
    <div class="blob blob-a" />
    <div class="blob blob-b" />

    <div class="lb-shell">
      <header class="lb-header">
        <button
          class="back-btn"
          @click="router.back()"
        >
          ← Zurück
        </button>
        <div class="lb-eyebrow">
          WAE · DeadLock · Ranglistensystem
        </div>
        <h1 class="lb-title">
          Rangliste
        </h1>
        <p class="lb-sub">
          Saison 03 · sortiert nach <span class="lb-sub-accent">ELO</span>
        </p>
      </header>

      <div
        class="role-tabs"
        role="tablist"
      >
        <button
          class="role-tab role-tab--attacker"
          :class="{ 'is-active': role === 'attacker' }"
          @click="setRole('attacker')"
        >
          <span class="role-dot" />
          <span class="role-tab-label">Angreifer</span>
          <span class="role-tab-tag">ATK</span>
        </button>
        <button
          class="role-tab role-tab--defender"
          :class="{ 'is-active': role === 'defender' }"
          @click="setRole('defender')"
        >
          <span class="role-dot" />
          <span class="role-tab-label">Verteidiger</span>
          <span class="role-tab-tag">DEF</span>
        </button>
      </div>

      <div class="filters">
        <label class="filter">
          <span class="filter-label">Map</span>
          <div class="select-wrap">
            <select
              v-model="filterMap"
              class="filter-select"
              @change="reload"
            >
              <option value="all">Alle Maps</option>
              <option value="cavern">Cavern</option>
              <option value="open-sky">Open Sky</option>
              <option value="maze">Maze</option>
              <option value="flatland">Flatland</option>
            </select>
            <span class="select-caret">⌄</span>
          </div>
        </label>
        <label class="filter">
          <span class="filter-label">Modus</span>
          <div class="select-wrap">
            <select
              v-model="filterMode"
              class="filter-select"
              @change="reload"
            >
              <option value="all">Alle Modi</option>
              <option value="local">Lokal</option>
              <option value="online">Online</option>
              <option value="single">Singleplayer</option>
            </select>
            <span class="select-caret">⌄</span>
          </div>
        </label>
      </div>

      <div class="board">
        <div class="board-head">
          <span class="col col-rank">#</span>
          <span class="col col-player">Spieler</span>
          <span class="col col-elo">ELO</span>
          <span class="col col-num">Siege</span>
          <span class="col col-num">Winrate</span>
          <span class="col col-num">Spiele</span>
        </div>

        <div
          v-if="loading"
          class="board-state"
        >
          <span class="spinner" />
          <span class="state-text">Lade Rangliste…</span>
        </div>

        <div
          v-else-if="entries.length === 0"
          class="board-state"
        >
          <span class="state-text">Noch keine Einträge</span>
        </div>

        <ul
          v-else
          class="board-body"
        >
          <li
            v-for="(entry, i) in entries"
            :key="entry.userId"
            class="row"
            :class="[i % 2 ? 'row--odd' : '', i < 3 ? 'row--podium' : '']"
          >
            <span class="col col-rank">
              <span
                class="rank-badge"
                :class="medal(i)"
              >{{ i + 1 }}</span>
            </span>
            <span class="col col-player">
              <span
                class="avatar"
                :class="medal(i)"
              >{{ initials(entry.username) }}</span>
              <span class="player-name">{{ entry.username }}</span>
            </span>
            <span class="col col-elo">
              <span class="elo-value">{{ entry.elo.toLocaleString('de-DE') }}</span>
            </span>
            <span class="col col-num">{{ entry.wins.toLocaleString('de-DE') }}</span>
            <span class="col col-num">
              <span class="winrate">
                <span class="winrate-bar">
                  <span
                    class="winrate-fill"
                    :style="{ width: pct(entry.winRate) }"
                  />
                </span>
                <span class="winrate-num">{{ pct(entry.winRate) }}</span>
              </span>
            </span>
            <span class="col col-num col-muted">{{ entry.totalMatches.toLocaleString('de-DE') }}</span>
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
        v-else-if="entries.length > 0"
        class="end-hint"
      >
        — Ende der Rangliste —
      </p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'

interface LeaderboardEntry {
  userId: string
  username: string
  elo: number
  wins: number
  winRate: number
  totalMatches: number
}

const PAGE_SIZE = 20

const router = useRouter()

const role = ref<'attacker' | 'defender'>('attacker')
const filterMap = ref('all')
const filterMode = ref('all')
const entries = ref<LeaderboardEntry[]>([])
const loading = ref(false)
const page = ref(1)
const hasMore = ref(false)

const accent = computed(() => role.value === 'attacker' ? '#f2542d' : '#36a6ff')
const accentSoft = computed(() =>
  role.value === 'attacker' ? 'rgba(242,84,45,0.14)' : 'rgba(54,166,255,0.14)',
)

function buildUrl(p: number): string {
  return `/api/leaderboard?role=${role.value}&map=${filterMap.value}&mode=${filterMode.value}&page=${p}`
}

function medal(i: number): string {
  if (i === 0) return 'is-gold'
  if (i === 1) return 'is-silver'
  if (i === 2) return 'is-bronze'
  return ''
}

function initials(name: string): string {
  const parts = name.replace(/[^a-zA-Z0-9 ]/g, ' ').trim().split(/\s+/)
  return parts.slice(0, 2).map(w => w[0] ?? '').join('').toUpperCase() || (name[0]?.toUpperCase() ?? '?')
}

function pct(wr: number): string {
  const v = wr <= 1 ? wr * 100 : wr
  return Math.round(v) + '%'
}

async function reload() {
  loading.value = true
  page.value = 1
  try {
    const res = await fetch(buildUrl(1))
    const data: LeaderboardEntry[] = await res.json()
    entries.value = data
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
    const data: LeaderboardEntry[] = await res.json()
    entries.value.push(...data)
    hasMore.value = data.length === PAGE_SIZE
  } finally {
    loading.value = false
  }
}

function setRole(r: 'attacker' | 'defender') {
  if (role.value === r) return
  role.value = r
  reload()
}

onMounted(reload)
</script>

<style scoped>
.lb-root {
  --bg: #0a0a0f;
  --panel: #121219;
  --panel-2: #15151e;
  --fg: #f0ede6;
  --fg-dim: #8b8a93;
  --line: rgba(240, 237, 230, 0.08);
  --gold: #e8c15a;
  --silver: #c7cbd1;
  --bronze: #cd8e4f;
  --accent: v-bind(accent);
  --accent-soft: v-bind(accentSoft);

  position: relative;
  min-height: 100vh;
  background: var(--bg);
  color: var(--fg);
  font-family: 'Space Grotesk', system-ui, sans-serif;
  overflow-x: hidden;
  padding: 56px 24px 80px;
}

.bg-grid {
  position: fixed;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  background-image:
    linear-gradient(rgba(240, 237, 230, 0.03) 1px, transparent 1px),
    linear-gradient(90deg, rgba(240, 237, 230, 0.03) 1px, transparent 1px);
  background-size: 60px 60px;
}

.scanlines {
  position: fixed;
  inset: 0;
  z-index: 1;
  pointer-events: none;
  background: repeating-linear-gradient(
    to bottom,
    transparent 0,
    transparent 3px,
    rgba(0, 0, 0, 0.12) 3px,
    rgba(0, 0, 0, 0.12) 4px
  );
}

.blob {
  position: fixed;
  z-index: 0;
  pointer-events: none;
  opacity: 0.08;
  filter: blur(4px);
}
.blob-a {
  width: 420px;
  height: 420px;
  top: -120px;
  left: -90px;
  background: var(--accent);
  clip-path: polygon(0 20%, 80% 0, 100% 80%, 20% 100%);
  transition: background 0.4s ease;
}
.blob-b {
  width: 340px;
  height: 340px;
  bottom: -110px;
  right: -70px;
  background: var(--accent);
  clip-path: polygon(20% 0, 100% 20%, 80% 100%, 0 80%);
  transition: background 0.4s ease;
}

.lb-shell {
  position: relative;
  z-index: 2;
  max-width: 1080px;
  margin: 0 auto;
}

.lb-header { margin-bottom: 32px; }

.back-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 20px;
  padding: 8px 16px;
  background: transparent;
  border: 2px solid var(--line);
  color: var(--fg-dim);
  font-family: 'Space Mono', monospace;
  font-size: 12px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  cursor: pointer;
  transition: color 0.16s, border-color 0.16s;
}

.back-btn:hover {
  color: var(--fg);
  border-color: rgba(240, 237, 230, 0.3);
}

.lb-eyebrow {
  font-family: 'Space Mono', monospace;
  font-size: 11px;
  letter-spacing: 0.25em;
  text-transform: uppercase;
  color: var(--fg-dim);
  margin-bottom: 10px;
}

.lb-title {
  font-size: clamp(44px, 6vw, 72px);
  font-weight: 700;
  letter-spacing: -0.02em;
  line-height: 0.95;
}

.lb-sub {
  font-family: 'Space Mono', monospace;
  font-size: 12px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--fg-dim);
  margin-top: 12px;
}

.lb-sub-accent {
  color: var(--accent);
  transition: color 0.3s ease;
}

.role-tabs {
  display: flex;
  gap: 14px;
  margin-bottom: 22px;
}

.role-tab {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px 22px;
  background: var(--panel);
  border: 3px solid var(--line);
  color: var(--fg-dim);
  font-family: 'Space Grotesk', sans-serif;
  font-size: 17px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  cursor: pointer;
  position: relative;
  transition: color 0.18s, border-color 0.18s, background 0.18s, transform 0.12s;
}

.role-tab--attacker { --tab-accent: #f2542d; }
.role-tab--defender { --tab-accent: #36a6ff; }

.role-tab:hover {
  color: var(--fg);
  border-color: rgba(240, 237, 230, 0.2);
  transform: translateY(-2px);
}

.role-tab.is-active {
  color: var(--tab-accent);
  border-color: var(--tab-accent);
  background: color-mix(in srgb, var(--tab-accent) 10%, var(--panel));
}

.role-tab.is-active::after {
  content: '';
  position: absolute;
  left: -3px;
  right: -3px;
  bottom: -3px;
  height: 3px;
  background: var(--tab-accent);
  box-shadow: 0 0 16px var(--tab-accent);
}

.role-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--tab-accent);
  flex-shrink: 0;
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--tab-accent) 22%, transparent);
}

.role-tab-label { flex: 1; text-align: left; }

.role-tab-tag {
  font-family: 'Space Mono', monospace;
  font-size: 11px;
  letter-spacing: 0.2em;
  opacity: 0.7;
}

.filters {
  display: flex;
  gap: 14px;
  margin-bottom: 22px;
}

.filter {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.filter-label {
  font-family: 'Space Mono', monospace;
  font-size: 10px;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: var(--fg-dim);
}

.select-wrap { position: relative; }

.filter-select {
  appearance: none;
  width: 100%;
  background: var(--panel);
  border: 2px solid var(--line);
  color: var(--fg);
  font-family: 'Space Grotesk', sans-serif;
  font-size: 15px;
  font-weight: 500;
  letter-spacing: 0.02em;
  padding: 13px 40px 13px 16px;
  cursor: pointer;
  outline: none;
  transition: border-color 0.18s;
}

.filter-select:hover { border-color: rgba(240, 237, 230, 0.22); }
.filter-select:focus { border-color: var(--accent); }
.filter-select option { background: #15151e; color: var(--fg); }

.select-caret {
  position: absolute;
  right: 14px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--fg-dim);
  font-size: 12px;
  pointer-events: none;
}

.board {
  background: var(--panel);
  border: 3px solid var(--line);
  position: relative;
}

.board::after {
  content: '';
  position: absolute;
  inset: -3px;
  border: 3px solid var(--accent);
  opacity: 0.18;
  pointer-events: none;
  transition: border-color 0.3s ease;
}

.board-head,
.row {
  display: grid;
  grid-template-columns: 64px minmax(180px, 2.4fr) 1.1fr 0.9fr 1.4fr 0.9fr;
  align-items: center;
  gap: 8px;
  padding: 0 22px;
}

.board-head {
  height: 50px;
  border-bottom: 2px solid var(--line);
  font-family: 'Space Mono', monospace;
  font-size: 11px;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--fg-dim);
}

.col-num,
.col-elo {
  text-align: right;
  justify-content: flex-end;
}

.board-body { list-style: none; }

.row {
  min-height: 60px;
  font-size: 16px;
  border-bottom: 1px solid var(--line);
  transition: background 0.14s;
}

.row:last-child { border-bottom: none; }
.row--odd { background: var(--panel-2); }
.row:hover { background: var(--accent-soft); }
.row--podium { min-height: 68px; }

.col {
  display: flex;
  align-items: center;
}

.col-muted { color: var(--fg-dim); }
.col-rank { justify-content: flex-start; }

.rank-badge {
  font-family: 'Space Mono', monospace;
  font-size: 15px;
  font-weight: 700;
  color: var(--fg-dim);
  min-width: 28px;
}

.rank-badge.is-gold,
.rank-badge.is-silver,
.rank-badge.is-bronze {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  color: #0a0a0f;
  border-radius: 2px;
}

.rank-badge.is-gold {
  background: var(--gold);
  box-shadow: 0 0 14px rgba(232, 193, 90, 0.4);
}

.rank-badge.is-silver { background: var(--silver); }
.rank-badge.is-bronze { background: var(--bronze); }

.col-player {
  gap: 14px;
  min-width: 0;
}

.avatar {
  flex-shrink: 0;
  width: 38px;
  height: 38px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #1d1d27;
  border: 2px solid var(--line);
  font-family: 'Space Mono', monospace;
  font-size: 13px;
  font-weight: 700;
  color: var(--fg);
}

.avatar.is-gold { border-color: var(--gold); color: var(--gold); }
.avatar.is-silver { border-color: var(--silver); color: var(--silver); }
.avatar.is-bronze { border-color: var(--bronze); color: var(--bronze); }

.player-name {
  font-weight: 600;
  letter-spacing: 0.01em;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.elo-value {
  font-family: 'Space Mono', monospace;
  font-size: 21px;
  font-weight: 700;
  color: var(--accent);
  letter-spacing: 0.01em;
  transition: color 0.3s ease;
}

.winrate {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  justify-content: flex-end;
}

.winrate-bar {
  width: 64px;
  height: 6px;
  background: rgba(240, 237, 230, 0.1);
  position: relative;
  overflow: hidden;
}

.winrate-fill {
  position: absolute;
  inset: 0 auto 0 0;
  background: var(--accent);
  opacity: 0.8;
  transition: width 0.3s ease, background 0.3s ease;
}

.winrate-num {
  font-family: 'Space Mono', monospace;
  font-size: 14px;
  font-weight: 700;
  min-width: 42px;
  text-align: right;
}

.board-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
  padding: 72px 24px;
}

.state-text {
  font-family: 'Space Mono', monospace;
  font-size: 13px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--fg-dim);
}

.spinner {
  width: 34px;
  height: 34px;
  border: 3px solid var(--line);
  border-top-color: var(--accent);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.load-more-wrap {
  display: flex;
  justify-content: center;
  margin-top: 28px;
}

.ghost-btn {
  font-family: 'Space Grotesk', sans-serif;
  font-size: 14px;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  padding: 15px 44px;
  background: transparent;
  border: 3px solid var(--accent);
  color: var(--accent);
  cursor: pointer;
  transition: background 0.16s, color 0.16s, transform 0.12s, box-shadow 0.16s;
}

.ghost-btn:hover:not(:disabled) {
  background: var(--accent);
  color: #0a0a0f;
  transform: translateY(-2px);
  box-shadow: 0 0 22px color-mix(in srgb, var(--accent) 45%, transparent);
}

.ghost-btn:active:not(:disabled) { transform: translateY(0); }
.ghost-btn:disabled { opacity: 0.5; cursor: progress; }

.end-hint {
  text-align: center;
  margin-top: 26px;
  font-family: 'Space Mono', monospace;
  font-size: 11px;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: var(--fg-dim);
  opacity: 0.6;
}

@media (max-width: 720px) {
  .board-head,
  .row {
    grid-template-columns: 44px 1.6fr 0.9fr 0.9fr;
    padding: 0 14px;
  }

  .winrate-bar { display: none; }
  .role-tab-tag { display: none; }
}
</style>
