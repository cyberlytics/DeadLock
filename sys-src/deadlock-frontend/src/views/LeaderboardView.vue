<template>
  <div class="leaderboard">
    <h2>Rangliste</h2>

    <div class="role-tabs">
      <button
        :class="{ active: role === 'attacker' }"
        @click="switchRole('attacker')"
      >
        Angreifer
      </button>
      <button
        :class="{ active: role === 'defender' }"
        @click="switchRole('defender')"
      >
        Verteidiger
      </button>
    </div>

    <div class="filters">
      <select
        v-model="filterMap"
        @change="load"
      >
        <option value="all">
          Alle Maps
        </option>
        <option value="cavern">
          Cavern
        </option>
        <option value="open-sky">
          Open Sky
        </option>
        <option value="maze">
          Maze
        </option>
      </select>
      <select
        v-model="filterMode"
        @change="load"
      >
        <option value="all">
          Alle Modi
        </option>
        <option value="local">
          Lokal
        </option>
        <option value="online">
          Online
        </option>
        <option value="single">
          Singleplayer
        </option>
      </select>
    </div>

    <table>
      <thead>
        <tr>
          <th>#</th>
          <th>Spieler</th>
          <th>ELO</th>
          <th>Siege</th>
          <th>Winrate</th>
          <th>Spiele</th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="(entry, i) in entries"
          :key="entry.userId"
        >
          <td>{{ (page - 1) * PAGE_SIZE + i + 1 }}</td>
          <td>{{ entry.username }}</td>
          <td>{{ entry.elo }}</td>
          <td>{{ entry.wins }}</td>
          <td>{{ (entry.winRate * 100).toFixed(1) }}%</td>
          <td>{{ entry.totalMatches }}</td>
        </tr>
      </tbody>
    </table>

    <button @click="loadMore">
      Mehr laden
    </button>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'

interface LeaderboardEntry {
  userId: string
  username: string
  elo: number
  wins: number
  winRate: number
  totalMatches: number
}

const PAGE_SIZE = 20

const entries = ref<LeaderboardEntry[]>([])
const filterMap = ref('all')
const filterMode = ref('all')
const role = ref<'attacker' | 'defender'>('attacker')
let page = 1

function buildUrl(p: number): string {
  return `/api/leaderboard?role=${role.value}&map=${filterMap.value}&mode=${filterMode.value}&page=${p}`
}

async function load() {
  page = 1
  const res = await fetch(buildUrl(1))
  entries.value = await res.json()
}

async function loadMore() {
  page++
  const res = await fetch(buildUrl(page))
  entries.value.push(...(await res.json() as LeaderboardEntry[]))
}

function switchRole(r: 'attacker' | 'defender') {
  role.value = r
  load()
}

onMounted(load)
</script>
