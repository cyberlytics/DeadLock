import { describe, it, expect, beforeEach } from '@jest/globals'
import { createHash } from 'crypto'
import type { Server, Socket } from 'socket.io'
import { registerLobbyHandlers } from '../../src/socket/lobbyHandler'
import { lobbies, restartVotes } from '../../src/services/lobby-state'

const LOBBY_ID = 'ABCD12'

// Builds lightweight socket/io test doubles that capture emitted events.
// broadcasts: from io.to(room).emit (goes to all in room including sender)
// relays: from socket.to(room).emit (goes to all in room EXCLUDING sender)
function makeTestDoubles(socketId = 'socket-1') {
  const socketEmitted: Array<{ event: string; args: unknown[] }> = []
  const broadcasts: Array<{ room: string; event: string; data: unknown }> = []
  const relays: Array<{ room: string; event: string; data: unknown }> = []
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
    // socket.to(room) — excludes sender; used for relay events
    to: (room: string) => ({
      emit: (event: string, data?: unknown) => {
        relays.push({ room, event, data })
      },
    }),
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

  return { socket, io, socketEmitted, broadcasts, relays, handlers, trigger }
}

beforeEach(() => {
  lobbies.clear()
  lobbies.set(LOBBY_ID, { players: [], matchStarted: false, name: 'Test Room', isPrivate: false })
  restartVotes.clear()
})
afterEach(() => { lobbies.clear(); restartVotes.clear() })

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

describe('join-lobby — password protection', () => {
  const PRIVATE_ID = 'PRIV99'

  beforeEach(() => {
    lobbies.set(PRIVATE_ID, {
      players: [],
      matchStarted: false,
      name: 'Secret Room',
      isPrivate: true,
      password: createHash('sha256').update('secret123').digest('hex'),
    })
  })
  afterEach(() => { lobbies.delete(PRIVATE_ID) })

  it('allows joining a private lobby with the correct password', () => {
    const { trigger, broadcasts } = makeTestDoubles()
    trigger('join-lobby', { lobbyId: PRIVATE_ID, playerName: 'Alice', password: 'secret123' })

    expect(lobbies.get(PRIVATE_ID)!.players).toHaveLength(1)
    expect(broadcasts.some(b => b.event === 'lobby-update')).toBe(true)
  })

  it('emits lobby-error with code WRONG_PASSWORD when password is incorrect', () => {
    const { trigger, socketEmitted } = makeTestDoubles()
    trigger('join-lobby', { lobbyId: PRIVATE_ID, playerName: 'Alice', password: 'wrongpass' })

    const err = socketEmitted.find(e => e.event === 'lobby-error')
    expect(err).toBeDefined()
    expect((err?.args[0] as { code?: string })?.code).toBe('WRONG_PASSWORD')
    expect(lobbies.get(PRIVATE_ID)!.players).toHaveLength(0)
  })

  it('emits lobby-error with code WRONG_PASSWORD when no password is provided for a private lobby', () => {
    const { trigger, socketEmitted } = makeTestDoubles()
    trigger('join-lobby', { lobbyId: PRIVATE_ID, playerName: 'Alice' })

    const err = socketEmitted.find(e => e.event === 'lobby-error')
    expect(err).toBeDefined()
    expect((err?.args[0] as { code?: string })?.code).toBe('WRONG_PASSWORD')
  })

  it('allows joining a public lobby without a password', () => {
    const { trigger, broadcasts } = makeTestDoubles()
    trigger('join-lobby', { lobbyId: LOBBY_ID, playerName: 'Alice' })

    expect(lobbies.get(LOBBY_ID)!.players).toHaveLength(1)
    expect(broadcasts.some(b => b.event === 'lobby-update')).toBe(true)
  })
})

describe('disconnecting', () => {
  it('registers a disconnecting handler', () => {
    const { handlers } = makeTestDoubles()
    expect(typeof handlers['disconnecting']).toBe('function')
  })

  it('removes the disconnecting player immediately from a pre-match lobby', () => {
    lobbies.set(LOBBY_ID, {
      players: [
        { id: 's-creator', name: 'Alice', status: 'connected' },
        { id: 's-joiner', name: 'Bob', status: 'connected' },
      ],
      matchStarted: false,
      name: 'Test Room',
      isPrivate: false,
    })
    const { trigger, socket } = makeTestDoubles('s-joiner')
    ;(socket.rooms as Set<string>).add(LOBBY_ID)
    trigger('disconnecting')

    expect(lobbies.get(LOBBY_ID)!.players.map(p => p.id)).toEqual(['s-creator'])
  })

  it('broadcasts lobby-update to the remaining player on pre-match disconnect', () => {
    lobbies.set(LOBBY_ID, {
      players: [
        { id: 's-creator', name: 'Alice', status: 'connected' },
        { id: 's-joiner', name: 'Bob', status: 'connected' },
      ],
      matchStarted: false,
      name: 'Test Room',
      isPrivate: false,
    })
    const { trigger, socket, broadcasts } = makeTestDoubles('s-joiner')
    ;(socket.rooms as Set<string>).add(LOBBY_ID)
    trigger('disconnecting')

    const update = broadcasts.find(b => b.event === 'lobby-update' && b.room === LOBBY_ID)
    expect(update).toBeDefined()
    expect((update?.data as Array<{ id: string }>).map(p => p.id)).toEqual(['s-creator'])
  })

  it('keeps the lobby alive when one of two pre-match players leaves', () => {
    lobbies.set(LOBBY_ID, {
      players: [
        { id: 's-creator', name: 'Alice', status: 'connected' },
        { id: 's-joiner', name: 'Bob', status: 'connected' },
      ],
      matchStarted: false,
      name: 'Test Room',
      isPrivate: false,
    })
    const { trigger, socket } = makeTestDoubles('s-joiner')
    ;(socket.rooms as Set<string>).add(LOBBY_ID)
    trigger('disconnecting')

    expect(lobbies.has(LOBBY_ID)).toBe(true)
  })

  it('deletes the lobby when the last pre-match player leaves', () => {
    lobbies.set(LOBBY_ID, {
      players: [{ id: 's-only', name: 'Alice', status: 'connected' }],
      matchStarted: false,
      name: 'Test Room',
      isPrivate: false,
    })
    const { trigger, socket } = makeTestDoubles('s-only')
    ;(socket.rooms as Set<string>).add(LOBBY_ID)
    trigger('disconnecting')

    expect(lobbies.has(LOBBY_ID)).toBe(false)
  })
})

describe('game:map-selected', () => {
  it('broadcasts game:start with mapId to the whole room (including sender)', () => {
    const { trigger, broadcasts, socket } = makeTestDoubles('s-1')
    ;(socket.rooms as Set<string>).add(LOBBY_ID)
    trigger('game:map-selected', { lobbyId: LOBBY_ID, mapId: 'flatland' })

    const gameStart = broadcasts.find(b => b.event === 'game:start')
    expect(gameStart).toBeDefined()
    expect((gameStart?.data as { mapId: string })?.mapId).toBe('flatland')
  })
})

describe('game:attacker-replay', () => {
  it('relays game:attacker-replay to the room (excluding sender)', () => {
    const { trigger, relays, socket } = makeTestDoubles('s-1')
    ;(socket.rooms as Set<string>).add(LOBBY_ID)
    const fakeReplay = { frames: [], mapId: 'flatland', duration: 5000 }
    trigger('game:attacker-replay', { lobbyId: LOBBY_ID, replay: fakeReplay, roundsCompleted: 2 })

    const relayed = relays.find(r => r.event === 'game:attacker-replay')
    expect(relayed).toBeDefined()
    expect((relayed?.data as { replay: unknown })?.replay).toEqual(fakeReplay)
  })

  it('relays roundsCompleted alongside the replay so the defender can sync its HUD', () => {
    const { trigger, relays, socket } = makeTestDoubles('s-1')
    ;(socket.rooms as Set<string>).add(LOBBY_ID)
    const fakeReplay = { frames: [], mapId: 'flatland', duration: 5000 }
    trigger('game:attacker-replay', { lobbyId: LOBBY_ID, replay: fakeReplay, roundsCompleted: 3 })

    const relayed = relays.find(r => r.event === 'game:attacker-replay')
    expect((relayed?.data as { roundsCompleted: number })?.roundsCompleted).toBe(3)
  })
})

describe('game:defender-replay', () => {
  it('relays game:defender-replay to the room (excluding sender)', () => {
    const { trigger, relays, socket } = makeTestDoubles('s-1')
    ;(socket.rooms as Set<string>).add(LOBBY_ID)
    const fakeDefReplay = { frames: [], arrows: [], mapId: 'flatland', duration: 8000 }
    trigger('game:defender-replay', { lobbyId: LOBBY_ID, defReplay: fakeDefReplay, defenderWon: true })

    const relayed = relays.find(r => r.event === 'game:defender-replay')
    expect(relayed).toBeDefined()
    const data = relayed?.data as { defReplay: unknown; defenderWon: boolean }
    expect(data?.defReplay).toEqual(fakeDefReplay)
    expect(data?.defenderWon).toBe(true)
  })
})

describe('game:over', () => {
  it('relays game:over to the room (excluding sender)', () => {
    const { trigger, relays, socket } = makeTestDoubles('s-1')
    ;(socket.rooms as Set<string>).add(LOBBY_ID)
    trigger('game:over', { lobbyId: LOBBY_ID, winner: 'attacker' })

    const relayed = relays.find(r => r.event === 'game:over')
    expect(relayed).toBeDefined()
    expect((relayed?.data as { winner: string })?.winner).toBe('attacker')
  })
})

describe('game:live-frame', () => {
  it('relays game:live-frame to the room (excluding sender)', () => {
    const { trigger, relays, socket } = makeTestDoubles('s-1')
    ;(socket.rooms as Set<string>).add(LOBBY_ID)
    const frame = { x: 100, y: 200, facing: 1 }
    trigger('game:live-frame', { lobbyId: LOBBY_ID, frame })

    const relayed = relays.find(r => r.event === 'game:live-frame')
    expect(relayed).toBeDefined()
    expect((relayed?.data as { frame: unknown })?.frame).toEqual(frame)
  })
})

describe('game:live-shot', () => {
  it('relays game:live-shot to the room (excluding sender)', () => {
    const { trigger, relays, socket } = makeTestDoubles('s-1')
    ;(socket.rooms as Set<string>).add(LOBBY_ID)
    const shot = { startX: 10, startY: 20, vx: 300, vy: 0 }
    trigger('game:live-shot', { lobbyId: LOBBY_ID, shot })

    const relayed = relays.find(r => r.event === 'game:live-shot')
    expect(relayed).toBeDefined()
    expect((relayed?.data as { shot: unknown })?.shot).toEqual(shot)
  })
})

describe('game:restart-vote', () => {
  it('relays game:restart-vote to the room (excluding sender)', () => {
    const { trigger, relays, socket } = makeTestDoubles('s-1')
    ;(socket.rooms as Set<string>).add(LOBBY_ID)
    trigger('game:restart-vote', { lobbyId: LOBBY_ID })

    expect(relays.some(r => r.event === 'game:restart-vote')).toBe(true)
  })

  it('does not broadcast game:restart when only one player has voted', () => {
    const { trigger, broadcasts, socket } = makeTestDoubles('s-1')
    ;(socket.rooms as Set<string>).add(LOBBY_ID)
    trigger('game:restart-vote', { lobbyId: LOBBY_ID })

    expect(broadcasts.some(b => b.event === 'game:restart')).toBe(false)
  })

  it('broadcasts game:restart to the whole room when both players have voted', () => {
    const doubles1 = makeTestDoubles('s-1')
    const doubles2 = makeTestDoubles('s-2')
    ;(doubles1.socket.rooms as Set<string>).add(LOBBY_ID)
    ;(doubles2.socket.rooms as Set<string>).add(LOBBY_ID)

    doubles1.trigger('game:restart-vote', { lobbyId: LOBBY_ID })
    doubles2.trigger('game:restart-vote', { lobbyId: LOBBY_ID })

    const allBroadcasts = [...doubles1.broadcasts, ...doubles2.broadcasts]
    expect(allBroadcasts.some(b => b.event === 'game:restart')).toBe(true)
  })

  it('clears the vote set after game:restart is broadcast', () => {
    const doubles1 = makeTestDoubles('s-1')
    const doubles2 = makeTestDoubles('s-2')
    ;(doubles1.socket.rooms as Set<string>).add(LOBBY_ID)
    ;(doubles2.socket.rooms as Set<string>).add(LOBBY_ID)

    doubles1.trigger('game:restart-vote', { lobbyId: LOBBY_ID })
    doubles2.trigger('game:restart-vote', { lobbyId: LOBBY_ID })

    expect(restartVotes.has(LOBBY_ID)).toBe(false)
  })
})
