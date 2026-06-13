import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'

// ---------- mock socket.io-client (required by lobby store) ----------
const mockSocket = { emit: vi.fn(), on: vi.fn(), disconnect: vi.fn() }
vi.mock('socket.io-client', () => ({ io: vi.fn(() => mockSocket) }))

// ---------- mock internal router (used by lobby store on match-start) ----------
vi.mock('@/router', () => ({ router: { push: vi.fn() } }))

// ---------- mock vue-router (used by the component) ----------
vi.mock('vue-router', () => ({
  RouterLink: { template: '<a><slot /></a>' },
  useRouter: vi.fn(() => ({ push: vi.fn() })),
}))

// ---------- mock auth store ----------
vi.mock('@/stores/auth', () => ({
  useAuthStore: vi.fn(() => ({
    isLoggedIn: vi.fn(() => false),
    logout: vi.fn(),
    fetchMe: vi.fn().mockResolvedValue(undefined),
    user: null,
  })),
}))

// ---------- mock sound manager ----------
const mockPlay = vi.fn()
vi.mock('@/utils/sound-manager', () => ({
  soundManager: {
    play: mockPlay,
    preload: vi.fn(),
    playMusic: vi.fn(),
    fadeOutMusic: vi.fn(),
    stopMusic: vi.fn(),
    resumeContext: vi.fn(),
    setSfxVolume: vi.fn(),
    setMusicVolume: vi.fn(),
    setMuted: vi.fn(),
    setMusicMuted: vi.fn(),
    setMusicEnabled: vi.fn(),
    isMuted: vi.fn(() => false),
  },
}))

const { useLobbyStore } = await import('@/stores/lobby')
const MainMenuView = (await import('@/views/MainMenuView.vue')).default

beforeEach(() => {
  setActivePinia(createPinia())
  vi.clearAllMocks()
})

describe('MainMenuView — lobbyJoin sound', () => {
  it('does NOT play lobbyJoin sound when the first player enters (own join)', async () => {
    mount(MainMenuView)
    await flushPromises()

    const store = useLobbyStore()
    // Simulate server responding with own player only (0 → 1)
    store.players = [{ id: 'me', name: 'Julian', status: 'connected' }]
    await flushPromises()

    expect(mockPlay).not.toHaveBeenCalledWith('lobbyJoin')
  })

  it('plays lobbyJoin sound when a second player joins (n=2)', async () => {
    mount(MainMenuView)
    await flushPromises()

    const store = useLobbyStore()
    // First: own player
    store.players = [{ id: 'me', name: 'Julian', status: 'connected' }]
    await flushPromises()
    mockPlay.mockClear()

    // Second: opponent joins
    store.players = [
      { id: 'me', name: 'Julian', status: 'connected' },
      { id: 'opp', name: 'Oli', status: 'connected' },
    ]
    await flushPromises()

    expect(mockPlay).toHaveBeenCalledWith('lobbyJoin')
  })
})
