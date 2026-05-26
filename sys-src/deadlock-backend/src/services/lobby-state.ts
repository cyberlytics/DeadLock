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
