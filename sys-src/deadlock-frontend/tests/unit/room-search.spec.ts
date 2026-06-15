import { describe, it, expect, vi, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'

// ---------- mock socket.io-client ----------
const mockSocket = {
  emit: vi.fn(),
  on: vi.fn(),
  disconnect: vi.fn(),
}
vi.mock('socket.io-client', () => ({ io: vi.fn(() => mockSocket) }))
vi.mock('@/router', () => ({ router: { push: vi.fn() } }))

const { useLobbyStore } = await import('@/stores/lobby')

beforeEach(() => {
  setActivePinia(createPinia())
  vi.clearAllMocks()
})

describe('useLobbyStore – connect() with password', () => {
  it('emits join-lobby with password when provided', () => {
    const store = useLobbyStore()
    store.connect('ABC123', 'Alice', 'secret')

    expect(mockSocket.emit).toHaveBeenCalledWith('join-lobby', {
      lobbyId: 'ABC123',
      playerName: 'Alice',
      password: 'secret',
    })
  })

  it('emits join-lobby without password field when not provided', () => {
    const store = useLobbyStore()
    store.connect('ABC123', 'Alice')

    expect(mockSocket.emit).toHaveBeenCalledWith('join-lobby', {
      lobbyId: 'ABC123',
      playerName: 'Alice',
    })
  })

  it('sets lobbyId even when password is provided', () => {
    const store = useLobbyStore()
    store.connect('XYZ789', 'Bob', 'hunter2')
    expect(store.lobbyId).toBe('XYZ789')
  })
})

describe('useLobbyStore – lobby-error WRONG_PASSWORD', () => {
  it('sets error message on lobby-error event', () => {
    const store = useLobbyStore()
    store.connect('ABC123', 'Alice')

    const handler = mockSocket.on.mock.calls.find(([ev]) => ev === 'lobby-error')?.[1] as (
      (p: { message: string; code?: string }) => void
    ) | undefined
    handler?.({ message: 'Falsches Passwort.', code: 'WRONG_PASSWORD' })

    expect(store.error).toBe('Falsches Passwort.')
  })
})
