import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'

// ---------- vue-router mock ----------
const mockQuery: { mode: string; lobby: string; map?: string } = { mode: 'online', lobby: 'ABC123' }
vi.mock('vue-router', () => ({
  useRoute: () => ({ query: mockQuery }),
  useRouter: vi.fn(() => ({ push: vi.fn() })),
}))

// ---------- lobby store mock ----------
const mockWaitForGameStart = vi.fn()
const mockEmitMapSelected = vi.fn()
const mockEmitAttackerReplay = vi.fn()
const mockEmitDefenderReplay = vi.fn()
const mockEmitGameOver = vi.fn()
const mockEmitLiveFrame = vi.fn()
const mockOnLiveFrame = vi.fn()
const mockOffLiveFrame = vi.fn()
const mockEmitLiveShot = vi.fn()
const mockOnLiveShot = vi.fn()
const mockOffLiveShot = vi.fn()
const mockEmitLiveEffect = vi.fn()
const mockOnLiveEffect = vi.fn()
const mockOffLiveEffect = vi.fn()
const mockEmitLiveTimer = vi.fn()
const mockOnLiveTimer = vi.fn()
const mockOffLiveTimer = vi.fn()
const mockEmitRestartVote = vi.fn()
const mockOnRestartVote = vi.fn()
const mockOffRestartVote = vi.fn()
const mockWaitForRestart = vi.fn()
const mockResetGameChannels = vi.fn()
const mockWaitForAttackerReplay = vi.fn()
const mockWaitForDefenderReply = vi.fn()
const mockWaitForGameOver = vi.fn()
const mockDisconnect = vi.fn()
let mockMyRole: 'attacker' | 'defender' | null = null
let mockIsRanked = false

vi.mock('@/stores/lobby', () => ({
  useLobbyStore: () => ({
    get myRole() { return mockMyRole },
    get isRanked() { return mockIsRanked },
    waitForGameStart: mockWaitForGameStart,
    emitMapSelected: mockEmitMapSelected,
    waitForAttackerReplay: mockWaitForAttackerReplay,
    emitAttackerReplay: mockEmitAttackerReplay,
    waitForDefenderReply: mockWaitForDefenderReply,
    emitDefenderReplay: mockEmitDefenderReplay,
    waitForGameOver: mockWaitForGameOver,
    emitGameOver: mockEmitGameOver,
    emitLiveFrame: mockEmitLiveFrame,
    onLiveFrame: mockOnLiveFrame,
    offLiveFrame: mockOffLiveFrame,
    emitLiveShot: mockEmitLiveShot,
    onLiveShot: mockOnLiveShot,
    offLiveShot: mockOffLiveShot,
    emitLiveEffect: mockEmitLiveEffect,
    onLiveEffect: mockOnLiveEffect,
    offLiveEffect: mockOffLiveEffect,
    emitLiveTimer: mockEmitLiveTimer,
    onLiveTimer: mockOnLiveTimer,
    offLiveTimer: mockOffLiveTimer,
    emitRestartVote: mockEmitRestartVote,
    onRestartVote: mockOnRestartVote,
    offRestartVote: mockOffRestartVote,
    waitForRestart: mockWaitForRestart,
    resetGameChannels: mockResetGameChannels,
    disconnect: mockDisconnect,
  }),
}))

// ---------- GameEngine mock ----------
const mockInit = vi.fn().mockResolvedValue(undefined)
const mockLoadMap = vi.fn().mockResolvedValue(undefined)
const mockRunAttackerRound = vi.fn()
const mockRunDefenderRound = vi.fn()
const mockDestroy = vi.fn()
// startSpectator returns a handle; showYourTurn fires onDone immediately (instant countdown)
const mockSpectatorHandle = {
  updateLiveFrame: vi.fn(),
  addLiveShotArrow: vi.fn(),
  playEffect: vi.fn(),
  stop: vi.fn(),
}
const mockStartSpectator = vi.fn().mockReturnValue(mockSpectatorHandle)
const mockShowYourTurn = vi.fn().mockImplementation((onDone: () => void) => onDone())

vi.mock('@/game/GameEngine', () => ({
  ROUNDS_TO_WIN: 4,
  GameEngine: vi.fn().mockImplementation(() => ({
    init: mockInit,
    loadMap: mockLoadMap,
    runAttackerRound: mockRunAttackerRound,
    runDefenderRound: mockRunDefenderRound,
    startSpectator: mockStartSpectator,
    showYourTurn: mockShowYourTurn,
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
vi.mock('@/components/PhaseTimerHUD.vue', () => ({
  default: { name: 'PhaseTimerHUD', template: '<div class="phase-timer" />', props: ['seconds'] },
}))

const { default: GameView } = await import('@/views/GameView.vue')

beforeEach(() => {
  setActivePinia(createPinia())
  vi.clearAllMocks()
  mockMyRole = null
  mockIsRanked = false
  mockQuery.mode = 'online'
  mockQuery.lobby = 'ABC123'
  mockQuery.map = undefined
  mockStartSpectator.mockReturnValue(mockSpectatorHandle)
  mockShowYourTurn.mockImplementation((onDone: () => void) => onDone())
  // Default: fetch returns ok:false so ELO block stays hidden unless explicitly mocked
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
    ok: false,
    json: () => Promise.resolve({}),
  }))
})

// ── Attacker role ──────────────────────────────────────────────────────────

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

  it('auto-confirms the preselected ranked map without showing MapSelection', async () => {
    mockMyRole = 'attacker'
    mockQuery.map = 'cavern' // ranked match preselected a standard map
    const wrapper = mount(GameView, { attachTo: document.body })
    await flushPromises()

    expect(wrapper.find('.map-selection').exists()).toBe(false)
    expect(mockEmitMapSelected).toHaveBeenCalledWith('cavern')
    expect(mockWaitForGameStart).toHaveBeenCalled()
    wrapper.unmount()
  })
})

// ── Defender role ──────────────────────────────────────────────────────────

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

  it('starts spectating the attacker immediately after game:start (defender waits)', async () => {
    mockMyRole = 'defender'
    mockWaitForGameStart.mockImplementation((cb: (mapId: string) => void) => cb('flatland'))
    const wrapper = mount(GameView, { attachTo: document.body })
    await flushPromises()
    // SpectatorScene started with null (no replay during attacker phase)
    expect(mockStartSpectator).toHaveBeenCalledWith(null)
    expect(mockOnLiveFrame).toHaveBeenCalled()
    wrapper.unmount()
  })

  it('shows transition before starting DefenderScene when replay arrives', async () => {
    mockMyRole = 'defender'
    mockWaitForGameStart.mockImplementation((cb: (mapId: string) => void) => cb('flatland'))
    let replayCb!: (r: unknown) => void
    mockWaitForAttackerReplay.mockImplementation((cb: (r: unknown) => void) => { replayCb = cb })

    const wrapper = mount(GameView, { attachTo: document.body })
    await flushPromises()
    replayCb?.({ replay: { frames: [], mapId: 'flatland', duration: 1000 }, roundsCompleted: 0 })
    await flushPromises()

    expect(mockSpectatorHandle.stop).toHaveBeenCalled()
    expect(mockOffLiveFrame).toHaveBeenCalled()
    expect(mockShowYourTurn).toHaveBeenCalled()
    expect(mockRunDefenderRound).toHaveBeenCalled()
    wrapper.unmount()
  })

  it('canvas stays in DOM across spectator→active transition (no destroy/recreate)', async () => {
    mockMyRole = 'defender'
    mockWaitForGameStart.mockImplementation((cb: (mapId: string) => void) => cb('flatland'))
    let replayCb!: (r: unknown) => void
    mockWaitForAttackerReplay.mockImplementation((cb: (r: unknown) => void) => { replayCb = cb })

    const wrapper = mount(GameView, { attachTo: document.body })
    await flushPromises()
    expect(wrapper.find('canvas').exists()).toBe(true)

    replayCb?.({ replay: { frames: [], mapId: 'flatland', duration: 1000 }, roundsCompleted: 0 })
    await flushPromises()

    expect(wrapper.find('canvas').exists()).toBe(true)
    expect(mockRunDefenderRound).toHaveBeenCalledOnce()
    wrapper.unmount()
  })
})

// ── Attacker loop round transitions ────────────────────────────────────────

describe('GameView online mode – attacker round transitions', () => {
  it('starts spectating after goal and shows transition before next attacker round', async () => {
    mockMyRole = 'attacker'
    mockWaitForGameStart.mockImplementation((cb: (mapId: string) => void) => cb('flatland'))
    let defenderCb!: (r: { defReplay: unknown; defenderWon: boolean }) => void
    mockWaitForDefenderReply.mockImplementation((cb: (r: { defReplay: unknown; defenderWon: boolean }) => void) => {
      defenderCb = cb
    })

    const wrapper = mount(GameView, { attachTo: document.body })
    await flushPromises()
    await wrapper.find('.map-selection button').trigger('click')
    await flushPromises()

    // Fire attacker goal (round 1)
    const [, onGoal] = mockRunAttackerRound.mock.calls[0] ?? []
    onGoal?.({ frames: [], mapId: 'flatland', duration: 1000 }, 'goal')
    await flushPromises()

    // Spectator scene should start (watching defender)
    expect(mockStartSpectator).toHaveBeenCalledWith(expect.objectContaining({ frames: [] }))
    expect(mockOnLiveFrame).toHaveBeenCalled()

    // Defender result arrives
    defenderCb?.({ defReplay: { frames: [], arrows: [], mapId: 'flatland', duration: 1 }, defenderWon: false })
    await flushPromises()

    expect(mockSpectatorHandle.stop).toHaveBeenCalled()
    expect(mockShowYourTurn).toHaveBeenCalled()
    expect(mockRunAttackerRound).toHaveBeenCalledTimes(2)
    wrapper.unmount()
  })

  it('always accumulates defender replay regardless of defenderWon', async () => {
    mockMyRole = 'attacker'
    mockWaitForGameStart.mockImplementation((cb: (mapId: string) => void) => cb('flatland'))
    let defenderCb!: (r: { defReplay: unknown; defenderWon: boolean }) => void
    mockWaitForDefenderReply.mockImplementation((cb: (r: { defReplay: unknown; defenderWon: boolean }) => void) => {
      defenderCb = cb
    })

    const wrapper = mount(GameView, { attachTo: document.body })
    await flushPromises()
    await wrapper.find('.map-selection button').trigger('click')
    await flushPromises()

    const [, onGoal] = mockRunAttackerRound.mock.calls[0] ?? []
    onGoal?.({ frames: [], mapId: 'flatland', duration: 1000 }, 'goal')
    await flushPromises()

    const fakeDefReplay = { frames: [], arrows: [], mapId: 'flatland', duration: 1 }
    defenderCb?.({ defReplay: fakeDefReplay, defenderWon: false })  // defender did NOT win
    await flushPromises()

    // Round 2 must receive the defender replay even though defenderWon was false
    const [round2Replays] = mockRunAttackerRound.mock.calls[1] ?? []
    expect(round2Replays).toHaveLength(1)
    expect(round2Replays[0]).toEqual(fakeDefReplay)
    wrapper.unmount()
  })

  it('canvas stays in DOM across spectator→active transition (attacker side)', async () => {
    mockMyRole = 'attacker'
    mockWaitForGameStart.mockImplementation((cb: (mapId: string) => void) => cb('flatland'))
    let defenderCb!: (r: { defReplay: unknown; defenderWon: boolean }) => void
    mockWaitForDefenderReply.mockImplementation((cb: (r: { defReplay: unknown; defenderWon: boolean }) => void) => {
      defenderCb = cb
    })

    const wrapper = mount(GameView, { attachTo: document.body })
    await flushPromises()
    await wrapper.find('.map-selection button').trigger('click')
    await flushPromises()

    const [, onGoal] = mockRunAttackerRound.mock.calls[0] ?? []
    onGoal?.({ frames: [], mapId: 'flatland', duration: 1000 }, 'goal')
    await flushPromises()
    expect(wrapper.find('canvas').exists()).toBe(true)

    defenderCb?.({ defReplay: { frames: [], arrows: [], mapId: 'flatland', duration: 1 }, defenderWon: false })
    await flushPromises()
    expect(wrapper.find('canvas').exists()).toBe(true)
    expect(mockRunAttackerRound).toHaveBeenCalledTimes(2)
    wrapper.unmount()
  })
})

// ── Phase indicator (fixed role per client) ────────────────────────────────

describe('GameView online mode – phase indicator', () => {
  it('keeps the attacker role label visible while spectating the defender turn', async () => {
    mockMyRole = 'attacker'
    mockWaitForGameStart.mockImplementation((cb: (mapId: string) => void) => cb('flatland'))
    mockWaitForDefenderReply.mockImplementation(() => {/* hold: stay spectating */})

    const wrapper = mount(GameView, { attachTo: document.body })
    await flushPromises()
    await wrapper.find('.map-selection button').trigger('click')
    await flushPromises()

    // Attacker reaches the goal → enters the transition/spectating state.
    const [, onGoal] = mockRunAttackerRound.mock.calls[0] ?? []
    onGoal?.({ frames: [], mapId: 'flatland', duration: 1000 })
    await flushPromises()

    expect(wrapper.text()).toContain('Angreifer')
    wrapper.unmount()
  })

  it('keeps the defender role label visible while spectating the attacker turn', async () => {
    mockMyRole = 'defender'
    mockWaitForGameStart.mockImplementation((cb: (mapId: string) => void) => cb('flatland'))
    mockWaitForAttackerReplay.mockImplementation(() => {/* hold: stay spectating */})

    const wrapper = mount(GameView, { attachTo: document.body })
    await flushPromises()

    expect(wrapper.text()).toContain('Verteidiger')
    wrapper.unmount()
  })
})

// ── Live-shot streaming ────────────────────────────────────────────────────

describe('GameView online mode – live-shot streaming', () => {
  it('registers onLiveShot when attacker starts spectating after goal', async () => {
    mockMyRole = 'attacker'
    mockWaitForGameStart.mockImplementation((cb: (mapId: string) => void) => cb('flatland'))
    mockWaitForDefenderReply.mockImplementation(() => {/* hold */})

    const wrapper = mount(GameView, { attachTo: document.body })
    await flushPromises()
    await wrapper.find('.map-selection button').trigger('click')
    await flushPromises()

    const [, onGoal] = mockRunAttackerRound.mock.calls[0] ?? []
    onGoal?.({ frames: [], mapId: 'flatland', duration: 1000 }, 'goal')
    await flushPromises()

    expect(mockOnLiveShot).toHaveBeenCalled()
    wrapper.unmount()
  })

  it('calls offLiveShot when defender reply arrives (attacker side)', async () => {
    mockMyRole = 'attacker'
    mockWaitForGameStart.mockImplementation((cb: (mapId: string) => void) => cb('flatland'))
    let defenderCb!: (r: { defReplay: unknown; defenderWon: boolean }) => void
    mockWaitForDefenderReply.mockImplementation((cb: (r: { defReplay: unknown; defenderWon: boolean }) => void) => {
      defenderCb = cb
    })

    const wrapper = mount(GameView, { attachTo: document.body })
    await flushPromises()
    await wrapper.find('.map-selection button').trigger('click')
    await flushPromises()

    const [, onGoal] = mockRunAttackerRound.mock.calls[0] ?? []
    onGoal?.({ frames: [], mapId: 'flatland', duration: 1000 }, 'goal')
    await flushPromises()

    defenderCb?.({ defReplay: { frames: [], arrows: [], mapId: 'flatland', duration: 1 }, defenderWon: false })
    await flushPromises()

    expect(mockOffLiveShot).toHaveBeenCalled()
    wrapper.unmount()
  })

  it('passes onLiveShot callback to runDefenderRound (defender side)', async () => {
    mockMyRole = 'defender'
    mockWaitForGameStart.mockImplementation((cb: (mapId: string) => void) => cb('flatland'))

    const wrapper = mount(GameView, { attachTo: document.body })
    await flushPromises()

    // Invoke the replay callback captured by the component to trigger runDefenderRound
    const replayCb = mockWaitForAttackerReplay.mock.calls[0]?.[0] as ((r: unknown) => void) | undefined
    replayCb?.({ replay: { frames: [], mapId: 'flatland', duration: 1000 }, roundsCompleted: 0 })
    await flushPromises()

    // 4th arg to runDefenderRound is the onLiveShot callback
    const onLiveShot = mockRunDefenderRound.mock.calls[0]?.[3] as
      ((startX: number, startY: number, vx: number, vy: number) => void) | undefined
    expect(typeof onLiveShot).toBe('function')

    onLiveShot?.(10, 20, 300, 0)
    expect(mockEmitLiveShot).toHaveBeenCalledWith({ startX: 10, startY: 20, vx: 300, vy: 0 })
    wrapper.unmount()
  })
})

// ── Attacker timeout flow ──────────────────────────────────────────────────

describe('GameView online mode – attacker timeout', () => {
  async function mountAttacker() {
    mockMyRole = 'attacker'
    mockWaitForGameStart.mockImplementation((cb: (mapId: string) => void) => cb('flatland'))
    let defenderCb!: (r: { defReplay: unknown; defenderWon: boolean }) => void
    mockWaitForDefenderReply.mockImplementation((cb: (r: { defReplay: unknown; defenderWon: boolean }) => void) => {
      defenderCb = cb
    })
    const wrapper = mount(GameView, { attachTo: document.body })
    await flushPromises()
    await wrapper.find('.map-selection button').trigger('click')
    await flushPromises()
    return {
      wrapper,
      fireDefenderReply: (r: { defReplay: unknown; defenderWon: boolean }) => defenderCb?.(r),
    }
  }

  it('still emits the partial replay to the defender on timeout', async () => {
    const { wrapper } = await mountAttacker()
    const partial = { frames: [], mapId: 'flatland', duration: 60_100 }
    const [, onGoal] = mockRunAttackerRound.mock.calls[0] ?? []
    onGoal?.(partial, 'timeout')
    await flushPromises()
    expect(mockEmitAttackerReplay).toHaveBeenCalledWith(partial, 0)
    wrapper.unmount()
  })

  it('timeout rounds never count toward the attacker win', async () => {
    const { wrapper, fireDefenderReply } = await mountAttacker()
    const fakeDefReplay = { frames: [], arrows: [], mapId: 'flatland', duration: 1 }
    for (let i = 0; i < 4; i++) {
      const onGoal = mockRunAttackerRound.mock.calls[i]?.[1] as
        ((r: unknown, o: string) => void) | undefined
      onGoal?.({ frames: [], mapId: 'flatland', duration: 60_100 }, 'timeout')
      await flushPromises()
      fireDefenderReply({ defReplay: fakeDefReplay, defenderWon: false })
      await flushPromises()
    }
    // Vier Timeouts → kein Sieg, jedes Teil-Replay gesendet, Runde 5 läuft
    expect(mockEmitGameOver).not.toHaveBeenCalled()
    expect(wrapper.find('.game-over-overlay').exists()).toBe(false)
    expect(mockEmitAttackerReplay).toHaveBeenCalledTimes(4)
    expect(mockRunAttackerRound).toHaveBeenCalledTimes(5)
    wrapper.unmount()
  })

  it('shows the phase timer when the attacker HUD reports remaining seconds', async () => {
    const { wrapper } = await mountAttacker()
    const onHudUpdate = mockRunAttackerRound.mock.calls[0]?.[4] as ((s: unknown) => void) | undefined
    onHudUpdate?.({ lives: { remaining: 3, total: 3 }, timerSeconds: 42 })
    await flushPromises()
    const timer = wrapper.findComponent({ name: 'PhaseTimerHUD' })
    expect(timer.exists()).toBe(true)
    expect(timer.props('seconds')).toBe(42)
    wrapper.unmount()
  })

  it('hides the phase timer when the HUD reports no timer', async () => {
    const { wrapper } = await mountAttacker()
    const onHudUpdate = mockRunAttackerRound.mock.calls[0]?.[4] as ((s: unknown) => void) | undefined
    onHudUpdate?.({ lives: { remaining: 3, total: 3 }, timerSeconds: null })
    await flushPromises()
    expect(wrapper.findComponent({ name: 'PhaseTimerHUD' }).exists()).toBe(false)
    wrapper.unmount()
  })
})

// ── Game-over screen ───────────────────────────────────────────────────────

describe('GameView online mode – game-over screen', () => {
  it('shows a hauptmenü button when game:over arrives on defender side', async () => {
    mockMyRole = 'defender'
    mockWaitForGameStart.mockImplementation((cb: (mapId: string) => void) => cb('flatland'))
    let gameOverCb!: (winner: string) => void
    mockWaitForGameOver.mockImplementation((cb: (w: string) => void) => { gameOverCb = cb })

    const wrapper = mount(GameView, { attachTo: document.body })
    await flushPromises()

    gameOverCb?.('attacker')
    await flushPromises()

    expect(wrapper.find('.game-over-overlay').exists()).toBe(true)
    expect(wrapper.find('.game-over-btn').exists()).toBe(true)
    wrapper.unmount()
  })

  it('shows "DU VERLIERST" in the game-over overlay when the opponent won', async () => {
    mockMyRole = 'defender'
    mockWaitForGameStart.mockImplementation((cb: (mapId: string) => void) => cb('flatland'))
    let gameOverCb!: (winner: string) => void
    mockWaitForGameOver.mockImplementation((cb: (w: string) => void) => { gameOverCb = cb })

    const wrapper = mount(GameView, { attachTo: document.body })
    await flushPromises()

    gameOverCb?.('attacker')
    await flushPromises()

    expect(wrapper.find('.game-over-overlay').text()).toMatch(/du verlierst/i)
    wrapper.unmount()
  })

  it('clicking hauptmenü disconnects lobby and navigates to /', async () => {
    mockMyRole = 'defender'
    mockWaitForGameStart.mockImplementation((cb: (mapId: string) => void) => cb('flatland'))
    const mockPush = vi.fn()
    const vueRouter = await import('vue-router')
    vi.mocked(vueRouter.useRouter).mockReturnValue(
      { push: mockPush } as unknown as ReturnType<typeof vueRouter.useRouter>,
    )
    let gameOverCb!: (winner: string) => void
    mockWaitForGameOver.mockImplementation((cb: (w: string) => void) => { gameOverCb = cb })

    const wrapper = mount(GameView, { attachTo: document.body })
    await flushPromises()

    gameOverCb?.('attacker')
    await flushPromises()

    await wrapper.find('.exit-btn').trigger('click')
    expect(mockDisconnect).toHaveBeenCalled()
    wrapper.unmount()
  })

  it('attacker side: shows game-over overlay when attacker hits ROUNDS_TO_WIN goals', async () => {
    mockMyRole = 'attacker'
    mockWaitForGameStart.mockImplementation((cb: (mapId: string) => void) => cb('flatland'))
    let defenderCb!: (r: { defReplay: unknown; defenderWon: boolean }) => void
    mockWaitForDefenderReply.mockImplementation((cb: (r: { defReplay: unknown; defenderWon: boolean }) => void) => {
      defenderCb = cb
    })

    const wrapper = mount(GameView, { attachTo: document.body })
    await flushPromises()
    await wrapper.find('.map-selection button').trigger('click')
    await flushPromises()

    const fakeDefReplay = { frames: [], arrows: [], mapId: 'flatland', duration: 1000 }
    for (let i = 0; i < 3; i++) {
      const onGoal = mockRunAttackerRound.mock.calls[i]?.[1] as
        ((r: unknown, o: string) => void) | undefined
      onGoal?.({ frames: [], mapId: 'flatland', duration: 1000 }, 'goal')
      await flushPromises()
      defenderCb?.({ defReplay: fakeDefReplay, defenderWon: false })
      await flushPromises()
    }
    const onGoal4 = mockRunAttackerRound.mock.calls[3]?.[1] as ((r: unknown, o: string) => void) | undefined
    onGoal4?.({ frames: [], mapId: 'flatland', duration: 1000 }, 'goal')
    await flushPromises()

    expect(wrapper.find('.game-over-overlay').exists()).toBe(true)
    expect(mockEmitGameOver).toHaveBeenCalledWith('attacker')
    wrapper.unmount()
  })
})

// ── Restart: canvas recreation ─────────────────────────────────────────────

describe('GameView online mode – restart canvas recreation', () => {
  it('recreates the canvas element after restart to avoid WebGL context reuse', async () => {
    let gameOverCb!: (w: string) => void
    let restartCb!: () => void

    mockMyRole = 'defender'
    mockWaitForGameStart.mockImplementation((cb: (mapId: string) => void) => cb('flatland'))
    mockWaitForGameOver.mockImplementation((cb: (w: string) => void) => { gameOverCb = cb })
    mockWaitForRestart.mockImplementation((cb: () => void) => { restartCb = cb })

    const wrapper = mount(GameView, { attachTo: document.body })
    await flushPromises()

    const firstCanvas = wrapper.find('canvas').element

    gameOverCb?.('attacker')
    await flushPromises()

    restartCb?.()
    await flushPromises()

    const secondCanvas = wrapper.find('canvas').element

    // Canvas must be a fresh element so the new PixiJS Application gets a
    // clean WebGL context rather than one from a destroyed application.
    expect(secondCanvas).not.toBe(firstCanvas)

    wrapper.unmount()
  })
})

// ── Restart voting ─────────────────────────────────────────────────────────

describe('GameView online mode – restart voting', () => {
  function mountWithGameOver(role: 'attacker' | 'defender') {
    mockMyRole = role
    mockWaitForGameStart.mockImplementation((cb: (mapId: string) => void) => cb('flatland'))
    let gameOverCb!: (w: string) => void
    mockWaitForGameOver.mockImplementation((cb: (w: string) => void) => { gameOverCb = cb })
    const wrapper = mount(GameView, { attachTo: document.body })
    return { wrapper, fireGameOver: (winner: string) => { gameOverCb?.(winner) } }
  }

  it('shows a "Neu starten" button in the game-over overlay', async () => {
    const { wrapper, fireGameOver } = mountWithGameOver('defender')
    await flushPromises()
    fireGameOver('attacker')
    await flushPromises()

    expect(wrapper.find('.restart-btn').exists()).toBe(true)
    wrapper.unmount()
  })

  it('emits restart vote when "Neu starten" is clicked', async () => {
    const { wrapper, fireGameOver } = mountWithGameOver('defender')
    await flushPromises()
    fireGameOver('attacker')
    await flushPromises()

    await wrapper.find('.restart-btn').trigger('click')
    expect(mockEmitRestartVote).toHaveBeenCalled()
    wrapper.unmount()
  })

  it('registers onRestartVote callback during online setup', async () => {
    mockMyRole = 'defender'
    const wrapper = mount(GameView, { attachTo: document.body })
    await flushPromises()

    expect(mockOnRestartVote).toHaveBeenCalled()
    wrapper.unmount()
  })

  it('shows opponent-voted indicator after onRestartVote fires', async () => {
    let restartVoteCb!: () => void
    mockOnRestartVote.mockImplementation((cb: () => void) => { restartVoteCb = cb })

    const { wrapper, fireGameOver } = mountWithGameOver('defender')
    await flushPromises()
    fireGameOver('attacker')
    await flushPromises()

    restartVoteCb?.()
    await flushPromises()

    expect(wrapper.find('.opponent-voted').exists()).toBe(true)
    wrapper.unmount()
  })

  it('hides game-over overlay and resets state when game:restart fires', async () => {
    let restartCb!: () => void
    mockWaitForRestart.mockImplementation((cb: () => void) => { restartCb = cb })

    const { wrapper, fireGameOver } = mountWithGameOver('defender')
    await flushPromises()
    fireGameOver('attacker')
    await flushPromises()

    expect(wrapper.find('.game-over-overlay').exists()).toBe(true)

    restartCb?.()
    await flushPromises()

    expect(wrapper.find('.game-over-overlay').exists()).toBe(false)
    wrapper.unmount()
  })

  it('calls resetGameChannels when restart is confirmed', async () => {
    let restartCb!: () => void
    mockWaitForRestart.mockImplementation((cb: () => void) => { restartCb = cb })

    const { wrapper, fireGameOver } = mountWithGameOver('defender')
    await flushPromises()
    fireGameOver('attacker')
    await flushPromises()

    restartCb?.()
    await flushPromises()

    expect(mockResetGameChannels).toHaveBeenCalled()
    wrapper.unmount()
  })

  it('shows MapSelection again for attacker after restart', async () => {
    let restartCb!: () => void
    mockWaitForRestart.mockImplementation((cb: () => void) => { restartCb = cb })

    const { wrapper, fireGameOver } = mountWithGameOver('attacker')
    await flushPromises()
    // trigger game over from the attacker game-over path (emitGameOver)
    fireGameOver('defender')
    await flushPromises()

    restartCb?.()
    await flushPromises()

    expect(wrapper.find('.map-selection').exists()).toBe(true)
    wrapper.unmount()
  })
})

// ── Live effect + live timer streaming ─────────────────────────────────────

describe('GameView online mode – live effect streaming', () => {
  it('forwards the attacker onEffect callback to lobby.emitLiveEffect', async () => {
    mockMyRole = 'attacker'
    mockWaitForGameStart.mockImplementation((cb: (mapId: string) => void) => cb('flatland'))
    const wrapper = mount(GameView, { attachTo: document.body })
    await flushPromises()
    await wrapper.find('.map-selection button').trigger('click')
    await flushPromises()

    // runAttackerRound signature: (defReplays, onGoal, onHit, onLiveFrame, onHudUpdate, onEffect, onTimerTick)
    const onEffect = mockRunAttackerRound.mock.calls[0]?.[5] as
      ((e: unknown) => void) | undefined
    expect(typeof onEffect).toBe('function')

    onEffect?.({ kind: 'hit-burst', x: 100, y: 200 })
    expect(mockEmitLiveEffect).toHaveBeenCalledWith({ kind: 'hit-burst', x: 100, y: 200 })
    wrapper.unmount()
  })

  it('forwards the attacker onTimerTick callback to lobby.emitLiveTimer', async () => {
    mockMyRole = 'attacker'
    mockWaitForGameStart.mockImplementation((cb: (mapId: string) => void) => cb('flatland'))
    const wrapper = mount(GameView, { attachTo: document.body })
    await flushPromises()
    await wrapper.find('.map-selection button').trigger('click')
    await flushPromises()

    const onTimerTick = mockRunAttackerRound.mock.calls[0]?.[6] as
      ((s: number) => void) | undefined
    expect(typeof onTimerTick).toBe('function')

    onTimerTick?.(42)
    expect(mockEmitLiveTimer).toHaveBeenCalledWith(42)
    wrapper.unmount()
  })

  it('forwards the defender onEffect callback to lobby.emitLiveEffect', async () => {
    mockMyRole = 'defender'
    mockWaitForGameStart.mockImplementation((cb: (mapId: string) => void) => cb('flatland'))

    const wrapper = mount(GameView, { attachTo: document.body })
    await flushPromises()

    const replayCb = mockWaitForAttackerReplay.mock.calls[0]?.[0] as ((r: unknown) => void) | undefined
    replayCb?.({ replay: { frames: [], mapId: 'flatland', duration: 1000 }, roundsCompleted: 0 })
    await flushPromises()

    // runDefenderRound signature: (replay, onComplete, onLiveFrame, onLiveShot, onHudUpdate, onEffect)
    const onEffect = mockRunDefenderRound.mock.calls[0]?.[5] as
      ((e: unknown) => void) | undefined
    expect(typeof onEffect).toBe('function')

    onEffect?.({ kind: 'muzzle-flash', x: 10, y: 20, direction: 1 })
    expect(mockEmitLiveEffect).toHaveBeenCalledWith({ kind: 'muzzle-flash', x: 10, y: 20, direction: 1 })
    wrapper.unmount()
  })

  it('subscribes the spectating defender to lobby.onLiveEffect and replays into the spectator', async () => {
    mockMyRole = 'defender'
    mockWaitForGameStart.mockImplementation((cb: (mapId: string) => void) => cb('flatland'))
    let effectCb!: (e: { kind: string; x: number; y: number }) => void
    mockOnLiveEffect.mockImplementation((cb: (e: { kind: string; x: number; y: number }) => void) => {
      effectCb = cb
    })

    const wrapper = mount(GameView, { attachTo: document.body })
    await flushPromises()

    effectCb?.({ kind: 'hit-burst', x: 50, y: 60 })
    expect(mockSpectatorHandle.playEffect).toHaveBeenCalledWith({ kind: 'hit-burst', x: 50, y: 60 })
    wrapper.unmount()
  })

  it('subscribes the spectating defender to lobby.onLiveTimer and writes the seconds into the HUD', async () => {
    mockMyRole = 'defender'
    mockWaitForGameStart.mockImplementation((cb: (mapId: string) => void) => cb('flatland'))
    let timerCb!: (s: number) => void
    mockOnLiveTimer.mockImplementation((cb: (s: number) => void) => { timerCb = cb })

    const wrapper = mount(GameView, { attachTo: document.body })
    await flushPromises()

    timerCb?.(37)
    await flushPromises()

    expect(wrapper.find('.phase-timer').exists()).toBe(true)
    wrapper.unmount()
  })

  it('subscribes the spectating attacker (between rounds) to lobby.onLiveEffect', async () => {
    mockMyRole = 'attacker'
    mockWaitForGameStart.mockImplementation((cb: (mapId: string) => void) => cb('flatland'))
    mockWaitForDefenderReply.mockImplementation(() => {/* hold */})
    let effectCb!: (e: { kind: string; x: number; y: number }) => void
    mockOnLiveEffect.mockImplementation((cb: (e: { kind: string; x: number; y: number }) => void) => {
      effectCb = cb
    })

    const wrapper = mount(GameView, { attachTo: document.body })
    await flushPromises()
    await wrapper.find('.map-selection button').trigger('click')
    await flushPromises()

    // Trigger transition to spectator after goal
    const onGoal = mockRunAttackerRound.mock.calls[0]?.[1] as
      ((replay: unknown, outcome: string) => void) | undefined
    onGoal?.({ frames: [], mapId: 'flatland', duration: 1000 }, 'goal')
    await flushPromises()

    effectCb?.({ kind: 'placement-dust', x: 1, y: 2 })
    expect(mockSpectatorHandle.playEffect).toHaveBeenCalledWith({ kind: 'placement-dust', x: 1, y: 2 })
    wrapper.unmount()
  })

  it('calls offLiveEffect / offLiveTimer when the spectating defender starts their own round', async () => {
    mockMyRole = 'defender'
    mockWaitForGameStart.mockImplementation((cb: (mapId: string) => void) => cb('flatland'))

    const wrapper = mount(GameView, { attachTo: document.body })
    await flushPromises()

    const replayCb = mockWaitForAttackerReplay.mock.calls[0]?.[0] as ((r: unknown) => void) | undefined
    replayCb?.({ replay: { frames: [], mapId: 'flatland', duration: 1000 }, roundsCompleted: 0 })
    await flushPromises()

    expect(mockOffLiveEffect).toHaveBeenCalled()
    expect(mockOffLiveTimer).toHaveBeenCalled()
    wrapper.unmount()
  })
})

// ── Round progress synchronization ────────────────────────────────────────────

describe('GameView online mode – round progress sync', () => {
  it('attacker side: emits roundsCompleted alongside the replay after scoring a goal', async () => {
    mockMyRole = 'attacker'
    mockWaitForGameStart.mockImplementation((cb: (mapId: string) => void) => cb('flatland'))
    mockWaitForDefenderReply.mockImplementation(() => {/* hold */})

    const wrapper = mount(GameView, { attachTo: document.body })
    await flushPromises()
    await wrapper.find('.map-selection button').trigger('click')
    await flushPromises()

    const [, onGoal] = mockRunAttackerRound.mock.calls[0] ?? []
    onGoal?.({ frames: [], mapId: 'flatland', duration: 1000 }, 'goal')
    await flushPromises()

    // After one goal roundsCompleted becomes 1; the second arg must carry it.
    expect(mockEmitAttackerReplay).toHaveBeenCalledWith(
      expect.objectContaining({ frames: [] }),
      1,
    )
    wrapper.unmount()
  })

  it('attacker side: emits roundsCompleted = 0 on timeout (counter never increments)', async () => {
    mockMyRole = 'attacker'
    mockWaitForGameStart.mockImplementation((cb: (mapId: string) => void) => cb('flatland'))
    mockWaitForDefenderReply.mockImplementation(() => {/* hold */})

    const wrapper = mount(GameView, { attachTo: document.body })
    await flushPromises()
    await wrapper.find('.map-selection button').trigger('click')
    await flushPromises()

    const [, onGoal] = mockRunAttackerRound.mock.calls[0] ?? []
    onGoal?.({ frames: [], mapId: 'flatland', duration: 60_000 }, 'timeout')
    await flushPromises()

    expect(mockEmitAttackerReplay).toHaveBeenCalledWith(
      expect.objectContaining({ frames: [] }),
      0,
    )
    wrapper.unmount()
  })

  it('defender side: RoundProgressHUD shows the roundsCompleted value from the attacker payload', async () => {
    mockMyRole = 'defender'
    mockWaitForGameStart.mockImplementation((cb: (mapId: string) => void) => cb('flatland'))
    // Keep the defender in its round so the HUD stays mounted.
    mockRunDefenderRound.mockImplementation(() => {/* hold */})

    const wrapper = mount(GameView, { attachTo: document.body })
    await flushPromises()

    const replayCb = mockWaitForAttackerReplay.mock.calls[0]?.[0] as ((r: unknown) => void) | undefined
    replayCb?.({ replay: { frames: [], mapId: 'flatland', duration: 1000 }, roundsCompleted: 2 })
    await flushPromises()

    const hud = wrapper.findComponent({ name: 'RoundProgressHUD' })
    expect(hud.props('roundsCompleted')).toBe(2)
    wrapper.unmount()
  })
})

// ── Personal win/loss label ────────────────────────────────────────────────

describe('GameView online mode – personal win/loss label', () => {
  it('shows "DU GEWINNST" when attacker wins and player role is attacker', async () => {
    mockMyRole = 'attacker'
    mockWaitForGameStart.mockImplementation((cb: (mapId: string) => void) => cb('flatland'))
    let gameOverCb!: (winner: string) => void
    mockWaitForGameOver.mockImplementation((cb: (w: string) => void) => { gameOverCb = cb })

    const wrapper = mount(GameView, { attachTo: document.body })
    await flushPromises()
    await wrapper.find('.map-selection button').trigger('click')
    await flushPromises()
    gameOverCb?.('attacker')
    await flushPromises()

    expect(wrapper.find('.game-over-overlay').text()).toMatch(/du gewinnst/i)
    wrapper.unmount()
  })

  it('shows "DU VERLIERST" when attacker wins and player role is defender', async () => {
    mockMyRole = 'defender'
    mockWaitForGameStart.mockImplementation((cb: (mapId: string) => void) => cb('flatland'))
    let gameOverCb!: (winner: string) => void
    mockWaitForGameOver.mockImplementation((cb: (w: string) => void) => { gameOverCb = cb })

    const wrapper = mount(GameView, { attachTo: document.body })
    await flushPromises()
    gameOverCb?.('attacker')
    await flushPromises()

    expect(wrapper.find('.game-over-overlay').text()).toMatch(/du verlierst/i)
    wrapper.unmount()
  })

  it('shows "DU GEWINNST" when defender wins and player role is defender', async () => {
    mockMyRole = 'defender'
    mockWaitForGameStart.mockImplementation((cb: (mapId: string) => void) => cb('flatland'))
    let gameOverCb!: (winner: string) => void
    mockWaitForGameOver.mockImplementation((cb: (w: string) => void) => { gameOverCb = cb })

    const wrapper = mount(GameView, { attachTo: document.body })
    await flushPromises()
    gameOverCb?.('defender')
    await flushPromises()

    expect(wrapper.find('.game-over-overlay').text()).toMatch(/du gewinnst/i)
    wrapper.unmount()
  })
})

// ── ELO delta display ──────────────────────────────────────────────────────

describe('GameView online mode – ELO delta display', () => {
  // Stubs the three ranked-flow fetches in order: pre-match rank, match POST,
  // post-match rank. attackerRankBefore defaults to the after-rank (no change).
  function mockRankedFetch(attackerEloDelta: number, attackerRank: number, attackerRankBefore: number = attackerRank) {
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ attackerRank: attackerRankBefore, defenderRank: 7, attackerElo: 1095, defenderElo: 992 }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ message: 'Created', attackerEloDelta, defenderEloDelta: -5 }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ attackerRank, defenderRank: 7, attackerElo: 1115, defenderElo: 992 }),
      }),
    )
  }

  it('shows ELO delta block after game-over in ranked mode (attacker role)', async () => {
    mockIsRanked = true
    mockMyRole = 'attacker'
    mockWaitForGameStart.mockImplementation((cb: (mapId: string) => void) => cb('flatland'))
    let gameOverCb!: (winner: string) => void
    mockWaitForGameOver.mockImplementation((cb: (w: string) => void) => { gameOverCb = cb })
    mockRankedFetch(15, 12)

    const wrapper = mount(GameView, { attachTo: document.body })
    await flushPromises()
    await wrapper.find('.map-selection button').trigger('click')
    await flushPromises()
    gameOverCb?.('attacker')
    await flushPromises()

    expect(wrapper.find('.elo-delta').exists()).toBe(true)
    expect(wrapper.find('.elo-delta').text()).toMatch(/\+15/i)
    wrapper.unmount()
  })

  it('shows rank label after game-over in ranked mode', async () => {
    mockIsRanked = true
    mockMyRole = 'attacker'
    mockWaitForGameStart.mockImplementation((cb: (mapId: string) => void) => cb('flatland'))
    let gameOverCb!: (winner: string) => void
    mockWaitForGameOver.mockImplementation((cb: (w: string) => void) => { gameOverCb = cb })
    mockRankedFetch(15, 12)

    const wrapper = mount(GameView, { attachTo: document.body })
    await flushPromises()
    await wrapper.find('.map-selection button').trigger('click')
    await flushPromises()
    gameOverCb?.('attacker')
    await flushPromises()

    expect(wrapper.find('.rank-label').exists()).toBe(true)
    expect(wrapper.find('.rank-label').text()).toMatch(/rang 12/i)
    wrapper.unmount()
  })

  async function mountRankedAndFinish(deltaAndRanks: [number, number, number]) {
    mockIsRanked = true
    mockMyRole = 'attacker'
    mockWaitForGameStart.mockImplementation((cb: (mapId: string) => void) => cb('flatland'))
    let gameOverCb!: (winner: string) => void
    mockWaitForGameOver.mockImplementation((cb: (w: string) => void) => { gameOverCb = cb })
    mockRankedFetch(...deltaAndRanks)

    const wrapper = mount(GameView, { attachTo: document.body })
    await flushPromises()
    await wrapper.find('.map-selection button').trigger('click')
    await flushPromises()
    gameOverCb?.('attacker')
    await flushPromises()
    return wrapper
  }

  it('shows an up trend when the rank improves (rankBefore > rankAfter)', async () => {
    const wrapper = await mountRankedAndFinish([20, 2, 5]) // before 5 → after 2
    expect(wrapper.find('.rank-trend.rank-up').exists()).toBe(true)
    wrapper.unmount()
  })

  it('shows a down trend when the rank worsens (rankBefore < rankAfter)', async () => {
    const wrapper = await mountRankedAndFinish([-18, 41, 38]) // before 38 → after 41
    expect(wrapper.find('.rank-trend.rank-down').exists()).toBe(true)
    wrapper.unmount()
  })

  it('shows a neutral trend when the rank is unchanged', async () => {
    const wrapper = await mountRankedAndFinish([2, 7, 7]) // before 7 → after 7
    expect(wrapper.find('.rank-trend.rank-same').exists()).toBe(true)
    wrapper.unmount()
  })

  it('does NOT show ELO delta block in non-ranked online mode', async () => {
    mockIsRanked = false
    mockMyRole = 'defender'
    mockWaitForGameStart.mockImplementation((cb: (mapId: string) => void) => cb('flatland'))
    let gameOverCb!: (winner: string) => void
    mockWaitForGameOver.mockImplementation((cb: (w: string) => void) => { gameOverCb = cb })

    const wrapper = mount(GameView, { attachTo: document.body })
    await flushPromises()
    gameOverCb?.('attacker')
    await flushPromises()

    expect(wrapper.find('.elo-delta').exists()).toBe(false)
    wrapper.unmount()
  })

  it('records the match and shows ELO delta when the attacker wins locally (emit path)', async () => {
    mockIsRanked = true
    mockMyRole = 'attacker'
    mockWaitForGameStart.mockImplementation((cb: (mapId: string) => void) => cb('flatland'))
    let defenderCb!: (r: { defReplay: unknown; defenderWon: boolean }) => void
    mockWaitForDefenderReply.mockImplementation((cb: (r: { defReplay: unknown; defenderWon: boolean }) => void) => {
      defenderCb = cb
    })
    mockRankedFetch(15, 12)

    const wrapper = mount(GameView, { attachTo: document.body })
    await flushPromises()
    await wrapper.find('.map-selection button').trigger('click')
    await flushPromises()

    // Drive the attacker to ROUNDS_TO_WIN goals so the win is triggered locally
    // (emitGameOver), not received via waitForGameOver.
    const fakeDefReplay = { frames: [], arrows: [], mapId: 'flatland', duration: 1000 }
    for (let i = 0; i < 3; i++) {
      const onGoal = mockRunAttackerRound.mock.calls[i]?.[1] as ((r: unknown, o: string) => void) | undefined
      onGoal?.({ frames: [], mapId: 'flatland', duration: 1000 }, 'goal')
      await flushPromises()
      defenderCb?.({ defReplay: fakeDefReplay, defenderWon: false })
      await flushPromises()
    }
    const onGoal4 = mockRunAttackerRound.mock.calls[3]?.[1] as ((r: unknown, o: string) => void) | undefined
    onGoal4?.({ frames: [], mapId: 'flatland', duration: 1000 }, 'goal')
    await flushPromises()

    const fetchMock = globalThis.fetch as unknown as { mock: { calls: unknown[][] } }
    const postCall = fetchMock.mock.calls.find((c) => c[0] === '/api/matches')
    expect(postCall).toBeDefined()
    expect(wrapper.find('.elo-delta').exists()).toBe(true)
    expect(wrapper.find('.elo-delta').text()).toMatch(/\+15/i)
    wrapper.unmount()
  })

  it('sends is_ranked: true in the match POST for a ranked game', async () => {
    mockIsRanked = true
    mockMyRole = 'attacker'
    mockWaitForGameStart.mockImplementation((cb: (mapId: string) => void) => cb('flatland'))
    let gameOverCb!: (winner: string) => void
    mockWaitForGameOver.mockImplementation((cb: (w: string) => void) => { gameOverCb = cb })
    mockRankedFetch(15, 12)

    const wrapper = mount(GameView, { attachTo: document.body })
    await flushPromises()
    await wrapper.find('.map-selection button').trigger('click')
    await flushPromises()
    gameOverCb?.('attacker')
    await flushPromises()

    const fetchMock = globalThis.fetch as unknown as { mock: { calls: unknown[][] } }
    const postCall = fetchMock.mock.calls.find((c) => c[0] === '/api/matches')
    expect(postCall).toBeDefined()
    const body = JSON.parse((postCall![1] as { body: string }).body)
    expect(body.is_ranked).toBe(true)
    wrapper.unmount()
  })
})

// ── Online match submission ────────────────────────────────────────────────

describe('GameView online mode – online match submission', () => {
  it('POSTs to /api/matches with mode: online when game:over arrives', async () => {
    mockMyRole = 'attacker'
    mockWaitForGameStart.mockImplementation((cb: (mapId: string) => void) => cb('flatland'))
    let gameOverCb!: (winner: string) => void
    mockWaitForGameOver.mockImplementation((cb: (w: string) => void) => { gameOverCb = cb })
    const fetchMock = vi.fn().mockResolvedValue({ ok: false, json: () => Promise.resolve({}) })
    vi.stubGlobal('fetch', fetchMock)

    const wrapper = mount(GameView, { attachTo: document.body })
    await flushPromises()
    await wrapper.find('.map-selection button').trigger('click')
    await flushPromises()
    gameOverCb?.('attacker')
    await flushPromises()

    const postCall = fetchMock.mock.calls.find((c: unknown[]) => c[0] === '/api/matches')
    expect(postCall).toBeDefined()
    const body = JSON.parse((postCall![1] as { body: string }).body)
    expect(body.mode).toBe('online')
    wrapper.unmount()
  })

  it('does not POST if game starts but mapId is never set (edge case)', async () => {
    mockMyRole = 'attacker'
    // Deliberately do NOT call startOnlineGame (no waitForGameStart mock)
    let gameOverCb!: (winner: string) => void
    mockWaitForGameOver.mockImplementation((cb: (w: string) => void) => { gameOverCb = cb })
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)

    const wrapper = mount(GameView, { attachTo: document.body })
    await flushPromises()
    gameOverCb?.('attacker')
    await flushPromises()

    const postCall = fetchMock.mock.calls.find((c: unknown[]) => c[0] === '/api/matches')
    expect(postCall).toBeUndefined()
    wrapper.unmount()
  })
})

// ── Ranked mode: no restart button ────────────────────────────────────────

describe('GameView online mode – ranked: no restart button', () => {
  function mountRankedGameOver(role: 'attacker' | 'defender') {
    mockIsRanked = true
    mockMyRole = role
    mockWaitForGameStart.mockImplementation((cb: (mapId: string) => void) => cb('flatland'))
    let gameOverCb!: (winner: string) => void
    mockWaitForGameOver.mockImplementation((cb: (w: string) => void) => { gameOverCb = cb })
    const wrapper = mount(GameView, { attachTo: document.body })
    return { wrapper, fireGameOver: (winner: string) => { gameOverCb?.(winner) } }
  }

  it('does NOT show restart button in ranked mode (attacker wins)', async () => {
    const { wrapper, fireGameOver } = mountRankedGameOver('defender')
    await flushPromises()
    fireGameOver('attacker')
    await flushPromises()

    expect(wrapper.find('.restart-btn').exists()).toBe(false)
    wrapper.unmount()
  })

  it('does NOT show restart button in ranked mode (defender wins)', async () => {
    const { wrapper, fireGameOver } = mountRankedGameOver('attacker')
    await flushPromises()
    await wrapper.find('.map-selection button').trigger('click')
    await flushPromises()
    fireGameOver('defender')
    await flushPromises()

    expect(wrapper.find('.restart-btn').exists()).toBe(false)
    wrapper.unmount()
  })

  it('still shows restart button in non-ranked online mode', async () => {
    mockIsRanked = false
    mockMyRole = 'defender'
    mockWaitForGameStart.mockImplementation((cb: (mapId: string) => void) => cb('flatland'))
    let gameOverCb!: (winner: string) => void
    mockWaitForGameOver.mockImplementation((cb: (w: string) => void) => { gameOverCb = cb })

    const wrapper = mount(GameView, { attachTo: document.body })
    await flushPromises()
    gameOverCb?.('attacker')
    await flushPromises()

    expect(wrapper.find('.restart-btn').exists()).toBe(true)
    wrapper.unmount()
  })
})
