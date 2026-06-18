import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createRouter, createMemoryHistory } from 'vue-router'

// ── GameEngine mock ──────────────────────────────────────────────────────────
const mockStart = vi.fn()
const mockDestroy = vi.fn()
const mockInit = vi.fn().mockResolvedValue(undefined)
const mockLoadMap = vi.fn().mockResolvedValue(undefined)

vi.mock('@/game/GameEngine', () => ({
  GameEngine: vi.fn(() => ({
    init: mockInit,
    loadMap: mockLoadMap,
    start: mockStart,
    destroy: mockDestroy,
    selectWeapon: vi.fn(),
  })),
  ROUNDS_TO_WIN: 4,
}))

// ── vue-router mock ──────────────────────────────────────────────────────────
const mockPush = vi.fn()
vi.mock('vue-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('vue-router')>()
  return {
    ...actual,
    useRoute: () => ({ query: { mode: 'local', map: 'cavern' } }),
    useRouter: () => ({ push: mockPush }),
  }
})

// ── lobby store mock ─────────────────────────────────────────────────────────
vi.mock('@/stores/lobby', () => ({
  useLobbyStore: () => ({
    myRole: null,
    waitForGameStart: vi.fn(),
    emitMapSelected: vi.fn(),
    waitForAttackerReplay: vi.fn(),
    waitForDefenderReply: vi.fn(),
    waitForGameOver: vi.fn(),
    onRestartVote: vi.fn(),
    waitForRestart: vi.fn(),
    disconnect: vi.fn(),
    resetGameChannels: vi.fn(),
    onLiveFrame: vi.fn(),
    offLiveFrame: vi.fn(),
    onLiveShot: vi.fn(),
    offLiveShot: vi.fn(),
    emitGameOver: vi.fn(),
    emitAttackerReplay: vi.fn(),
    emitLiveFrame: vi.fn(),
    emitLiveShot: vi.fn(),
    emitRestartVote: vi.fn(),
    lobbyId: null,
    players: [],
    error: null,
    matchStarted: false,
    setReady: vi.fn(),
    connect: vi.fn(),
    clearError: vi.fn(),
  }),
}))

import GameView from '../../src/views/GameView.vue'

const router = createRouter({
  history: createMemoryHistory(),
  routes: [
    { path: '/', component: { template: '<div />' } },
    { path: '/game', component: GameView },
  ],
})

beforeEach(() => {
  setActivePinia(createPinia())
  vi.clearAllMocks()
  vi.restoreAllMocks()
})

describe('GameView local mode — match submission', () => {
  it('submits a match to the backend when the attacker wins a local game', async () => {
    mockStart.mockImplementation((_onProgress: unknown, onMainMenu: (winner: string, rounds: number) => void) => {
      onMainMenu('attacker', 4)
    })

    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve({}) })
    vi.stubGlobal('fetch', fetchMock)

    mount(GameView, { global: { plugins: [createPinia(), router] } })
    await flushPromises()

    const postCall = fetchMock.mock.calls.find((c) => c[0] === '/api/matches')
    expect(postCall).toBeDefined()
    const body = JSON.parse(postCall![1].body)
    expect(body.mode).toBe('local')
    expect(body.result).toBe('win')
    expect(body.map_id).toBe('cavern')
  })

  it('submits result "loss" when the defender wins a local game', async () => {
    mockStart.mockImplementation((_onProgress: unknown, onMainMenu: (winner: string, rounds: number) => void) => {
      onMainMenu('defender', 2)
    })

    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve({}) })
    vi.stubGlobal('fetch', fetchMock)

    mount(GameView, { global: { plugins: [createPinia(), router] } })
    await flushPromises()

    const postCall = fetchMock.mock.calls.find((c) => c[0] === '/api/matches')
    expect(postCall).toBeDefined()
    const body = JSON.parse(postCall![1].body)
    expect(body.result).toBe('loss')
  })

  it('navigates to "/" after the match is submitted', async () => {
    mockStart.mockImplementation((_onProgress: unknown, onMainMenu: (winner: string, rounds: number) => void) => {
      onMainMenu('attacker', 4)
    })
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve({}) }))

    mount(GameView, { global: { plugins: [createPinia(), router] } })
    await flushPromises()

    expect(mockPush).toHaveBeenCalledWith('/')
  })
})

describe('GameView local mode — phase indicator', () => {
  it('shows the current phase and switches to the defender label', async () => {
    let onHud: ((s: { phase: string }) => void) | undefined
    mockStart.mockImplementation((
      _onProgress: unknown,
      _onMainMenu: unknown,
      hud: (s: { phase: string }) => void,
    ) => {
      onHud = hud
    })

    const wrapper = mount(GameView, { global: { plugins: [createPinia(), router] } })
    await flushPromises()

    onHud!({ phase: 'attacker' })
    await flushPromises()
    expect(wrapper.text()).toContain('Angreifer')

    onHud!({ phase: 'defender' })
    await flushPromises()
    expect(wrapper.text()).toContain('Verteidiger')
  })
})
