import { defineStore } from 'pinia'
import { ref } from 'vue'
import { io, Socket } from 'socket.io-client'

export type PlayerStatus = 'connected' | 'ready'

interface LobbyPlayer {
  id: string
  name: string
  status: PlayerStatus
}

export const useLobbyStore = defineStore('lobby', () => {
  const lobbyId = ref<string | null>(null)
  const players = ref<LobbyPlayer[]>([])
  let socket: Socket | null = null

  function connect(id: string, playerName: string) {
    lobbyId.value = id
    socket = io({ path: '/socket.io' })
    socket.emit('join-lobby', { lobbyId: id, playerName })
    socket.on('lobby-update', (updated: LobbyPlayer[]) => {
      players.value = updated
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
