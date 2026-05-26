import { describe, it, expect, vi, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'

// ---------- mock socket.io-client ----------
const mockSocket = {
  emit: vi.fn(),
  on: vi.fn(),
  disconnect: vi.fn(),
}
vi.mock('socket.io-client', () => ({ io: vi.fn(() => mockSocket) }))

// ---------- mock vue-router (used inside the store) ----------
const mockPush = vi.fn()
vi.mock('@/router', () => ({ router: { push: mockPush } }))

// Helper: capture event handlers registered via socket.on and trigger them
function getHandler(event: string): ((...args: unknown[]) => void) | undefined {
  const call = mockSocket.on.mock.calls.find(([ev]) => ev === event)
  return call?.[1] as ((...args: unknown[]) => void) | undefined
}

// Import store AFTER mocks are in place
const { useLobbyStore } = await import('@/stores/lobby')

beforeEach(() => {
  setActivePinia(createPinia())
  vi.clearAllMocks()
})

describe('useLobbyStore – connect()', () => {
  it('emits join-lobby with lobbyId and playerName', () => {
    const store = useLobbyStore()
    store.connect('ABC123', 'Alice')

    expect(mockSocket.emit).toHaveBeenCalledWith('join-lobby', {
      lobbyId: 'ABC123',
      playerName: 'Alice',
    })
  })

  it('sets lobbyId ref', () => {
    const store = useLobbyStore()
    store.connect('XYZ789', 'Bob')
    expect(store.lobbyId).toBe('XYZ789')
  })
})

describe('useLobbyStore – setReady()', () => {
  it('emits player-ready with the current lobbyId', () => {
    const store = useLobbyStore()
    store.connect('ABC123', 'Alice')
    vi.clearAllMocks()
    store.setReady()

    expect(mockSocket.emit).toHaveBeenCalledWith('player-ready', { lobbyId: 'ABC123' })
  })
})

describe('useLobbyStore – disconnect()', () => {
  it('calls socket.disconnect and resets state', () => {
    const store = useLobbyStore()
    store.connect('ABC123', 'Alice')
    store.disconnect()

    expect(mockSocket.disconnect).toHaveBeenCalled()
    expect(store.lobbyId).toBeNull()
    expect(store.players).toEqual([])
  })

  it('clears error on disconnect', () => {
    const store = useLobbyStore()
    store.connect('ABC123', 'Alice')
    // Simulate lobby-full error
    const onFull = getHandler('lobby-full')
    onFull?.()
    expect(store.error).not.toBeNull()

    store.disconnect()
    expect(store.error).toBeNull()
  })
})

describe('useLobbyStore – lobby-update event', () => {
  it('updates the players ref reactively', () => {
    const store = useLobbyStore()
    store.connect('ABC123', 'Alice')

    const onUpdate = getHandler('lobby-update')
    const newPlayers = [{ id: 's-1', name: 'Alice', status: 'connected' }]
    onUpdate?.(newPlayers)

    expect(store.players).toEqual(newPlayers)
  })
})

describe('useLobbyStore – lobby-full event', () => {
  it('sets a non-null error message', () => {
    const store = useLobbyStore()
    store.connect('ABC123', 'Alice')

    const onFull = getHandler('lobby-full')
    onFull?.()

    expect(store.error).not.toBeNull()
    expect(typeof store.error).toBe('string')
  })
})

describe('useLobbyStore – lobby-error event', () => {
  it('sets error from payload message', () => {
    const store = useLobbyStore()
    store.connect('ABC123', 'Alice')

    const onError = getHandler('lobby-error')
    onError?.({ message: 'Lobby nicht gefunden.' })

    expect(store.error).toBe('Lobby nicht gefunden.')
  })
})

describe('useLobbyStore – opponent-disconnected event', () => {
  it('sets a non-null error message', () => {
    const store = useLobbyStore()
    store.connect('ABC123', 'Alice')

    const onDisconnected = getHandler('opponent-disconnected')
    onDisconnected?.()

    expect(store.error).not.toBeNull()
  })
})

describe('useLobbyStore – match-start event', () => {
  it('sets matchStarted to true', () => {
    const store = useLobbyStore()
    store.connect('ABC123', 'Alice')

    const onMatchStart = getHandler('match-start')
    onMatchStart?.({ lobbyId: 'ABC123', players: [] })

    expect(store.matchStarted).toBe(true)
  })

  it('navigates to game route on match-start', () => {
    const store = useLobbyStore()
    store.connect('ABC123', 'Alice')

    const onMatchStart = getHandler('match-start')
    onMatchStart?.({ lobbyId: 'ABC123', players: [] })

    expect(mockPush).toHaveBeenCalledWith(expect.stringContaining('/game'))
  })
})
