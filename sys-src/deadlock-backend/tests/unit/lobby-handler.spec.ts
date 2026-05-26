import { describe, it, expect, beforeEach, jest } from '@jest/globals'
import type { Server, Socket } from 'socket.io'
import { registerLobbyHandlers } from '../../src/socket/lobbyHandler'
import { lobbies } from '../../src/services/lobby-state'

const LOBBY_ID = 'ABCD12'

// Builds lightweight socket/io test doubles that capture emitted events
function makeTestDoubles(socketId = 'socket-1') {
  const socketEmitted: Array<{ event: string; args: unknown[] }> = []
  const broadcasts: Array<{ room: string; event: string; data: unknown }> = []
  const handlers: Record<string, (...args: unknown[]) => void> = {}

  const socket = {
    id: socketId,
    rooms: new Set<string>([socketId]),
    on: (event: string, handler: (...args: unknown[]) => void) => {
      handlers[event] = handler
    },
    emit: (event: string, ...args: unknown[]) => {
      socketEmitted.push({ event, args })
    },
    join: (room: string) => {
      socket.rooms.add(room)
    },
  } as unknown as Socket

  const io = {
    to: (room: string) => ({
      emit: (event: string, data?: unknown) => {
        broadcasts.push({ room, event, data })
      },
    }),
  } as unknown as Server

  registerLobbyHandlers(io, socket)

  function trigger(event: string, payload?: unknown) {
    handlers[event]?.(payload)
  }

  return { socket, io, socketEmitted, broadcasts, handlers, trigger }
}

beforeEach(() => {
  lobbies.clear()
  lobbies.set(LOBBY_ID, { players: [], matchStarted: false })
})
afterEach(() => lobbies.clear())

describe('join-lobby', () => {
  it('adds the player to the lobby and broadcasts lobby-update', () => {
    const { trigger, broadcasts } = makeTestDoubles()
    trigger('join-lobby', { lobbyId: LOBBY_ID, playerName: 'Alice' })

    expect(lobbies.get(LOBBY_ID)!.players).toHaveLength(1)
    expect(broadcasts.some(b => b.event === 'lobby-update')).toBe(true)
  })

  it('emits lobby-error for invalid code format', () => {
    const { trigger, socketEmitted } = makeTestDoubles()
    trigger('join-lobby', { lobbyId: 'bad-code', playerName: 'Alice' })

    expect(socketEmitted.some(e => e.event === 'lobby-error')).toBe(true)
    expect(lobbies.get(LOBBY_ID)!.players).toHaveLength(0)
  })

  it('emits lobby-error when lobby does not exist', () => {
    const { trigger, socketEmitted } = makeTestDoubles()
    trigger('join-lobby', { lobbyId: 'ZZZ999', playerName: 'Alice' })

    expect(socketEmitted.some(e => e.event === 'lobby-error')).toBe(true)
  })

  it('emits lobby-full when lobby already has 2 players', () => {
    lobbies.set(LOBBY_ID, {
      players: [
        { id: 's-1', name: 'Alice', status: 'connected' },
        { id: 's-2', name: 'Bob', status: 'connected' },
      ],
      matchStarted: false,
    })
    const { trigger, socketEmitted } = makeTestDoubles('s-3')
    trigger('join-lobby', { lobbyId: LOBBY_ID, playerName: 'Carol' })

    expect(socketEmitted.some(e => e.event === 'lobby-full')).toBe(true)
    expect(lobbies.get(LOBBY_ID)!.players).toHaveLength(2)
  })

  it('ignores duplicate joins from the same socket', () => {
    const { trigger } = makeTestDoubles('s-1')
    trigger('join-lobby', { lobbyId: LOBBY_ID, playerName: 'Alice' })
    trigger('join-lobby', { lobbyId: LOBBY_ID, playerName: 'Alice' })

    expect(lobbies.get(LOBBY_ID)!.players).toHaveLength(1)
  })
})

describe('player-ready', () => {
  it('marks the player as ready and broadcasts lobby-update', () => {
    const { trigger, broadcasts } = makeTestDoubles('s-1')
    trigger('join-lobby', { lobbyId: LOBBY_ID, playerName: 'Alice' })
    trigger('player-ready', { lobbyId: LOBBY_ID })

    const player = lobbies.get(LOBBY_ID)!.players.find(p => p.id === 's-1')
    expect(player?.status).toBe('ready')
    expect(broadcasts.some(b => b.event === 'lobby-update')).toBe(true)
  })

  it('does not trigger match-start with only one player ready', () => {
    const { trigger, broadcasts } = makeTestDoubles('s-1')
    trigger('join-lobby', { lobbyId: LOBBY_ID, playerName: 'Alice' })
    trigger('player-ready', { lobbyId: LOBBY_ID })

    expect(broadcasts.some(b => b.event === 'match-start')).toBe(false)
  })

  it('triggers match-start when both players are ready', () => {
    const doubles1 = makeTestDoubles('s-1')
    const doubles2 = makeTestDoubles('s-2')

    doubles1.trigger('join-lobby', { lobbyId: LOBBY_ID, playerName: 'Alice' })
    doubles2.trigger('join-lobby', { lobbyId: LOBBY_ID, playerName: 'Bob' })
    doubles1.trigger('player-ready', { lobbyId: LOBBY_ID })
    doubles2.trigger('player-ready', { lobbyId: LOBBY_ID })

    const allBroadcasts = [...doubles1.broadcasts, ...doubles2.broadcasts]
    const matchStart = allBroadcasts.find(b => b.event === 'match-start')
    expect(matchStart).toBeDefined()
  })

  it('match-start payload includes lobbyId and players', () => {
    const doubles1 = makeTestDoubles('s-1')
    const doubles2 = makeTestDoubles('s-2')

    doubles1.trigger('join-lobby', { lobbyId: LOBBY_ID, playerName: 'Alice' })
    doubles2.trigger('join-lobby', { lobbyId: LOBBY_ID, playerName: 'Bob' })
    doubles1.trigger('player-ready', { lobbyId: LOBBY_ID })
    doubles2.trigger('player-ready', { lobbyId: LOBBY_ID })

    const allBroadcasts = [...doubles1.broadcasts, ...doubles2.broadcasts]
    const matchStart = allBroadcasts.find(b => b.event === 'match-start')
    const payload = matchStart?.data as { lobbyId: string; players: unknown[] }
    expect(payload?.lobbyId).toBe(LOBBY_ID)
    expect(payload?.players).toHaveLength(2)
  })

  it('does not emit match-start a second time (idempotent)', () => {
    const doubles1 = makeTestDoubles('s-1')
    const doubles2 = makeTestDoubles('s-2')

    doubles1.trigger('join-lobby', { lobbyId: LOBBY_ID, playerName: 'Alice' })
    doubles2.trigger('join-lobby', { lobbyId: LOBBY_ID, playerName: 'Bob' })
    doubles1.trigger('player-ready', { lobbyId: LOBBY_ID })
    doubles2.trigger('player-ready', { lobbyId: LOBBY_ID })
    // Fire player-ready again
    doubles1.trigger('player-ready', { lobbyId: LOBBY_ID })

    const allBroadcasts = [...doubles1.broadcasts, ...doubles2.broadcasts]
    const matchStarts = allBroadcasts.filter(b => b.event === 'match-start')
    expect(matchStarts).toHaveLength(1)
  })

  it('silently ignores player-ready for unknown lobby', () => {
    const { trigger, broadcasts } = makeTestDoubles('s-1')
    expect(() =>
      trigger('player-ready', { lobbyId: 'XXXXXX' }),
    ).not.toThrow()
    expect(broadcasts.some(b => b.event === 'match-start')).toBe(false)
  })
})

describe('disconnecting', () => {
  it('registers a disconnecting handler', () => {
    const { handlers } = makeTestDoubles()
    expect(typeof handlers['disconnecting']).toBe('function')
  })
})
