import { describe, it, expect, beforeEach, afterEach } from '@jest/globals'
import type { Server, Socket } from 'socket.io'
import jwt from 'jsonwebtoken'
import { registerRankedHandlers } from '../../src/socket/rankedHandler'
import {
  lobbies,
  rankedQueue,
  recentOpponents,
  recordOpponents,
} from '../../src/services/lobby-state'
import { STANDARD_MAPS } from '../../src/services/matchmaking'

const SECRET = process.env.JWT_SECRET ?? 'change-me-in-production'

// Shared broadcast capture + socket registry across all sockets in a test.
function makeWorld() {
  const broadcasts: Array<{ room: string; event: string; data: unknown }> = []
  const registry = new Map<string, Socket>()

  const io = {
    sockets: { sockets: registry },
    to: (room: string) => ({
      emit: (event: string, data?: unknown) => broadcasts.push({ room, event, data }),
    }),
  } as unknown as Server

  function makeSocket(socketId: string, userId: string | null) {
    const emitted: Array<{ event: string; args: unknown[] }> = []
    const handlers: Record<string, (...args: unknown[]) => void> = {}
    const cookie = userId ? `token=${jwt.sign({ userId }, SECRET, { expiresIn: '24h' })}` : ''

    const socket = {
      id: socketId,
      rooms: new Set<string>([socketId]),
      handshake: { headers: cookie ? { cookie } : {} },
      on: (event: string, handler: (...args: unknown[]) => void) => { handlers[event] = handler },
      emit: (event: string, ...args: unknown[]) => { emitted.push({ event, args }) },
      join: (room: string) => { socket.rooms.add(room) },
    } as unknown as Socket

    registry.set(socketId, socket)
    registerRankedHandlers(io, socket)

    return {
      socket,
      emitted,
      trigger: (event: string, payload?: unknown) => handlers[event]?.(payload),
    }
  }

  return { io, broadcasts, makeSocket }
}

beforeEach(() => {
  lobbies.clear()
  rankedQueue.length = 0
  recentOpponents.clear()
})
afterEach(() => {
  lobbies.clear()
  rankedQueue.length = 0
  recentOpponents.clear()
})

describe('registerRankedHandlers — join-ranked-queue', () => {
  it('rejects an unauthenticated player and does not queue them', () => {
    const world = makeWorld()
    const guest = world.makeSocket('s1', null)

    guest.trigger('join-ranked-queue', { playerName: 'Gast' })

    expect(guest.emitted.some(e => e.event === 'ranked-error')).toBe(true)
    expect(rankedQueue).toHaveLength(0)
  })

  it('queues an authenticated player and confirms with ranked-queued', () => {
    const world = makeWorld()
    const p1 = world.makeSocket('s1', 'user-1')

    p1.trigger('join-ranked-queue', { playerName: 'Alice' })

    expect(rankedQueue).toHaveLength(1)
    expect(rankedQueue[0]).toMatchObject({ userId: 'user-1', socketId: 's1', name: 'Alice' })
    expect(p1.emitted.some(e => e.event === 'ranked-queued')).toBe(true)
  })

  it('does not queue the same socket twice', () => {
    const world = makeWorld()
    const p1 = world.makeSocket('s1', 'user-1')

    p1.trigger('join-ranked-queue', { playerName: 'Alice' })
    p1.trigger('join-ranked-queue', { playerName: 'Alice' })

    expect(rankedQueue).toHaveLength(1)
  })

  it('matches two fresh players: creates a lobby and notifies BOTH sockets directly', () => {
    const world = makeWorld()
    const p1 = world.makeSocket('s1', 'user-1')
    const p2 = world.makeSocket('s2', 'user-2')

    p1.trigger('join-ranked-queue', { playerName: 'Alice' })
    p2.trigger('join-ranked-queue', { playerName: 'Bob' })

    expect(rankedQueue).toHaveLength(0)
    expect(lobbies.size).toBe(1)
    const lobbyId = Array.from(lobbies.keys())[0]

    // match-start must be delivered directly to each player's socket — a room
    // broadcast right after join() is unreliable on the polling transport, so
    // we assert per-socket delivery rather than a room broadcast.
    const startA = p1.emitted.find(e => e.event === 'match-start')
    const startB = p2.emitted.find(e => e.event === 'match-start')
    expect(startA).toBeDefined()
    expect(startB).toBeDefined()

    const data = startA!.args[0] as { lobbyId: string; players: Array<{ id: string }>; mapId: string }
    expect(data.lobbyId).toBe(lobbyId)
    expect(data.players.map(p => p.id).sort()).toEqual(['s1', 's2'])
    expect(startB!.args[0]).toEqual(data) // both receive the identical payload

    // ranked auto-assigns a random standard map (same map for both players)
    expect(STANDARD_MAPS).toContain(data.mapId)

    // both sockets still joined the lobby room for the later game relays
    expect(p1.socket.rooms.has(lobbyId)).toBe(true)
    expect(p2.socket.rooms.has(lobbyId)).toBe(true)
  })

  it('records the two matched players as recent opponents', () => {
    const world = makeWorld()
    world.makeSocket('s1', 'user-1').trigger('join-ranked-queue', { playerName: 'A' })
    world.makeSocket('s2', 'user-2').trigger('join-ranked-queue', { playerName: 'B' })

    expect(recentOpponents.get('user-1')).toContain('user-2')
    expect(recentOpponents.get('user-2')).toContain('user-1')
  })

  it('does not immediately rematch two recent opponents (keeps them queued)', () => {
    const world = makeWorld()
    recordOpponents('user-1', 'user-2')

    world.makeSocket('s1', 'user-1').trigger('join-ranked-queue', { playerName: 'A' })
    world.makeSocket('s2', 'user-2').trigger('join-ranked-queue', { playerName: 'B' })

    expect(lobbies.size).toBe(0)
    expect(rankedQueue).toHaveLength(2)
  })
})

describe('registerRankedHandlers — leaving the queue', () => {
  it('removes a player on leave-ranked-queue', () => {
    const world = makeWorld()
    const p1 = world.makeSocket('s1', 'user-1')

    p1.trigger('join-ranked-queue', { playerName: 'A' })
    expect(rankedQueue).toHaveLength(1)

    p1.trigger('leave-ranked-queue')
    expect(rankedQueue).toHaveLength(0)
  })

  it('removes a player from the queue on disconnecting', () => {
    const world = makeWorld()
    const p1 = world.makeSocket('s1', 'user-1')

    p1.trigger('join-ranked-queue', { playerName: 'A' })
    p1.trigger('disconnecting')

    expect(rankedQueue).toHaveLength(0)
  })
})
