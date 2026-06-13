<template>
  <div class="page">
    <!-- Background layers -->
    <div class="bg-grid"></div>
    <div v-show="tweaks.blobFx" class="blob blob-a"></div>
    <div v-show="tweaks.blobFx" class="blob blob-b"></div>
    <div v-show="tweaks.scanlines" class="scanlines"></div>
    <div
      class="flash-overlay"
      :class="{ flash: isFlashing }"
      @animationend="isFlashing = false"
    ></div>

    <!-- Top bar -->
    <div class="topbar">
      <span class="topbar-tag">WAE · DeadLock · v0.3</span>
      <div class="topbar-right">
        <template v-if="!auth.isLoggedIn()">
          <RouterLink to="/login" class="nav-link">Sign In</RouterLink>
          <RouterLink to="/register" class="nav-link">Register</RouterLink>
        </template>
        <template v-else>
          <div class="topbar-dot"></div>
          <button class="nav-link" @click="auth.logout()">Sign Out</button>
        </template>
      </div>
    </div>

    <!-- Main screen -->
    <div class="screen">
      <div class="player-icons animate-in">
        <div class="player-chip player-chip-a">
          <div class="chip-dot chip-dot-a"></div>
          Player A
        </div>
        <span class="chip-vs">VS</span>
        <div class="player-chip player-chip-b">
          <div class="chip-dot chip-dot-b"></div>
          Player B
        </div>
      </div>

      <div class="title-wrap animate-in-delay-1">
        <div
          class="title-shadow"
          :class="{ 'title-glitch': tweaks.glitch }"
          aria-hidden="true"
        >DEAD<span style="color: var(--teal)">LOCK</span></div>
        <div class="title-main">
          <span class="title-dead">DEAD</span><span class="title-lock">LOCK</span>
        </div>
      </div>

      <p class="tagline animate-in-delay-2">
        Two players. Two devices. <span>Your move becomes my weapon.</span>
      </p>

      <div class="btn-group animate-in-delay-3">
        <button class="btn btn-local" @click="soundManager.play('buttonClick'); showLocalModal = true">Local</button>
        <div class="btn-divider"></div>
        <button class="btn btn-multi" @click="soundManager.play('buttonClick'); showMultiModal = true">Multiplayer</button>
        <div class="btn-divider"></div>
        <button class="btn btn-extras" @click="soundManager.play('buttonClick'); showExtrasModal = true">Extras</button>
      </div>
    </div>

    <!-- Bottom nav -->
    <div class="bottom-nav animate-in-delay-4">
      <RouterLink to="/leaderboard" class="nav-link">Leaderboard</RouterLink>
      <RouterLink to="/maps" class="nav-link">Maps</RouterLink>
      <button v-if="auth.isLoggedIn()" class="nav-link" @click="showOptionsModal = true">Options</button>
    </div>
    <div class="version-badge">v0.3 · April 2026</div>

    <!-- Extras Modal -->
    <div
      class="modal-overlay"
      :class="{ open: showExtrasModal }"
      @click.self="showExtrasModal = false"
    >
      <div class="modal modal-extras">
        <button class="modal-close" @click="showExtrasModal = false">✕</button>
        <div class="modal-title" style="color: var(--red)">Extras</div>
        <div class="modal-sub">Editor · Inhalte</div>
        <div class="modal-btn-row">
          <button class="modal-action modal-action-red" @click="openMapEditor">
            Map Editor
            <span class="modal-action-label">Eigene Maps erstellen und speichern</span>
          </button>
          <button class="modal-action modal-action-red" @click="openMapGallery">
            Karten-Galerie
            <span class="modal-action-label">Gespeicherte Spieler-Maps durchsuchen</span>
          </button>
        </div>
      </div>
    </div>

    <!-- Options Modal -->
    <div
      class="modal-overlay"
      :class="{ open: showOptionsModal }"
      @click.self="showOptionsModal = false"
    >
      <div class="modal modal-options">
        <button class="modal-close" @click="showOptionsModal = false">✕</button>
        <div class="modal-title" style="color: var(--violet)">Options</div>
        <div class="modal-sub">Konto · Sicherheit</div>
        <div class="modal-btn-row">
          <RouterLink to="/2fa-setup" class="modal-action modal-action-violet" @click="showOptionsModal = false">
            2-Faktor-Auth
            <span class="modal-action-label">TOTP einrichten oder verwalten</span>
          </RouterLink>
          <RouterLink to="/passkey-setup" class="modal-action modal-action-violet" @click="showOptionsModal = false">
            Passkey
            <span class="modal-action-label">Touch ID, Face ID oder Security Key</span>
          </RouterLink>
        </div>
      </div>
    </div>

    <!-- Multiplayer Modal -->
    <div
      class="modal-overlay"
      :class="{ open: showMultiModal }"
      @click.self="closeMultiModal"
    >
      <div class="modal modal-multi">
        <button class="modal-close" @click="closeMultiModal">✕</button>
        <div class="modal-title" style="color: var(--teal)">Multiplayer</div>

        <!-- Default: create / join -->
        <template v-if="!lobbyActive">
          <div class="modal-sub">Online 1v1 · WebSocket</div>
          <div class="modal-btn-row">
            <button class="modal-action modal-action-teal" @click="createRoom">
              Create Room
              <span class="modal-action-label">Generate invite code · Share with opponent</span>
            </button>
          </div>
          <div class="or-divider"><span>or</span></div>
          <div class="code-input-wrap">
            <label class="code-label">Enter Room Code</label>
            <input
              :value="roomCode"
              class="code-input"
              type="text"
              maxlength="6"
              placeholder="_ _ _ _ _ _"
              @input="roomCode = ($event.target as HTMLInputElement).value.toUpperCase().replace(/[^A-Z0-9]/g, '')"
            />
            <button class="code-submit" @click="joinRoom">Join Room →</button>
          </div>
          <div v-if="joinError" class="lobby-error-msg">{{ joinError }}</div>
        </template>

        <!-- Lobby active -->
        <template v-else>
          <div class="modal-sub">Warteraum</div>
          <div class="lobby-code-wrap">
            <div class="code-label">Room Code</div>
            <div class="lobby-code-display">{{ lobbyStore.lobbyId }}</div>
            <div class="lobby-invite-url">{{ inviteUrl }}</div>
          </div>
          <div v-if="lobbyStore.error" class="lobby-error-msg">{{ lobbyStore.error }}</div>
          <div class="lobby-players-wrap">
            <div class="code-label" style="margin-bottom: 10px;">
              Spieler ({{ lobbyStore.players.length }}/2)
            </div>
            <div v-for="p in lobbyStore.players" :key="p.id" class="lobby-player-row">
              <span class="lobby-player-dot" :class="{ ready: p.status === 'ready' }"></span>
              <span class="lobby-player-name">{{ p.name }}</span>
              <span class="lobby-player-status">{{ p.status === 'ready' ? '✓ Bereit' : 'Verbunden' }}</span>
            </div>
            <div v-if="lobbyStore.players.length < 2" class="lobby-waiting-hint">
              Warte auf zweiten Spieler …
            </div>
          </div>
          <button
            class="code-submit"
            :disabled="lobbyStore.players.length < 2"
            @click="lobbyStore.setReady()"
          >Bereit →</button>
          <button class="lobby-leave-btn" @click="leaveLobby">← Verlassen</button>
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
        <button class="modal-close" @click="showLocalModal = false">✕</button>
        <div class="modal-title" style="color: var(--violet)">Local</div>
        <div class="modal-sub">Hot-Seat · Same Device</div>
        <div class="modal-btn-row">
          <button class="modal-action modal-action-violet" @click="quickMatch">
            Quick Match
            <span class="modal-action-label">Jump straight in · Random stage</span>
          </button>
          <button class="modal-action modal-action-violet" @click="stageSelect">
            Stage Select
            <span class="modal-action-label">Choose your battlefield</span>
          </button>
          <button class="modal-action modal-action-violet" @click="training">
            Training Grounds
            <span class="modal-action-label">Zone 1 · Learn the Echo System</span>
          </button>
        </div>
      </div>
    </div>

    <!-- Tweaks Panel -->
    <div class="tweaks-panel">
      <div class="tweaks-title">// Tweaks</div>
      <div class="tweak-row">
        <span class="tweak-label">Scanlines</span>
        <div
          class="tweak-toggle"
          :class="{ on: tweaks.scanlines }"
          @click="tweaks.scanlines = !tweaks.scanlines"
        ></div>
      </div>
      <div class="tweak-row">
        <span class="tweak-label">Glitch</span>
        <div
          class="tweak-toggle"
          :class="{ on: tweaks.glitch }"
          @click="tweaks.glitch = !tweaks.glitch"
        ></div>
      </div>
      <div class="tweak-row">
        <span class="tweak-label">Color Mode</span>
        <select
          class="tweak-select"
          :value="tweaks.colorMode"
          @change="onColorModeChange"
        >
          <option value="default">Default</option>
          <option value="high-contrast">High Contrast</option>
          <option value="void">Void</option>
        </select>
      </div>
      <div class="tweak-row">
        <span class="tweak-label">Blob FX</span>
        <div
          class="tweak-toggle"
          :class="{ on: tweaks.blobFx }"
          @click="tweaks.blobFx = !tweaks.blobFx"
        ></div>
      </div>
      <div class="tweaks-divider"></div>
      <div class="tweak-row">
        <span class="tweak-label">Musik</span>
        <div
          class="tweak-toggle"
          :class="{ on: tweaks.musicOn }"
          @click="onMusicToggle"
        ></div>
      </div>
      <div class="tweak-row tweak-row--col">
        <span class="tweak-label">SFX</span>
        <input
          class="tweak-slider"
          type="range"
          min="0"
          max="100"
          :value="tweaks.sfxVolume"
          @input="onSfxVolume"
        />
      </div>
      <div class="tweak-row tweak-row--col">
        <span class="tweak-label">Musik-Lautstärke</span>
        <input
          class="tweak-slider"
          type="range"
          min="0"
          max="100"
          :value="tweaks.musicVolume"
          @input="onMusicVolume"
        />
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

const CODE_RE = /^[A-Z0-9]{6}$/

const router = useRouter()
const auth = useAuthStore()
const lobbyStore = useLobbyStore()
const lobbyActive = ref(false)
const joinError = ref('')

const inviteUrl = computed(() =>
  lobbyStore.lobbyId ? `${window.location.origin}/lobby/${lobbyStore.lobbyId}` : '',
)

const showLocalModal = ref(false)
const showMultiModal = ref(false)
const showExtrasModal = ref(false)
const showOptionsModal = ref(false)
const isFlashing = ref(false)
const roomCode = ref('')

// Navigate to game when server signals match-start
watch(() => lobbyStore.matchStarted, (started) => {
  if (started) {
    showMultiModal.value = false
    lobbyActive.value = false
  }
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
  musicOn: true,
  sfxVolume: 70,
  musicVolume: 35,
})

onMounted(() => {
  try {
    const saved = JSON.parse(localStorage.getItem('dl-tweaks') || '{}')
    Object.assign(tweaks, saved)
    applyColorMode(tweaks.colorMode)
  } catch { /* ignore */ }
  soundManager.setMusicVolume(tweaks.musicVolume / 100)
  soundManager.setSfxVolume(tweaks.sfxVolume / 100)
  soundManager.setMusicMuted(!tweaks.musicOn)
  if (tweaks.musicOn) soundManager.playMusic('menu')
})

function onMusicToggle() {
  tweaks.musicOn = !tweaks.musicOn
  soundManager.setMusicMuted(!tweaks.musicOn)
  if (tweaks.musicOn) soundManager.playMusic('menu')
  else soundManager.stopMusic()
}

function onSfxVolume(e: Event) {
  tweaks.sfxVolume = Number((e.target as HTMLInputElement).value)
  soundManager.setSfxVolume(tweaks.sfxVolume / 100)
}

function onMusicVolume(e: Event) {
  tweaks.musicVolume = Number((e.target as HTMLInputElement).value)
  soundManager.setMusicVolume(tweaks.musicVolume / 100)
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

async function createRoom() {
  joinError.value = ''
  try {
    const res = await fetch('/api/lobby', { method: 'POST', credentials: 'include' })
    if (!res.ok) throw new Error('Server-Fehler beim Erstellen der Lobby.')
    const { lobbyId } = (await res.json()) as { lobbyId: string }
    const playerName = auth.user?.username ?? 'Gast'
    lobbyStore.connect(lobbyId, playerName)
    lobbyActive.value = true
    showMultiModal.value = true
  } catch (err) {
    joinError.value = err instanceof Error ? err.message : 'Fehler beim Erstellen der Lobby.'
  }
}

function joinRoom() {
  joinError.value = ''
  lobbyStore.clearError()
  if (!roomCode.value) return
  if (!CODE_RE.test(roomCode.value)) {
    joinError.value = 'Bitte einen gültigen 6-stelligen Code eingeben (A–Z, 0–9).'
    return
  }
  const playerName = auth.user?.username ?? 'Gast'
  lobbyStore.connect(roomCode.value, playerName)
  lobbyActive.value = true
  roomCode.value = ''
}

function leaveLobby() {
  lobbyStore.disconnect()
  lobbyActive.value = false
  joinError.value = ''
}

function closeMultiModal() {
  if (lobbyActive.value) leaveLobby()
  showMultiModal.value = false
  joinError.value = ''
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    if (showMultiModal.value) closeMultiModal()
    showLocalModal.value = false
    showExtrasModal.value = false
    showOptionsModal.value = false
  }
}

onMounted(() => document.addEventListener('keydown', onKeydown))
onUnmounted(() => document.removeEventListener('keydown', onKeydown))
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

.modal {
  background: var(--bg); border: 3px solid var(--fg);
  position: relative; padding: 40px;
  min-width: 380px; max-width: 90vw;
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
.code-input-wrap { margin-top: 28px; }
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

/* — TWEAKS PANEL — */
.tweaks-panel {
  position: fixed; bottom: 80px; right: 24px; z-index: 200;
  background: var(--bg); border: 3px solid var(--fg);
  padding: 20px; min-width: 220px;
}
.tweaks-panel::after {
  content: ''; position: absolute; bottom: -6px; right: -6px;
  width: 100%; height: 100%; border: 3px solid var(--violet); z-index: -1;
}
.tweaks-title {
  font-family: 'Space Mono', monospace;
  font-size: 10px; letter-spacing: 0.2em; text-transform: uppercase;
  color: var(--violet); margin-bottom: 16px; padding-bottom: 8px;
  border-bottom: 1px solid rgba(240,237,230,0.15);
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
