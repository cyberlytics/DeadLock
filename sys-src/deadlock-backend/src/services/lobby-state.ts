export interface LobbyPlayer {
  id: string
  name: string
  status: 'connected' | 'ready'
}

export interface Lobby {
  players: LobbyPlayer[]
  matchStarted: boolean
  name: string
  isPrivate: boolean
  password?: string
}

export const lobbies = new Map<string, Lobby>()

// Tracks restart votes per lobby; cleared once both players have voted or lobby dissolves
export const restartVotes = new Map<string, Set<string>>()

// Monotonic counter for generating default room names ("Room#1", "Room#2", …)
let _lobbyCounter = 0
export function nextLobbyNumber(): number {
  return ++_lobbyCounter
}
