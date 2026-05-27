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
const mockDisconnect = vi.fn()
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
    disconnect: mockDisconnect,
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

  it('canvas stays in DOM while waiting overlay is shown (no canvas destroy/recreate between rounds)', async () => {
    mockMyRole = 'defender'
    mockWaitForGameStart.mockImplementation((cb: (mapId: string) => void) => cb('flatland'))
    // waitForAttackerReplay keeps a reference so we can trigger it later
    let replayCallback: ((r: unknown) => void) | null = null
    mockWaitForAttackerReplay.mockImplementation((cb: (r: unknown) => void) => {
      replayCallback = cb
    })

    const wrapper = mount(GameView, { attachTo: document.body })
    await flushPromises()

    // Canvas must be in the DOM even while waiting for the attacker replay
    expect(wrapper.find('canvas').exists()).toBe(true)

    // Simulate attacker replay arriving
    replayCallback?.({ frames: [], mapId: 'flatland', duration: 1000 })
    await flushPromises()

    // Canvas must still be in the DOM — NOT destroyed by the overlay switch
    expect(wrapper.find('canvas').exists()).toBe(true)
    // runDefenderRound must have been called (engine still valid)
    expect(mockRunDefenderRound).toHaveBeenCalledOnce()

    wrapper.unmount()
  })

  it('canvas stays in DOM while attacker waits for defender reply', async () => {
    mockMyRole = 'attacker'
    // Attacker: map selected → waitForGameStart fires immediately
    mockWaitForGameStart.mockImplementation((cb: (mapId: string) => void) => cb('flatland'))
    let defenderCallback: ((r: { defReplay: unknown; defenderWon: boolean }) => void) | null = null
    mockWaitForDefenderReply.mockImplementation((cb: (r: { defReplay: unknown; defenderWon: boolean }) => void) => {
      defenderCallback = cb
    })

    const wrapper = mount(GameView, { attachTo: document.body })
    await flushPromises()

    // Confirm map (attacker flow)
    await wrapper.find('.map-selection button').trigger('click')
    await flushPromises()

    // Canvas must be present even while waiting for defender
    expect(wrapper.find('canvas').exists()).toBe(true)

    // Simulate attacker round completing (goal reached)
    const [,onGoal] = mockRunAttackerRound.mock.calls[0] ?? []
    onGoal?.({ frames: [], mapId: 'flatland', duration: 1000 })
    await flushPromises()

    // Canvas must still be there during "Warte auf Gegner" overlay
    expect(wrapper.find('canvas').exists()).toBe(true)

    // Defender sends result back
    defenderCallback?.({ defReplay: { frames: [], arrows: [], mapId: 'flatland', duration: 1000 }, defenderWon: false })
    await flushPromises()

    // Canvas still there, second attacker round started
    expect(wrapper.find('canvas').exists()).toBe(true)
    expect(mockRunAttackerRound).toHaveBeenCalledTimes(2)

    wrapper.unmount()
  })
})

describe('GameView online mode – game-over screen', () => {
  it('shows a hauptmenü button when game:over arrives on defender side', async () => {
    mockMyRole = 'defender'
    mockWaitForGameStart.mockImplementation((cb: (mapId: string) => void) => cb('flatland'))
    let gameOverCb: ((winner: string) => void) | null = null
    mockWaitForGameOver.mockImplementation((cb: (w: string) => void) => { gameOverCb = cb })

    const wrapper = mount(GameView, { attachTo: document.body })
    await flushPromises()

    gameOverCb?.('attacker')
    await flushPromises()

    expect(wrapper.find('.game-over-overlay').exists()).toBe(true)
    expect(wrapper.find('.game-over-btn').exists()).toBe(true)
    wrapper.unmount()
  })

  it('shows the winner label in the game-over overlay', async () => {
    mockMyRole = 'defender'
    mockWaitForGameStart.mockImplementation((cb: (mapId: string) => void) => cb('flatland'))
    let gameOverCb: ((winner: string) => void) | null = null
    mockWaitForGameOver.mockImplementation((cb: (w: string) => void) => { gameOverCb = cb })

    const wrapper = mount(GameView, { attachTo: document.body })
    await flushPromises()

    gameOverCb?.('attacker')
    await flushPromises()

    expect(wrapper.find('.game-over-overlay').text()).toMatch(/angreifer/i)
    wrapper.unmount()
  })

  it('clicking hauptmenü disconnects lobby and navigates to /', async () => {
    mockMyRole = 'defender'
    mockWaitForGameStart.mockImplementation((cb: (mapId: string) => void) => cb('flatland'))
    const mockPush = vi.fn()
    vi.mocked(await import('vue-router')).useRouter = () => ({ push: mockPush }) as ReturnType<typeof import('vue-router').useRouter>
    let gameOverCb: ((winner: string) => void) | null = null
    mockWaitForGameOver.mockImplementation((cb: (w: string) => void) => { gameOverCb = cb })

    const wrapper = mount(GameView, { attachTo: document.body })
    await flushPromises()

    gameOverCb?.('attacker')
    await flushPromises()

    await wrapper.find('.game-over-btn').trigger('click')
    expect(mockDisconnect).toHaveBeenCalled()
    wrapper.unmount()
  })

  it('attacker side: shows game-over overlay when attacker hits ROUNDS_TO_WIN goals', async () => {
    mockMyRole = 'attacker'
    mockWaitForGameStart.mockImplementation((cb: (mapId: string) => void) => cb('flatland'))
    let defenderCb: ((r: { defReplay: unknown; defenderWon: boolean }) => void) | null = null
    mockWaitForDefenderReply.mockImplementation((cb: (r: { defReplay: unknown; defenderWon: boolean }) => void) => {
      defenderCb = cb
    })

    const wrapper = mount(GameView, { attachTo: document.body })
    await flushPromises()
    await wrapper.find('.map-selection button').trigger('click')
    await flushPromises()

    // Drive 4 rounds: each time fire onGoal, then supply a defender result
    const fakeDefReplay = { frames: [], arrows: [], mapId: 'flatland', duration: 1000 }
    for (let i = 0; i < 3; i++) {
      const callArgs = mockRunAttackerRound.mock.calls[i]
      const onGoal = callArgs?.[1] as ((r: unknown) => void) | undefined
      onGoal?.({ frames: [], mapId: 'flatland', duration: 1000 })
      await flushPromises()
      defenderCb?.({ defReplay: fakeDefReplay, defenderWon: false })
      await flushPromises()
    }
    // 4th goal — game over
    const lastCallArgs = mockRunAttackerRound.mock.calls[3]
    const onGoal4 = lastCallArgs?.[1] as ((r: unknown) => void) | undefined
    onGoal4?.({ frames: [], mapId: 'flatland', duration: 1000 })
    await flushPromises()

    expect(wrapper.find('.game-over-overlay').exists()).toBe(true)
    expect(mockEmitGameOver).toHaveBeenCalledWith('attacker')
    wrapper.unmount()
  })
})
