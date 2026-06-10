<template>
  <div class="lobby-page">
    <div class="lobby-card">
      <div class="lobby-title">
        Warteraum
      </div>

      <div
        v-if="state === 'loading'"
        class="lobby-hint"
      >
        Verbinde …
      </div>

      <div
        v-else-if="state === 'error'"
        class="lobby-error"
      >
        <p>{{ lookupError || lobbyStore.error }}</p>
        <button
          class="lobby-btn-leave"
          @click="goHome"
        >
          ← Zurück zum Menü
        </button>
      </div>

      <div
        v-else-if="state === 'password'"
        class="lobby-password-prompt"
        data-testid="lobby-password-prompt"
      >
        <div class="lobby-label">
          Raum
        </div>
        <div class="lobby-room-name">
          {{ lookupRoomName }}
        </div>
        <div
          class="lobby-label lobby-label-spaced"
        >
          Raumpasswort
        </div>
        <input
          v-model="passwordInput"
          class="lobby-password-input"
          data-testid="lobby-password-input"
          type="password"
          maxlength="72"
          placeholder="Raumpasswort eingeben …"
          autocomplete="current-password"
          @keyup.enter="submitPassword"
        >
        <div
          v-if="passwordError"
          class="lobby-error-inline"
        >
          {{ passwordError }}
        </div>
        <button
          class="lobby-btn-ready"
          data-testid="lobby-password-submit"
          @click="submitPassword"
        >
          Raum beitreten →
        </button>
        <button
          class="lobby-btn-leave"
          @click="goHome"
        >
          ← Zurück zum Menü
        </button>
      </div>

      <template v-else>
        <div class="lobby-code-section">
          <div class="lobby-label">
            Room Code
          </div>
          <div class="lobby-code">
            {{ lobbyStore.lobbyId }}
          </div>
          <div class="lobby-invite-url">
            {{ inviteUrl }}
          </div>
        </div>

        <div class="lobby-players-section">
          <div
            class="lobby-label"
            style="margin-bottom: 10px;"
          >
            Spieler ({{ lobbyStore.players.length }}/2)
          </div>
          <div
            v-for="p in lobbyStore.players"
            :key="p.id"
            class="lobby-player-row"
          >
            <span
              class="lobby-dot"
              :class="{ ready: p.status === 'ready' }"
            />
            <span class="lobby-player-name">{{ p.name }}</span>
            <span class="lobby-player-status">{{ p.status === 'ready' ? '✓ Bereit' : 'Verbunden' }}</span>
          </div>
          <div
            v-if="lobbyStore.players.length < 2"
            class="lobby-waiting"
          >
            Warte auf zweiten Spieler …
          </div>
        </div>

        <div
          v-if="lobbyStore.error"
          class="lobby-error-inline"
        >
          {{ lobbyStore.error }}
        </div>

        <button
          class="lobby-btn-ready"
          :disabled="lobbyStore.players.length < 2"
          @click="lobbyStore.setReady()"
        >
          Bereit →
        </button>
        <button
          class="lobby-btn-leave"
          @click="goHome"
        >
          ← Verlassen
        </button>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, onUnmounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useLobbyStore } from '@/stores/lobby'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const lobbyStore = useLobbyStore()

type State = 'loading' | 'active' | 'error' | 'password'
const state = ref<State>('loading')
const lookupError = ref('')
const lookupRoomName = ref('')
const pendingLobbyId = ref('')
const passwordInput = ref('')
const passwordError = ref('')
const isJoining = ref(false)

watch(() => lobbyStore.players, (players) => {
  if (isJoining.value && players.length > 0) {
    isJoining.value = false
    state.value = 'active'
  }
}, { deep: true })

watch(() => lobbyStore.error, (err) => {
  if (!err || !isJoining.value) return
  isJoining.value = false
  passwordError.value = err
  lobbyStore.clearError()
  lobbyStore.disconnect()
})

const inviteUrl = computed(() =>
  `${window.location.origin}/lobby/${lobbyStore.lobbyId}`,
)

onMounted(async () => {
  const id = route.params.id as string | undefined
  const playerName = auth.user?.username ?? 'Gast'

  if (id) {
    try {
      const res = await fetch(`/api/lobby/${id}`, { credentials: 'include' })
      if (res.status === 404) {
        lookupError.value = 'Lobby nicht gefunden.'
        state.value = 'error'
        return
      }
      if (!res.ok) throw new Error('Serverfehler beim Nachschlagen der Lobby.')
      const meta = (await res.json()) as { id: string; name: string; isPrivate: boolean }
      if (meta.isPrivate) {
        lookupRoomName.value = meta.name
        pendingLobbyId.value = meta.id
        state.value = 'password'
        return
      }
      lobbyStore.connect(id, playerName)
      state.value = 'active'
    } catch (err) {
      lookupError.value = err instanceof Error ? err.message : 'Fehler beim Nachschlagen der Lobby.'
      state.value = 'error'
    }
  } else {
    try {
      const res = await fetch('/api/lobby', { method: 'POST', credentials: 'include' })
      if (!res.ok) throw new Error('Lobby konnte nicht erstellt werden.')
      const { lobbyId } = (await res.json()) as { lobbyId: string }
      lobbyStore.connect(lobbyId, playerName)
      state.value = 'active'
    } catch {
      state.value = 'error'
    }
  }
})

function submitPassword() {
  passwordError.value = ''
  const playerName = auth.user?.username ?? 'Gast'
  // Wait for server confirmation: the players-watcher promotes to 'active'
  // on success; the error-watcher surfaces WRONG_PASSWORD here in the prompt.
  isJoining.value = true
  lobbyStore.connect(pendingLobbyId.value, playerName, passwordInput.value)
}

onUnmounted(() => {
  // Only disconnect if the match has not started — the game will use the socket
  if (!lobbyStore.matchStarted) lobbyStore.disconnect()
})

function goHome() {
  lobbyStore.disconnect()
  router.push('/')
}
</script>

<style scoped>
.lobby-page {
  position: fixed; inset: 0;
  background: var(--bg); color: var(--fg);
  display: flex; align-items: center; justify-content: center;
  font-family: 'Space Grotesk', sans-serif;
}

.lobby-card {
  background: var(--bg); border: 3px solid var(--fg);
  padding: 40px; min-width: 380px; max-width: 90vw;
  position: relative;
}
.lobby-card::after {
  content: ''; position: absolute; bottom: -8px; right: -8px;
  width: 100%; height: 100%; border: 3px solid var(--teal); z-index: -1;
}

.lobby-title {
  font-size: 28px; font-weight: 700;
  letter-spacing: 0.1em; text-transform: uppercase;
  color: var(--teal); margin-bottom: 28px;
}

.lobby-label {
  font-family: 'Space Mono', monospace;
  font-size: 10px; color: var(--fg-dim);
  letter-spacing: 0.18em; text-transform: uppercase;
  margin-bottom: 6px; display: block;
}

.lobby-code-section { margin-bottom: 28px; }
.lobby-code {
  font-family: 'Space Mono', monospace;
  font-size: 40px; font-weight: 700;
  letter-spacing: 0.35em; color: var(--teal);
  padding: 8px 0;
}
.lobby-invite-url {
  font-family: 'Space Mono', monospace;
  font-size: 11px; color: var(--fg-dim);
  word-break: break-all; padding: 6px 0;
  border-bottom: 1px solid rgba(240,237,230,0.1);
}

.lobby-players-section { margin-bottom: 20px; }
.lobby-player-row {
  display: flex; align-items: center; gap: 10px;
  padding: 7px 0; border-bottom: 1px solid rgba(240,237,230,0.07);
}
.lobby-dot {
  width: 8px; height: 8px; border-radius: 50%;
  background: var(--fg-dim); flex-shrink: 0; transition: background 0.2s;
}
.lobby-dot.ready { background: var(--teal); box-shadow: 0 0 6px var(--teal); }
.lobby-player-name {
  font-family: 'Space Grotesk', sans-serif;
  font-size: 14px; font-weight: 600; flex: 1;
}
.lobby-player-status {
  font-family: 'Space Mono', monospace;
  font-size: 10px; color: var(--fg-dim); letter-spacing: 0.1em;
}

.lobby-waiting {
  font-family: 'Space Mono', monospace;
  font-size: 10px; color: var(--fg-dim);
  letter-spacing: 0.12em; padding: 8px 0;
  animation: blink 2s ease-in-out infinite;
}
@keyframes blink {
  0%, 100% { opacity: 0.5; }
  50% { opacity: 1; }
}

.lobby-error, .lobby-error-inline {
  font-family: 'Space Mono', monospace;
  font-size: 11px; color: var(--red);
  letter-spacing: 0.08em; margin: 8px 0;
  padding: 6px 10px; border-left: 3px solid var(--red);
}

.lobby-hint {
  font-family: 'Space Mono', monospace;
  font-size: 12px; color: var(--fg-dim); letter-spacing: 0.1em;
}

.lobby-btn-ready {
  width: 100%; margin-top: 8px;
  font-family: 'Space Grotesk', sans-serif;
  font-size: 14px; font-weight: 700;
  letter-spacing: 0.14em; text-transform: uppercase;
  padding: 14px; border: 3px solid var(--teal);
  background: var(--teal); color: var(--bg); cursor: pointer;
  transition: background 0.12s, color 0.12s;
}
.lobby-btn-ready:hover:not(:disabled) { background: transparent; color: var(--teal); }
.lobby-btn-ready:disabled {
  opacity: 0.35; cursor: not-allowed;
  background: var(--fg-dim); border-color: var(--fg-dim); color: var(--bg);
}

.lobby-btn-leave {
  margin-top: 10px; width: 100%;
  font-family: 'Space Mono', monospace;
  font-size: 10px; color: var(--fg-dim);
  letter-spacing: 0.15em; text-transform: uppercase;
  background: none; border: none; cursor: pointer;
  padding: 8px; transition: color 0.15s;
}
.lobby-btn-leave:hover { color: var(--red); }

.lobby-password-prompt { display: flex; flex-direction: column; }
.lobby-label-spaced { margin-top: 18px; }
.lobby-room-name {
  font-family: 'Space Grotesk', sans-serif;
  font-size: 18px; font-weight: 700;
  padding: 8px 0;
}
.lobby-password-input {
  font-family: 'Space Mono', monospace;
  font-size: 15px; font-weight: 500;
  background: transparent; border: 3px solid var(--fg-dim);
  color: var(--fg); padding: 10px 14px; width: 100%; outline: none;
  margin-top: 4px; margin-bottom: 8px;
  transition: border-color 0.15s;
}
.lobby-password-input:focus { border-color: var(--teal); }
.lobby-password-input::placeholder { color: var(--fg-dim); opacity: 0.5; }
</style>
