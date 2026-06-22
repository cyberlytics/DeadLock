<template>
  <div class="page">
    <!-- Background layers -->
    <div class="bg-grid" />
    <div
      v-show="tweaks.blobFx"
      class="blob blob-a"
    />
    <div
      v-show="tweaks.blobFx"
      class="blob blob-b"
    />
    <div
      v-show="tweaks.scanlines"
      class="scanlines"
    />
    <div
      class="flash-overlay"
      :class="{ flash: isFlashing }"
      @animationend="isFlashing = false"
    />

    <!-- Top bar -->
    <div class="topbar">
      <span class="topbar-tag">WAE · DeadLock · v0.3</span>
      <div class="topbar-right">
        <template v-if="!auth.isLoggedIn()">
          <RouterLink
            to="/login"
            class="nav-link"
          >
            Sign In
          </RouterLink>
          <RouterLink
            to="/register"
            class="nav-link"
          >
            Register
          </RouterLink>
        </template>
        <template v-else>
          <RouterLink
            to="/account"
            class="nav-link topbar-username"
          >
            {{ auth.user?.username }}
          </RouterLink>
          <button
            class="nav-link"
            @click="auth.logout()"
          >
            Sign Out
          </button>
        </template>
        <button
          class="nav-link"
          @click="soundManager.play('buttonClick'); showSettingsModal = true"
        >
          Settings
        </button>
      </div>
    </div>

    <!-- Main screen -->
    <div class="screen">
      <div class="player-icons animate-in">
        <div class="player-chip player-chip-a">
          <div class="chip-dot chip-dot-a" />
          Player A
        </div>
        <span class="chip-vs">VS</span>
        <div class="player-chip player-chip-b">
          <div class="chip-dot chip-dot-b" />
          Player B
        </div>
      </div>

      <div class="title-wrap animate-in-delay-1">
        <div
          class="title-shadow"
          :class="{ 'title-glitch': tweaks.glitch }"
          aria-hidden="true"
        >
          DEAD<span style="color: var(--teal)">LOCK</span>
        </div>
        <div class="title-main">
          <span class="title-dead">DEAD</span><span class="title-lock">LOCK</span>
        </div>
      </div>

      <p class="tagline animate-in-delay-2">
        Two players. Two devices. <span>Your move becomes my weapon.</span>
      </p>

      <div class="btn-group animate-in-delay-3">
        <button
          class="btn btn-local"
          @click="soundManager.play('buttonClick'); showLocalModal = true"
        >
          Local
        </button>
        <div class="btn-divider" />
        <button
          class="btn btn-multi"
          @click="soundManager.play('buttonClick'); openMultiModal()"
        >
          Multiplayer
        </button>
        <div class="btn-divider" />
        <button
          class="btn btn-extras"
          @click="soundManager.play('buttonClick'); showExtrasModal = true"
        >
          Extras
        </button>
      </div>
    </div>

    <!-- Bottom nav -->
    <div class="bottom-nav animate-in-delay-4">
      <RouterLink
        to="/leaderboard"
        class="nav-link"
      >
        Leaderboard
      </RouterLink>
      <RouterLink
        to="/maps"
        class="nav-link"
      >
        Maps
      </RouterLink>
      <RouterLink
        to="/history"
        class="nav-link"
      >
        Matchhistorie
      </RouterLink>
    </div>
    <div class="version-badge">
      v0.3 · April 2026
    </div>

    <!-- Extras Modal -->
    <div
      class="modal-overlay"
      :class="{ open: showExtrasModal }"
      @click.self="showExtrasModal = false"
    >
      <div class="modal modal-extras">
        <button
          class="modal-close"
          @click="showExtrasModal = false"
        >
          ✕
        </button>
        <div
          class="modal-title"
          style="color: var(--red)"
        >
          Extras
        </div>
        <div class="modal-sub">
          Editor · Content
        </div>
        <div class="modal-btn-row">
          <button
            class="modal-action modal-action-red"
            @click="openMapEditor"
          >
            Map Editor
            <span class="modal-action-label">Eigene Maps erstellen und speichern</span>
          </button>
          <button
            class="modal-action modal-action-red"
            @click="openMapGallery"
          >
            Karten-Galerie
            <span class="modal-action-label">Gespeicherte Spieler-Maps durchsuchen</span>
          </button>
        </div>
      </div>
    </div>

    <!-- Multiplayer Modal (blurred backdrop) -->
    <div
      class="modal-overlay modal-overlay-blur"
      :class="{ open: showMultiModal }"
      @click.self="closeMultiModal"
    >
      <div class="modal modal-multi">
        <button
          class="modal-close"
          @click="closeMultiModal"
        >
          ✕
        </button>
        <div
          class="modal-title"
          style="color: var(--teal)"
        >
          Multiplayer
        </div>

        <!-- Step: main (default: not in a lobby yet) -->
        <template v-if="multiStep === 'main'">
          <div class="modal-sub">
            Online 1v1
          </div>
          <div class="modal-btn-row">
            <button
              class="modal-action modal-action-ranked"
              @click="openRanked"
            >
              Ranglistenspiel
              <span class="modal-action-label">Gegen echte Gegner · Zählt fürs Ranking</span>
            </button>
            <button
              class="modal-action modal-action-teal"
              @click="multiStep = 'create'"
            >
              Raum erstellen
              <span class="modal-action-label">Name festlegen · Passwort optional</span>
            </button>
            <button
              class="modal-action modal-action-teal"
              @click="openRoomSearch"
            >
              Räume suchen
              <span class="modal-action-label">Offene Räume durchsuchen · Beitreten</span>
            </button>
          </div>
          <div class="or-divider">
            <span>oder</span>
          </div>
          <div class="code-input-wrap">
            <label class="code-label">Raum-Code eingeben</label>
            <input
              :value="roomCode"
              class="code-input"
              type="text"
              maxlength="6"
              placeholder="_ _ _ _ _ _"
              @input="roomCode = ($event.target as HTMLInputElement).value.toUpperCase().replace(/[^A-Z0-9]/g, '')"
            >
            <button
              class="code-submit"
              @click="joinRoomByCode"
            >
              Raum beitreten →
            </button>
          </div>
          <div
            v-if="joinError"
            class="lobby-error-msg"
          >
            {{ joinError }}
          </div>
        </template>

        <!-- Step: create room form -->
        <template v-else-if="multiStep === 'create'">
          <div class="modal-sub">
            Neuen Raum erstellen
          </div>
          <div class="create-form">
            <div class="field-wrap">
              <label class="code-label">Raumname</label>
              <input
                v-model="newRoomName"
                class="text-input"
                type="text"
                maxlength="40"
                placeholder="Raum#1"
              >
            </div>
            <div class="field-wrap">
              <label class="code-label">Passwort <span class="optional-hint">(leer = öffentlich)</span></label>
              <input
                v-model="newRoomPassword"
                class="text-input"
                type="password"
                maxlength="72"
                placeholder="Passwort …"
                autocomplete="new-password"
              >
            </div>
            <div
              v-if="joinError"
              class="lobby-error-msg"
            >
              {{ joinError }}
            </div>
            <button
              class="code-submit"
              @click="createRoom"
            >
              Raum erstellen →
            </button>
            <button
              class="lobby-leave-btn"
              @click="multiStep = 'main'"
            >
              ← Zurück
            </button>
          </div>
        </template>

        <!-- Step: room search list -->
        <template v-else-if="multiStep === 'search'">
          <!-- Password panel (replaces list when a private room is selected) -->
          <template v-if="joinTargetRoom">
            <div class="modal-sub">
              Passwort erforderlich
            </div>
            <div class="password-panel">
              <div class="password-panel-room">
                <span class="room-name">{{ joinTargetRoom.name }}</span>
                <span class="room-badges">
                  <span class="room-badge badge-private">🔒 Privat</span>
                  <span class="room-badge badge-players">{{ joinTargetRoom.playerCount }}/2</span>
                </span>
              </div>
              <div class="field-wrap">
                <label class="code-label">Raumpasswort</label>
                <input
                  v-model="passwordInput"
                  class="text-input"
                  type="password"
                  maxlength="72"
                  placeholder="Raumpasswort eingeben …"
                  autocomplete="current-password"
                  @keyup.enter="joinRoomFromList(joinTargetRoom)"
                >
              </div>
              <div
                v-if="joinError"
                class="lobby-error-msg"
              >
                {{ joinError }}
              </div>
              <button
                class="code-submit"
                :disabled="isJoining"
                @click="joinRoomFromList(joinTargetRoom)"
              >
                {{ isJoining ? 'Trete bei …' : 'Raum beitreten →' }}
              </button>
              <button
                class="lobby-leave-btn"
                @click="joinTargetRoom = null; joinError = ''; passwordInput = ''"
              >
                ← Zurück zur Liste
              </button>
            </div>
          </template>

          <!-- Room list -->
          <template v-else>
            <div class="modal-sub">
              Offene Räume
            </div>
            <div class="search-toolbar">
              <button
                class="refresh-btn"
                :disabled="roomListLoading"
                @click="loadRoomList"
              >
                ↻ Aktualisieren
              </button>
            </div>
            <div
              v-if="roomListLoading"
              class="room-list-hint"
            >
              Lade Räume …
            </div>
            <div
              v-else-if="roomList.length === 0"
              class="room-list-hint"
            >
              Keine offenen Räume gefunden.
            </div>
            <div
              v-else
              class="room-list"
            >
              <div
                v-for="room in roomList"
                :key="room.id"
                class="room-row"
                :class="{ 'room-row-full': room.isFull }"
              >
                <div class="room-row-info">
                  <span class="room-name">{{ room.name }}</span>
                  <span class="room-badges">
                    <span
                      class="room-badge"
                      :class="room.isPrivate ? 'badge-private' : 'badge-public'"
                    >{{ room.isPrivate ? '🔒 Privat' : '🌐 Öffentlich' }}</span>
                    <span class="room-badge badge-players">{{ room.playerCount }}/2</span>
                    <span
                      v-if="room.isFull"
                      class="room-badge badge-full"
                    >Voll</span>
                  </span>
                </div>
                <button
                  class="room-join-btn"
                  :disabled="room.isFull"
                  @click="onRoomJoinClick(room)"
                >
                  {{ room.isFull ? 'Voll' : 'Beitreten' }}
                </button>
              </div>
            </div>
            <div
              v-if="joinError"
              class="lobby-error-msg"
            >
              {{ joinError }}
            </div>
            <button
              class="lobby-leave-btn lobby-leave-btn-spaced"
              @click="multiStep = 'main'; joinError = ''"
            >
              ← Zurück
            </button>
          </template>
        </template>

        <!-- Step: lobby active (waiting room) -->
        <template v-else-if="multiStep === 'lobby'">
          <div class="modal-sub">
            Warteraum
          </div>
          <div class="lobby-code-wrap">
            <div class="code-label">
              Raum-Code
            </div>
            <div class="lobby-code-display">
              {{ lobbyStore.lobbyId }}
            </div>
            <div class="lobby-invite-url">
              {{ inviteUrl }}
            </div>
          </div>
          <div
            v-if="lobbyStore.error"
            class="lobby-error-msg"
          >
            {{ lobbyStore.error }}
          </div>
          <div class="lobby-players-wrap">
            <div
              class="code-label"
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
                class="lobby-player-dot"
                :class="{ ready: p.status === 'ready' }"
              />
              <span class="lobby-player-name">{{ p.name }}</span>
              <span class="lobby-player-status">{{ p.status === 'ready' ? '✓ Bereit' : 'Verbunden' }}</span>
            </div>
            <div
              v-if="lobbyStore.players.length < 2"
              class="lobby-waiting-hint"
            >
              Warte auf zweiten Spieler …
            </div>
          </div>
          <button
            class="code-submit"
            :disabled="lobbyStore.players.length < 2"
            @click="lobbyStore.setReady()"
          >
            Bereit →
          </button>
          <button
            class="lobby-leave-btn"
            @click="leaveLobby"
          >
            ← Verlassen
          </button>
        </template>

        <!-- Step: ranked matchmaking queue -->
        <template v-else-if="multiStep === 'ranked'">
          <div class="modal-sub">
            Ranglistenspiel
          </div>
          <div class="ranked-search">
            <div class="ranked-spinner" />
            <div class="ranked-status">
              Suche Gegner …
            </div>
            <div class="ranked-timer">
              {{ rankedElapsedLabel }}
            </div>
            <div
              v-if="lobbyStore.queueError"
              class="lobby-error-msg"
            >
              {{ lobbyStore.queueError }}
            </div>
          </div>
          <button
            class="lobby-leave-btn"
            @click="cancelRanked"
          >
            ← Abbrechen
          </button>
        </template>
      </div>
    </div>

    <!-- Local Modal -->
    <div
      class="modal-overlay"
      :class="{ open: showLocalModal }"
      @click.self="showLocalModal = false"
    >
      <div class="modal modal-local">
        <button
          class="modal-close"
          @click="showLocalModal = false"
        >
          ✕
        </button>
        <div
          class="modal-title"
          style="color: var(--violet)"
        >
          Local
        </div>
        <div class="modal-sub">
          Hot-Seat · Same Device
        </div>
        <div class="modal-btn-row">
          <button
            class="modal-action modal-action-violet"
            @click="quickMatch"
          >
            Quick Match
            <span class="modal-action-label">Jump straight in · Random stage</span>
          </button>
          <button
            class="modal-action modal-action-violet"
            @click="stageSelect"
          >
            Stage Select
            <span class="modal-action-label">Choose your battlefield</span>
          </button>
          <button
            class="modal-action modal-action-violet"
            @click="training"
          >
            Training Grounds
            <span class="modal-action-label">Zone 1 · Learn the Echo System</span>
          </button>
        </div>
      </div>
    </div>

    <!-- Settings Modal (Tweaks live here; opened via the top-bar button or ESC) -->
    <div
      class="modal-overlay"
      :class="{ open: showSettingsModal }"
      @click.self="showSettingsModal = false"
    >
      <div class="modal modal-settings">
        <button
          class="modal-close"
          @click="showSettingsModal = false"
        >
          ✕
        </button>
        <div
          class="modal-title"
          style="color: var(--violet)"
        >
          Settings
        </div>
        <div class="modal-sub">
          // Tweaks
        </div>
        <div class="settings-tweaks">
          <div class="tweak-row">
            <span class="tweak-label">Scanlines</span>
            <div
              class="tweak-toggle"
              :class="{ on: tweaks.scanlines }"
              @click="tweaks.scanlines = !tweaks.scanlines"
            />
          </div>
          <div class="tweak-row">
            <span class="tweak-label">Glitch</span>
            <div
              class="tweak-toggle"
              :class="{ on: tweaks.glitch }"
              @click="tweaks.glitch = !tweaks.glitch"
            />
          </div>
          <div class="tweak-row">
            <span class="tweak-label">Color Mode</span>
            <select
              class="tweak-select"
              :value="tweaks.colorMode"
              @change="onColorModeChange"
            >
              <option value="default">
                Default
              </option>
              <option value="high-contrast">
                High Contrast
              </option>
              <option value="void">
                Void
              </option>
            </select>
          </div>
          <div class="tweak-row">
            <span class="tweak-label">Blob FX</span>
            <div
              class="tweak-toggle"
              :class="{ on: tweaks.blobFx }"
              @click="tweaks.blobFx = !tweaks.blobFx"
            />
          </div>
          <div class="tweaks-divider" />
          <div class="tweak-row">
            <span class="tweak-label">Musik</span>
            <div
              class="tweak-toggle"
              :class="{ on: sound.musicOn }"
              @click="onMusicToggle"
            />
          </div>
          <div class="tweak-row tweak-row--col">
            <span class="tweak-label">SFX</span>
            <input
              class="tweak-slider"
              type="range"
              min="0"
              max="100"
              :value="sound.sfxVolume"
              @input="onSfxVolume"
            >
          </div>
          <div class="tweak-row tweak-row--col">
            <span class="tweak-label">Musik-Lautstärke</span>
            <input
              class="tweak-slider"
              type="range"
              min="0"
              max="100"
              :value="sound.musicVolume"
              @input="onMusicVolume"
            >
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted, onUnmounted, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useLobbyStore } from '@/stores/lobby'
import { soundManager } from '@/utils/sound-manager'
import { useSoundSettings } from '@/composables/useSoundSettings'

interface RoomEntry {
  id: string
  name: string
  playerCount: number
  isFull: boolean
  isPrivate: boolean
}

const CODE_RE = /^[A-Z0-9]{6}$/

const router = useRouter()
const auth = useAuthStore()
const lobbyStore = useLobbyStore()

type MultiStep = 'main' | 'create' | 'search' | 'lobby' | 'ranked'
const multiStep = ref<MultiStep>('main')
const joinError = ref('')

// Ranked queue elapsed-time display
const rankedElapsed = ref(0)
let rankedTimer: ReturnType<typeof setInterval> | null = null
const rankedElapsedLabel = computed(() => {
  const total = rankedElapsed.value
  const mm = String(Math.floor(total / 60)).padStart(2, '0')
  const ss = String(total % 60).padStart(2, '0')
  return `${mm}:${ss}`
})

function startRankedTimer() {
  rankedElapsed.value = 0
  stopRankedTimer()
  rankedTimer = setInterval(() => { rankedElapsed.value += 1 }, 1000)
}

function stopRankedTimer() {
  if (rankedTimer) { clearInterval(rankedTimer); rankedTimer = null }
}

function openRanked() {
  if (!auth.isLoggedIn()) {
    router.push('/login')
    return
  }
  multiStep.value = 'ranked'
  lobbyStore.connectRanked(auth.user?.username ?? 'Spieler')
  startRankedTimer()
}

function cancelRanked() {
  lobbyStore.leaveRankedQueue()
  stopRankedTimer()
  multiStep.value = 'main'
}

const inviteUrl = computed(() =>
  lobbyStore.lobbyId ? `${window.location.origin}/lobby/${lobbyStore.lobbyId}` : '',
)

const showLocalModal = ref(false)
const showMultiModal = ref(false)
const showExtrasModal = ref(false)
const showSettingsModal = ref(false)
const isFlashing = ref(false)

// Create room form
const roomCode = ref('')
const newRoomName = ref('')
const newRoomPassword = ref('')

// Room search
const roomList = ref<RoomEntry[]>([])
const roomListLoading = ref(false)
const joinTargetRoom = ref<RoomEntry | null>(null)
const passwordInput = ref('')
const isJoining = ref(false)

// Navigate to game when server signals match-start
watch(() => lobbyStore.matchStarted, (started) => {
  if (started) {
    stopRankedTimer()
    showMultiModal.value = false
    multiStep.value = 'main'
  }
})

// Transition to lobby once server confirms the join (players list populated)
watch(() => lobbyStore.players, (players) => {
  if (isJoining.value && players.length > 0) {
    isJoining.value = false
    joinTargetRoom.value = null
    passwordInput.value = ''
    multiStep.value = 'lobby'
  }
}, { deep: true })

// Stay at password panel on join failure; disconnect the dangling socket
watch(() => lobbyStore.error, (err) => {
  if (!err || !isJoining.value) return
  isJoining.value = false
  joinError.value = err
  lobbyStore.clearError()
  lobbyStore.disconnect()
})

// Play join sound when a second player enters the lobby
watch(() => lobbyStore.players.length, (n, prev) => {
  if (n > prev && n > 1) soundManager.play('lobbyJoin')
})

const tweaks = reactive({
  scanlines: true,
  glitch: true,
  colorMode: 'default',
  blobFx: true,
})

const { settings: sound, load: soundLoad, apply: soundApply, toggleMusic, onSfxVolume, onMusicVolume } = useSoundSettings()

onMounted(() => {
  try {
    const saved = JSON.parse(localStorage.getItem('dl-tweaks') || '{}')
    Object.assign(tweaks, saved)
    applyColorMode(tweaks.colorMode)
  } catch { /* ignore */ }
  soundLoad()
  soundApply()
  if (sound.musicOn) soundManager.playMusic('menu')
})

function onMusicToggle() {
  toggleMusic(() => soundManager.playMusic('menu'))
}

onUnmounted(() => {
  soundManager.stopMusic()
})

watch(tweaks, () => {
  try { localStorage.setItem('dl-tweaks', JSON.stringify({ ...tweaks })) } catch { /* ignore */ }
}, { deep: true })

function applyColorMode(mode: string) {
  const r = document.documentElement
  if (mode === 'high-contrast') {
    r.style.setProperty('--bg', '#0A0A09')
    r.style.setProperty('--fg', '#FFFFFF')
    r.style.setProperty('--violet', '#A09AF5')
    r.style.setProperty('--teal', '#22C990')
  } else if (mode === 'void') {
    r.style.setProperty('--bg', '#000000')
    r.style.setProperty('--fg', '#E24B4A')
    r.style.setProperty('--violet', '#E24B4A')
    r.style.setProperty('--teal', '#E24B4A')
  } else {
    r.style.setProperty('--bg', '#2C2C2A')
    r.style.setProperty('--fg', '#F0EDE6')
    r.style.setProperty('--violet', '#7F77DD')
    r.style.setProperty('--teal', '#1D9E75')
  }
}

function onColorModeChange(e: Event) {
  const val = (e.target as HTMLSelectElement).value
  tweaks.colorMode = val
  applyColorMode(val)
}

function triggerFlash(then: () => void) {
  isFlashing.value = false
  requestAnimationFrame(() => {
    isFlashing.value = true
    setTimeout(then, 300)
  })
}

function openMapEditor()   { triggerFlash(() => router.push('/editor')) }
function openMapGallery()  { triggerFlash(() => router.push('/maps')) }

function quickMatch()  { triggerFlash(() => router.push('/game?mode=local&map=cavern')) }
function stageSelect() { triggerFlash(() => router.push('/game?mode=local')) }
function training()    { triggerFlash(() => router.push('/game?mode=single&map=cavern')) }

function openMultiModal() {
  showMultiModal.value = true
  multiStep.value = 'main'
  joinError.value = ''
  newRoomName.value = ''
  newRoomPassword.value = ''
}

async function createRoom() {
  joinError.value = ''
  try {
    const body: { name?: string; password?: string } = {}
    if (newRoomName.value.trim()) body.name = newRoomName.value.trim()
    if (newRoomPassword.value) body.password = newRoomPassword.value

    const res = await fetch('/api/lobby', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    if (!res.ok) throw new Error('Serverfehler beim Erstellen des Raums.')
    const { lobbyId } = (await res.json()) as { lobbyId: string }
    const playerName = auth.user?.username ?? 'Gast'
    lobbyStore.connect(lobbyId, playerName, newRoomPassword.value || undefined)
    multiStep.value = 'lobby'
  } catch (err) {
    joinError.value = err instanceof Error ? err.message : 'Fehler beim Erstellen des Raums.'
  }
}

async function joinRoomByCode() {
  joinError.value = ''
  lobbyStore.clearError()
  if (!roomCode.value) return
  if (!CODE_RE.test(roomCode.value)) {
    joinError.value = 'Bitte einen gültigen 6-stelligen Code eingeben (A–Z, 0–9).'
    return
  }

  const code = roomCode.value
  let meta: RoomEntry
  try {
    const res = await fetch(`/api/lobby/${code}`, { credentials: 'include' })
    if (res.status === 404) {
      joinError.value = 'Lobby nicht gefunden.'
      return
    }
    if (!res.ok) throw new Error('Serverfehler beim Nachschlagen der Lobby.')
    meta = (await res.json()) as RoomEntry
  } catch (err) {
    joinError.value = err instanceof Error ? err.message : 'Fehler beim Nachschlagen der Lobby.'
    return
  }

  if (meta.isPrivate) {
    // Surface the password panel inside the search step; user enters the
    // password and joinRoomFromList drives the connect.
    joinTargetRoom.value = meta
    passwordInput.value = ''
    multiStep.value = 'search'
    roomCode.value = ''
    return
  }

  const playerName = auth.user?.username ?? 'Gast'
  // Wait for server confirmation before transitioning; the players watcher
  // promotes to 'lobby' on success and the error watcher surfaces failures.
  isJoining.value = true
  lobbyStore.connect(code, playerName)
  roomCode.value = ''
}

async function loadRoomList() {
  roomListLoading.value = true
  joinError.value = ''
  try {
    const res = await fetch('/api/lobby', { credentials: 'include' })
    if (!res.ok) throw new Error('Fehler beim Laden der Räume.')
    const data = (await res.json()) as { lobbies: RoomEntry[] }
    roomList.value = data.lobbies
  } catch (err) {
    joinError.value = err instanceof Error ? err.message : 'Fehler beim Laden der Räume.'
  } finally {
    roomListLoading.value = false
  }
}

async function openRoomSearch() {
  multiStep.value = 'search'
  joinTargetRoom.value = null
  passwordInput.value = ''
  joinError.value = ''
  await loadRoomList()
}

function onRoomJoinClick(room: RoomEntry) {
  if (room.isFull) return
  joinError.value = ''
  lobbyStore.clearError()
  if (room.isPrivate) {
    joinTargetRoom.value = room
    passwordInput.value = ''
  } else {
    joinRoomFromList(room)
  }
}

function joinRoomFromList(room: RoomEntry) {
  joinError.value = ''
  lobbyStore.clearError()
  const playerName = auth.user?.username ?? 'Gast'
  const password = room.isPrivate ? passwordInput.value : undefined
  isJoining.value = true
  lobbyStore.connect(room.id, playerName, password)
  // Step transition is handled by the players watcher on success,
  // or the error watcher on failure — never switch immediately here.
}

function leaveLobby() {
  lobbyStore.disconnect()
  multiStep.value = 'main'
  joinError.value = ''
}

function closeMultiModal() {
  // Tear the socket down for both the live lobby and any in-flight join — the
  // server would otherwise still seat us in a match after the modal closes.
  if (multiStep.value === 'ranked') cancelRanked()
  if (multiStep.value === 'lobby' || isJoining.value) leaveLobby()
  showMultiModal.value = false
  multiStep.value = 'main'
  joinError.value = ''
  newRoomName.value = ''
  newRoomPassword.value = ''
  joinTargetRoom.value = null
  passwordInput.value = ''
  isJoining.value = false
}

function onKeydown(e: KeyboardEvent) {
  if (e.key !== 'Escape') return
  // ESC closes whatever modal is open; when nothing is open it opens Settings,
  // so the tweaks are always one keystroke away.
  if (showSettingsModal.value) {
    showSettingsModal.value = false
  } else if (showMultiModal.value || showLocalModal.value || showExtrasModal.value) {
    if (showMultiModal.value) closeMultiModal()
    showLocalModal.value = false
    showExtrasModal.value = false
  } else {
    showSettingsModal.value = true
  }
}

onMounted(() => document.addEventListener('keydown', onKeydown))
onUnmounted(() => {
  document.removeEventListener('keydown', onKeydown)
  stopRankedTimer()
})
</script>

<style scoped>
.page {
  position: fixed;
  inset: 0;
  overflow: hidden;
  background: var(--bg);
  color: var(--fg);
  font-family: 'Space Grotesk', sans-serif;
}

/* — BG GRID — */
.bg-grid {
  position: fixed; inset: 0; pointer-events: none; z-index: 0;
  background-image:
    linear-gradient(rgba(240,237,230,0.035) 1px, transparent 1px),
    linear-gradient(90deg, rgba(240,237,230,0.035) 1px, transparent 1px);
  background-size: 60px 60px;
}

/* — BLOBS — */
.blob { position: fixed; pointer-events: none; z-index: 0; opacity: 0.07; }
.blob-a {
  width: 420px; height: 420px; background: var(--violet);
  top: -100px; left: -80px;
  clip-path: polygon(0 20%, 80% 0, 100% 80%, 20% 100%);
  animation: drift-a 9s ease-in-out infinite alternate;
}
.blob-b {
  width: 340px; height: 340px; background: var(--teal);
  bottom: -80px; right: -60px;
  clip-path: polygon(20% 0, 100% 20%, 80% 100%, 0 80%);
  animation: drift-b 11s ease-in-out infinite alternate;
}
@keyframes drift-a {
  from { transform: translate(0,0) rotate(0deg); }
  to   { transform: translate(40px,30px) rotate(15deg); }
}
@keyframes drift-b {
  from { transform: translate(0,0) rotate(0deg); }
  to   { transform: translate(-30px,-40px) rotate(-12deg); }
}

/* — SCANLINES — */
.scanlines {
  position: fixed; inset: 0; z-index: 1; pointer-events: none;
  background: repeating-linear-gradient(
    to bottom,
    transparent 0px, transparent 3px,
    rgba(0,0,0,0.06) 3px, rgba(0,0,0,0.06) 4px
  );
}

/* — FLASH OVERLAY — */
.flash-overlay {
  position: fixed; inset: 0; z-index: 100;
  background: var(--red); opacity: 0; pointer-events: none;
  mix-blend-mode: screen;
}
.flash-overlay.flash { animation: deadlock-flash 0.6s ease-out forwards; }
@keyframes deadlock-flash {
  0%   { opacity: 0.6; }
  30%  { opacity: 0.3; }
  60%  { opacity: 0.5; }
  100% { opacity: 0; }
}

/* — TOP BAR — */
.topbar {
  position: fixed; top: 0; left: 0; right: 0; z-index: 20;
  display: flex; justify-content: space-between; align-items: center;
  padding: 18px 32px;
}
.topbar-tag {
  font-family: 'Space Mono', monospace;
  font-size: 11px; color: var(--fg-dim);
  letter-spacing: 0.18em; text-transform: uppercase;
}
.topbar-right {
  display: flex; align-items: center; gap: 24px;
}
.topbar-dot {
  width: 8px; height: 8px; border-radius: 50%;
  background: var(--teal); box-shadow: 0 0 10px var(--teal);
  animation: pulse-dot 2s ease-in-out infinite;
}
@keyframes pulse-dot {
  0%,100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.4; transform: scale(0.7); }
}

/* — SCREEN (centered content) — */
.screen {
  position: fixed; inset: 0; z-index: 10;
  display: flex; flex-direction: column;
  align-items: center; justify-content: center;
}

/* — PLAYER ICONS — */
.player-icons {
  display: flex; gap: 12px; align-items: center;
  margin-bottom: 48px;
}
.player-chip {
  display: flex; align-items: center; gap: 8px;
  border: 2px solid; padding: 5px 14px;
  font-family: 'Space Mono', monospace;
  font-size: 11px; letter-spacing: 0.1em; font-weight: 700;
}
.player-chip-a { border-color: var(--violet); color: var(--violet); }
.player-chip-b { border-color: var(--teal); color: var(--teal); }
.chip-dot { width: 6px; height: 6px; border-radius: 50%; }
.chip-dot-a { background: var(--violet); }
.chip-dot-b { background: var(--teal); }
.chip-vs { font-size: 13px; font-weight: 700; color: var(--fg-dim); letter-spacing: 0.05em; }

/* — TITLE — */
.title-wrap {
  position: relative; margin-bottom: 12px; user-select: none;
}
.title-shadow {
  position: absolute;
  top: 6px; left: 6px;
  font-size: clamp(72px, 12vw, 160px);
  font-weight: 700; letter-spacing: -0.02em; line-height: 1;
  color: var(--violet); z-index: 0; pointer-events: none;
}
.title-main {
  position: relative; z-index: 1;
  font-size: clamp(72px, 12vw, 160px);
  font-weight: 700; letter-spacing: -0.02em; line-height: 1;
}
.title-dead { color: var(--fg); }
.title-lock { color: var(--teal); }

@keyframes glitch {
  0%,95%,100% { transform: translate(0); clip-path: none; }
  96% { transform: translate(-4px,1px); clip-path: inset(20% 0 60% 0); }
  97% { transform: translate(3px,-2px); clip-path: inset(50% 0 10% 0); }
  98% { transform: translate(-2px,0); clip-path: inset(70% 0 5% 0); }
  99% { transform: translate(0); }
}
.title-glitch { animation: glitch 8s 2s infinite; }

/* — TAGLINE — */
.tagline {
  font-family: 'Space Mono', monospace;
  font-size: clamp(11px, 1.2vw, 14px);
  color: var(--fg-dim); letter-spacing: 0.12em;
  text-transform: uppercase; margin-bottom: 52px; text-align: center;
}
.tagline span { color: var(--violet); }

/* — BUTTONS — */
.btn-group { display: flex; gap: 20px; align-items: center; }
.btn {
  font-family: 'Space Grotesk', sans-serif;
  font-size: 18px; font-weight: 700;
  letter-spacing: 0.14em; text-transform: uppercase;
  padding: 18px 48px; border: 3px solid var(--fg);
  background: transparent; color: var(--fg); cursor: pointer;
  position: relative; transition: transform 0.12s, background 0.12s, color 0.12s;
  outline: none;
}
.btn::after {
  content: ''; position: absolute; bottom: -6px; right: -6px;
  width: 100%; height: 100%; border: 3px solid var(--fg); z-index: -1;
  transition: bottom 0.12s, right 0.12s;
}
.btn:hover { transform: translate(-3px,-3px); }
.btn:hover::after { bottom: -9px; right: -9px; }
.btn:active { transform: translate(2px,2px); }
.btn:active::after { bottom: -4px; right: -4px; }

.btn-local::after { border-color: var(--violet); }
.btn-local:hover { background: var(--violet); color: var(--bg); border-color: var(--violet); }

.btn-multi { background: var(--teal); color: var(--bg); border-color: var(--teal); }
.btn-multi::after { border-color: var(--teal); }
.btn-multi:hover { background: transparent; color: var(--teal); }

.btn-extras::after { border-color: var(--red); }
.btn-extras:hover { background: var(--red); color: var(--bg); border-color: var(--red); }

.btn-divider { width: 3px; height: 52px; background: var(--fg-dim); opacity: 0.25; }

/* — BOTTOM NAV — */
.bottom-nav {
  position: fixed; bottom: 0; left: 0; right: 0; z-index: 20;
  display: flex; justify-content: center; align-items: center;
  gap: 40px; padding: 20px 32px;
}
.nav-link {
  font-family: 'Space Mono', monospace;
  font-size: 10px; color: var(--fg-dim);
  letter-spacing: 0.2em; text-transform: uppercase;
  cursor: pointer; background: none; border: none;
  transition: color 0.15s; padding: 4px 0;
  position: relative; text-decoration: none;
}
.nav-link::after {
  content: ''; position: absolute; bottom: 0; left: 0;
  width: 0; height: 1px; background: var(--fg); transition: width 0.2s;
}
.nav-link:hover { color: var(--fg); }
.nav-link:hover::after { width: 100%; }

/* — VERSION BADGE — */
.version-badge {
  position: fixed; bottom: 52px; right: 32px; z-index: 20;
  font-family: 'Space Mono', monospace;
  font-size: 9px; color: var(--fg-dim); opacity: 0.4; letter-spacing: 0.15em;
}

/* — MODAL — */
.modal-overlay {
  position: fixed; inset: 0; z-index: 50;
  background: rgba(44,44,42,0.92);
  display: flex; align-items: center; justify-content: center;
  opacity: 0; pointer-events: none;
  transition: opacity 0.25s;
}
.modal-overlay.open { opacity: 1; pointer-events: all; }

/* Multiplayer overlay uses backdrop blur instead of flat overlay */
.modal-overlay-blur {
  background: rgba(44,44,42,0.55);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
}

.modal {
  background: var(--bg); border: 3px solid var(--fg);
  position: relative; padding: 40px;
  min-width: 420px; max-width: 90vw; max-height: 85vh;
  overflow: visible;
  transform: translateY(16px); transition: transform 0.25s;
}
.modal-overlay.open .modal { transform: translateY(0); }
.modal::after {
  content: ''; position: absolute; bottom: -8px; right: -8px;
  width: 100%; height: 100%; border: 3px solid; z-index: -1;
}
.modal-extras::after { border-color: var(--red); }
.modal-multi::after { border-color: var(--teal); }
.modal-local::after { border-color: var(--violet); }
.modal-settings::after { border-color: var(--violet); }
.topbar-username { color: var(--teal); font-weight: 700; }

.modal-options::after { border-color: var(--violet); }

.modal-title {
  font-size: 28px; font-weight: 700;
  letter-spacing: 0.1em; text-transform: uppercase; margin-bottom: 6px;
}
.modal-sub {
  font-family: 'Space Mono', monospace;
  font-size: 11px; color: var(--fg-dim);
  letter-spacing: 0.12em; text-transform: uppercase; margin-bottom: 32px;
}
.modal-close {
  position: absolute; top: 16px; right: 20px;
  font-size: 20px; cursor: pointer; background: none; border: none;
  color: var(--fg-dim); font-family: 'Space Mono', monospace; line-height: 1;
  transition: color 0.15s;
}
.modal-close:hover { color: var(--red); }

.modal-btn-row { display: flex; gap: 12px; flex-direction: column; }
.modal-action {
  font-family: 'Space Grotesk', sans-serif;
  font-size: 15px; font-weight: 700;
  letter-spacing: 0.1em; text-transform: uppercase;
  padding: 15px 24px; border: 3px solid; background: transparent;
  cursor: pointer; position: relative; text-align: left;
  transition: background 0.12s, color 0.12s;
  text-decoration: none; display: block;
}
.modal-action-label {
  display: block; font-size: 11px; font-weight: 400;
  font-family: 'Space Mono', monospace; color: var(--fg-dim);
  letter-spacing: 0.12em; margin-top: 2px;
}
.modal-action-teal { border-color: var(--teal); color: var(--teal); }
.modal-action-teal:hover { background: var(--teal); color: var(--bg); }
.modal-action-teal:hover .modal-action-label { color: rgba(44,44,42,0.6); }
.modal-action-violet { border-color: var(--violet); color: var(--violet); }
.modal-action-violet:hover { background: var(--violet); color: var(--bg); }
.modal-action-violet:hover .modal-action-label { color: rgba(44,44,42,0.6); }
.modal-action-red { border-color: var(--red); color: var(--red); }
.modal-action-red:hover { background: var(--red); color: var(--bg); }
.modal-action-red:hover .modal-action-label { color: rgba(44,44,42,0.6); }
/* Ranked stands out: filled teal by default to mark it as the headline action */
.modal-action-ranked {
  border-color: var(--teal); background: var(--teal); color: var(--bg);
  margin-bottom: 4px;
}
.modal-action-ranked .modal-action-label { color: rgba(44,44,42,0.6); }
.modal-action-ranked:hover { background: transparent; color: var(--teal); }
.modal-action-ranked:hover .modal-action-label { color: var(--fg-dim); }
.modal-action-signout { border-color: var(--fg-dim); color: var(--fg-dim); }
.modal-action-signout:hover { background: var(--fg-dim); color: var(--bg); }
.modal-action-signout:hover .modal-action-label { color: rgba(44,44,42,0.6); }

/* — ROOM CODE INPUT — */
.or-divider {
  display: flex; align-items: center; gap: 12px; margin: 20px 0;
}
.or-divider::before, .or-divider::after {
  content: ''; flex: 1; height: 1px; background: var(--fg-dim); opacity: 0.25;
}
.or-divider span {
  font-family: 'Space Mono', monospace;
  font-size: 10px; color: var(--fg-dim);
  letter-spacing: 0.2em; text-transform: uppercase;
}
.code-input-wrap { margin-top: 8px; }
.code-label {
  font-family: 'Space Mono', monospace;
  font-size: 10px; color: var(--fg-dim);
  letter-spacing: 0.18em; text-transform: uppercase;
  margin-bottom: 8px; display: block;
}
.code-input {
  font-family: 'Space Mono', monospace;
  font-size: 28px; font-weight: 700;
  letter-spacing: 0.35em; text-transform: uppercase;
  background: transparent; border: 3px solid var(--fg-dim);
  color: var(--fg); padding: 12px 18px; width: 100%; outline: none;
  transition: border-color 0.15s;
}
.code-input:focus { border-color: var(--teal); }
.code-input::placeholder { color: var(--fg-dim); opacity: 0.4; }
.code-submit {
  margin-top: 10px; width: 100%;
  font-family: 'Space Grotesk', sans-serif;
  font-size: 14px; font-weight: 700;
  letter-spacing: 0.14em; text-transform: uppercase;
  padding: 14px; border: 3px solid var(--teal);
  background: var(--teal); color: var(--bg); cursor: pointer;
  transition: background 0.12s, color 0.12s;
}
.code-submit:hover { background: transparent; color: var(--teal); }

/* — TEXT INPUT (create form / password) — */
.create-form { display: flex; flex-direction: column; gap: 0; }
.field-wrap { margin-bottom: 18px; }
.text-input {
  font-family: 'Space Mono', monospace;
  font-size: 15px; font-weight: 500;
  background: transparent; border: 3px solid var(--fg-dim);
  color: var(--fg); padding: 10px 14px; width: 100%; outline: none;
  transition: border-color 0.15s;
}
.text-input:focus { border-color: var(--teal); }
.text-input::placeholder { color: var(--fg-dim); opacity: 0.5; }
.optional-hint {
  font-weight: 400; text-transform: none; letter-spacing: 0;
  color: var(--fg-dim); font-size: 9px;
}

/* — SETTINGS TWEAKS (inside the settings modal) — */
.settings-tweaks {
  min-width: 240px;
}
.tweak-row {
  display: flex; align-items: center; justify-content: space-between;
  margin-bottom: 14px; gap: 12px;
}
.tweak-label {
  font-family: 'Space Mono', monospace;
  font-size: 10px; color: var(--fg-dim);
  letter-spacing: 0.1em; text-transform: uppercase;
}
.tweak-toggle {
  width: 36px; height: 20px; border: 2px solid var(--fg-dim);
  background: transparent; cursor: pointer; position: relative;
  flex-shrink: 0; transition: border-color 0.15s;
}
.tweak-toggle.on { border-color: var(--teal); }
.tweak-toggle::after {
  content: ''; position: absolute; top: 2px; left: 2px;
  width: 12px; height: 12px; background: var(--fg-dim);
  transition: left 0.15s, background 0.15s;
}
.tweak-toggle.on::after { left: 18px; background: var(--teal); }
.tweak-select {
  background: transparent; border: 2px solid var(--fg-dim);
  color: var(--fg); font-family: 'Space Mono', monospace;
  font-size: 10px; padding: 3px 6px; cursor: pointer; outline: none;
}
.tweak-select option { background: var(--bg); }

.tweaks-divider {
  height: 1px; background: rgba(240,237,230,0.15); margin: 8px 0;
}

.tweak-row--col {
  flex-direction: column; align-items: flex-start; gap: 6px;
}

.tweak-slider {
  width: 100%; height: 4px; cursor: pointer; accent-color: var(--teal);
}

/* — LOBBY IN MODAL — */
.lobby-invite-wrap { margin-bottom: 20px; }
.lobby-invite-url {
  font-family: 'Space Mono', monospace;
  font-size: 11px; color: var(--teal);
  letter-spacing: 0.05em; word-break: break-all;
  padding: 8px 0; border-bottom: 1px solid rgba(240,237,230,0.1);
}
.lobby-players-wrap { margin-bottom: 20px; }
.lobby-player-row {
  display: flex; align-items: center; gap: 10px;
  padding: 7px 0; border-bottom: 1px solid rgba(240,237,230,0.07);
}
.lobby-player-dot {
  width: 8px; height: 8px; border-radius: 50%;
  background: var(--fg-dim); flex-shrink: 0;
  transition: background 0.2s;
}
.lobby-player-dot.ready { background: var(--teal); box-shadow: 0 0 6px var(--teal); }
.lobby-player-name {
  font-family: 'Space Grotesk', sans-serif;
  font-size: 14px; font-weight: 600; flex: 1;
}
.lobby-player-status {
  font-family: 'Space Mono', monospace;
  font-size: 10px; color: var(--fg-dim); letter-spacing: 0.1em;
}
.lobby-leave-btn {
  margin-top: 10px; width: 100%;
  font-family: 'Space Mono', monospace;
  font-size: 10px; color: var(--fg-dim);
  letter-spacing: 0.15em; text-transform: uppercase;
  background: none; border: none; cursor: pointer;
  padding: 8px; transition: color 0.15s;
}
.lobby-leave-btn:hover { color: var(--red); }
.lobby-leave-btn-spaced { margin-top: 16px; }

/* — LOBBY CODE DISPLAY — */
.lobby-code-wrap { margin-bottom: 20px; }
.lobby-code-display {
  font-family: 'Space Mono', monospace;
  font-size: 36px; font-weight: 700;
  letter-spacing: 0.35em; color: var(--teal);
  padding: 10px 0; text-transform: uppercase;
}

/* — ERROR MESSAGE — */
.lobby-error-msg {
  font-family: 'Space Mono', monospace;
  font-size: 11px; color: var(--red);
  letter-spacing: 0.08em; margin: 8px 0;
  padding: 6px 0; border-left: 3px solid var(--red); padding-left: 10px;
}

/* — RANKED SEARCH — */
.ranked-search {
  display: flex; flex-direction: column; align-items: center;
  gap: 14px; padding: 28px 0 18px;
}
.ranked-spinner {
  width: 44px; height: 44px;
  border: 4px solid rgba(240,237,230,0.15);
  border-top-color: var(--teal);
  border-radius: 50%;
  animation: ranked-spin 0.9s linear infinite;
}
@keyframes ranked-spin {
  to { transform: rotate(360deg); }
}
.ranked-status {
  font-family: 'Space Mono', monospace;
  font-size: 13px; color: var(--fg);
  letter-spacing: 0.12em; text-transform: uppercase;
  animation: blink-wait 2s ease-in-out infinite;
}
.ranked-timer {
  font-family: 'Space Mono', monospace;
  font-size: 22px; font-weight: 700;
  letter-spacing: 0.2em; color: var(--teal);
}

/* — WAITING HINT — */
.lobby-waiting-hint {
  font-family: 'Space Mono', monospace;
  font-size: 10px; color: var(--fg-dim);
  letter-spacing: 0.12em; padding: 8px 0;
  animation: blink-wait 2s ease-in-out infinite;
}
@keyframes blink-wait {
  0%, 100% { opacity: 0.5; }
  50% { opacity: 1; }
}

/* — DISABLED BUTTON — */
.code-submit:disabled {
  opacity: 0.35; cursor: not-allowed;
  background: var(--fg-dim); border-color: var(--fg-dim); color: var(--bg);
}

/* — ROOM LIST — */
.search-toolbar {
  display: flex; justify-content: flex-end; margin-bottom: 12px;
}
.refresh-btn {
  font-family: 'Space Mono', monospace;
  font-size: 10px; color: var(--teal);
  letter-spacing: 0.15em; text-transform: uppercase;
  background: none; border: 2px solid var(--teal);
  padding: 5px 12px; cursor: pointer; transition: background 0.12s, color 0.12s;
}
.refresh-btn:hover { background: var(--teal); color: var(--bg); }
.refresh-btn:disabled { opacity: 0.4; cursor: not-allowed; }

.room-list {
  display: flex; flex-direction: column; gap: 8px;
  max-height: 300px; overflow-y: auto;
  margin-bottom: 4px;
}
.room-list-hint {
  font-family: 'Space Mono', monospace;
  font-size: 11px; color: var(--fg-dim);
  letter-spacing: 0.1em; padding: 20px 0; text-align: center;
}
.room-row {
  border: 2px solid rgba(240,237,230,0.15);
  padding: 12px 14px;
  display: flex; align-items: center; justify-content: space-between; gap: 10px;
  transition: border-color 0.15s;
}
.room-row:hover { border-color: var(--teal); }
.room-row-full { opacity: 0.5; }
.room-row-full:hover { border-color: rgba(240,237,230,0.15); }

.room-row-info {
  display: flex; flex-direction: column; gap: 5px; flex: 1; min-width: 0;
}
.room-name {
  font-family: 'Space Grotesk', sans-serif;
  font-size: 14px; font-weight: 700;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.room-badges {
  display: flex; align-items: center; gap: 6px; flex-wrap: wrap;
}
.room-badge {
  font-family: 'Space Mono', monospace;
  font-size: 9px; letter-spacing: 0.1em; text-transform: uppercase;
  padding: 2px 6px; border: 1px solid;
}
.badge-public { border-color: var(--teal); color: var(--teal); }
.badge-private { border-color: var(--red); color: var(--red); }
.badge-players { border-color: var(--fg-dim); color: var(--fg-dim); }
.badge-full { border-color: var(--red); color: var(--red); background: rgba(226,75,74,0.1); }

.room-join-btn {
  font-family: 'Space Grotesk', sans-serif;
  font-size: 12px; font-weight: 700;
  letter-spacing: 0.1em; text-transform: uppercase;
  padding: 8px 16px; border: 2px solid var(--teal);
  background: transparent; color: var(--teal); cursor: pointer;
  white-space: nowrap; flex-shrink: 0;
  transition: background 0.12s, color 0.12s;
}
.room-join-btn:hover:not(:disabled) { background: var(--teal); color: var(--bg); }
.room-join-btn:disabled { border-color: var(--fg-dim); color: var(--fg-dim); cursor: not-allowed; }

/* — PASSWORD PANEL — */
.password-panel {
  display: flex; flex-direction: column; gap: 0;
}
.password-panel-room {
  display: flex; align-items: center; gap: 10px; flex-wrap: wrap;
  padding: 10px 14px; border: 2px solid var(--teal);
  margin-bottom: 20px;
}
.password-panel-room .room-name {
  font-size: 15px;
}

/* — ANIMATIONS — */
@keyframes slide-up {
  from { opacity: 0; transform: translateY(30px); }
  to   { opacity: 1; transform: translateY(0); }
}
.animate-in          { animation: slide-up 0.5s ease-out forwards; }
.animate-in-delay-1  { animation: slide-up 0.5s 0.10s ease-out both; }
.animate-in-delay-2  { animation: slide-up 0.5s 0.20s ease-out both; }
.animate-in-delay-3  { animation: slide-up 0.5s 0.35s ease-out both; }
.animate-in-delay-4  { animation: slide-up 0.5s 0.45s ease-out both; }
</style>
