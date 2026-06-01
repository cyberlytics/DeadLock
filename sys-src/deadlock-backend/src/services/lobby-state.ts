export interface LobbyPlayer {
  id: string
  name: string
  status: 'connected' | 'ready'
}

export interface Lobby {
  players: LobbyPlayer[]
  matchStarted: boolean
}

export const lobbies = new Map<string, Lobby>()

// Tracks restart votes per lobby; cleared once both players have voted or lobby dissolves
export const restartVotes = new Map<string, Set<string>>()
