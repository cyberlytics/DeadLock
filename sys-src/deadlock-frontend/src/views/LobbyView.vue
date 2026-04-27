<template>
  <div class="lobby">
    <h2>Lobby</h2>
    <p v-if="lobbyStore.lobbyId">
      Einladungslink: <strong>{{ inviteUrl }}</strong>
    </p>
    <ul>
      <li v-for="p in lobbyStore.players" :key="p.id">
        {{ p.name }} — {{ p.status }}
      </li>
    </ul>
    <button @click="lobbyStore.setReady()">Bereit</button>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { useLobbyStore } from '@/stores/lobby'

const route = useRoute()
const lobbyStore = useLobbyStore()

const inviteUrl = computed(() =>
  `${window.location.origin}/lobby/${lobbyStore.lobbyId}`,
)

onMounted(async () => {
  const id = route.params.id as string | undefined
  if (id) {
    lobbyStore.connect(id, 'Gast')
  } else {
    const res = await fetch('/api/lobby', { method: 'POST', credentials: 'include' })
    const { lobbyId } = await res.json()
    lobbyStore.connect(lobbyId, 'Gast')
  }
})
</script>
