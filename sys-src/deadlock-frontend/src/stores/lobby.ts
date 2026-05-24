import { defineStore } from 'pinia'
import { ref } from 'vue'
import { io, Socket } from 'socket.io-client'

export type PlayerStatus = 'connected' | 'ready'

// Spiegelt LobbyPlayer vom Backend 1:1 wider (id = Socket-ID)
interface LobbyPlayer {
  id: string
  name: string
  status: PlayerStatus
}

/**
 * Pinia Store für den Online-Lobby-Zustand.
 * Kapselt die Socket.io-Verbindung — LobbyView und GameView
 * kommunizieren nur über diesen Store, nie direkt mit dem Socket.
 *
 * Lebenszyklus: connect() → setReady() → [match-start Event] → disconnect()
 */
export const useLobbyStore = defineStore('lobby', () => {
  const lobbyId = ref<string | null>(null)
  const players = ref<LobbyPlayer[]>([])
  // Socket wird als lokale Variable gehalten — kein ref() nötig, kein reaktiver Overhead
  let socket: Socket | null = null

  function connect(id: string, playerName: string) {
    lobbyId.value = id
    // Vite-Proxy leitet /socket.io an backend:3000 weiter (vite.config.ts)
    socket = io({ path: '/socket.io' })
    socket.emit('join-lobby', { lobbyId: id, playerName })
    socket.on('lobby-update', (updated: LobbyPlayer[]) => {
      players.value = updated  // LobbyView reagiert reaktiv auf diese Änderung
    })
  }

  function setReady() {
    socket?.emit('player-ready', { lobbyId: lobbyId.value })
  }

  function disconnect() {
    socket?.disconnect()
    socket = null
    lobbyId.value = null
    players.value = []
  }

  return { lobbyId, players, connect, setReady, disconnect }
})
