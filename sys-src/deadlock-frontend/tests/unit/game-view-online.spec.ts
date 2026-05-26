import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'

// ---------- vue-router mock ----------
const mockQuery = { mode: 'online', lobby: 'ABC123' }
vi.mock('vue-router', () => ({
  useRoute: () => ({ query: mockQuery }),
  useRouter: () => ({ push: vi.fn() }),
}))

// ---------- lobby store mock ----------
const mockWaitForGameStart = vi.fn()
const mockEmitMapSelected = vi.fn()
const mockEmitAttackerReplay = vi.fn()
const mockEmitDefenderReplay = vi.fn()
const mockEmitGameOver = vi.fn()
const mockWaitForAttackerReplay = vi.fn()
const mockWaitForDefenderReply = vi.fn()
const mockWaitForGameOver = vi.fn()
let mockMyRole: 'attacker' | 'defender' | null = null

vi.mock('@/stores/lobby', () => ({
  useLobbyStore: () => ({
    get myRole() { return mockMyRole },
    waitForGameStart: mockWaitForGameStart,
    emitMapSelected: mockEmitMapSelected,
    waitForAttackerReplay: mockWaitForAttackerReplay,
    emitAttackerReplay: mockEmitAttackerReplay,
    waitForDefenderReply: mockWaitForDefenderReply,
    emitDefenderReplay: mockEmitDefenderReplay,
    waitForGameOver: mockWaitForGameOver,
    emitGameOver: mockEmitGameOver,
  }),
}))

// ---------- GameEngine mock ----------
const mockInit = vi.fn().mockResolvedValue(undefined)
const mockLoadMap = vi.fn().mockResolvedValue(undefined)
const mockRunAttackerRound = vi.fn()
const mockRunDefenderRound = vi.fn()
const mockDestroy = vi.fn()

vi.mock('@/game/GameEngine', () => ({
  ROUNDS_TO_WIN: 4,
  GameEngine: vi.fn().mockImplementation(() => ({
    init: mockInit,
    loadMap: mockLoadMap,
    runAttackerRound: mockRunAttackerRound,
    runDefenderRound: mockRunDefenderRound,
    destroy: mockDestroy,
    start: vi.fn(),
  })),
}))

// ---------- child component stubs ----------
vi.mock('@/components/MapSelection.vue', () => ({
  default: { name: 'MapSelection', template: '<div class="map-selection"><button @click="$emit(\'confirm\', \'flatland\')">confirm</button></div>', emits: ['confirm', 'cancel'] },
}))
vi.mock('@/components/RoundProgressHUD.vue', () => ({
  default: { name: 'RoundProgressHUD', template: '<div />', props: ['roundsCompleted', 'totalRounds'] },
}))

const { default: GameView } = await import('@/views/GameView.vue')

beforeEach(() => {
  setActivePinia(createPinia())
  vi.clearAllMocks()
  mockMyRole = null
  mockQuery.mode = 'online'
  mockQuery.lobby = 'ABC123'
})

describe('GameView online mode – attacker role', () => {
  it('shows MapSelection when role is attacker', async () => {
    mockMyRole = 'attacker'
    const wrapper = mount(GameView, { attachTo: document.body })
    await flushPromises()
    expect(wrapper.find('.map-selection').exists()).toBe(true)
    wrapper.unmount()
  })

  it('emits map-selected and calls waitForGameStart when attacker confirms map', async () => {
    mockMyRole = 'attacker'
    const wrapper = mount(GameView, { attachTo: document.body })
    await flushPromises()
    await wrapper.find('.map-selection button').trigger('click')
    await flushPromises()
    expect(mockEmitMapSelected).toHaveBeenCalledWith('flatland')
    expect(mockWaitForGameStart).toHaveBeenCalled()
    wrapper.unmount()
  })

  it('registers waitForGameOver callback on mount', async () => {
    mockMyRole = 'attacker'
    const wrapper = mount(GameView, { attachTo: document.body })
    await flushPromises()
    expect(mockWaitForGameOver).toHaveBeenCalled()
    wrapper.unmount()
  })
})

describe('GameView online mode – defender role', () => {
  it('does NOT show MapSelection when role is defender', async () => {
    mockMyRole = 'defender'
    const wrapper = mount(GameView, { attachTo: document.body })
    await flushPromises()
    expect(wrapper.find('.map-selection').exists()).toBe(false)
    wrapper.unmount()
  })

  it('calls waitForGameStart immediately when role is defender', async () => {
    mockMyRole = 'defender'
    mount(GameView, { attachTo: document.body })
    await flushPromises()
    expect(mockWaitForGameStart).toHaveBeenCalled()
  })

  it('starts defender round loop after game:start fires', async () => {
    mockMyRole = 'defender'
    mockWaitForGameStart.mockImplementation((cb: (mapId: string) => void) => cb('flatland'))
    const wrapper = mount(GameView, { attachTo: document.body })
    await flushPromises()
    expect(mockLoadMap).toHaveBeenCalledWith('flatland')
    expect(mockWaitForAttackerReplay).toHaveBeenCalled()
    wrapper.unmount()
  })
})
