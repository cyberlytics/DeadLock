import { describe, it, expect, vi, beforeEach } from 'vitest'
import { nextTick } from 'vue'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'

// ---------- sound-manager mock ----------
const mockPlayMusic = vi.fn()
const mockStopMusic = vi.fn()
const mockSetMusicEnabled = vi.fn()
const mockSetSfxVolume = vi.fn()
const mockSetMusicVolume = vi.fn()

vi.mock('@/utils/sound-manager', () => ({
  soundManager: {
    play: vi.fn(),
    preload: vi.fn(),
    playMusic: mockPlayMusic,
    fadeOutMusic: vi.fn(),
    stopMusic: mockStopMusic,
    setSfxVolume: mockSetSfxVolume,
    setMusicVolume: mockSetMusicVolume,
    setMuted: vi.fn(),
    setMusicMuted: vi.fn(),
    setMusicEnabled: mockSetMusicEnabled,
    handleFirstUserInteraction: vi.fn(),
    isMuted: vi.fn(() => false),
  },
}))

// ---------- vue-router mock (offline, map pre-set → skips MapSelection) ----------
vi.mock('vue-router', () => ({
  useRoute: () => ({ query: { map: 'flatland' } }),
  useRouter: () => ({ push: vi.fn() }),
}))

// ---------- lobby store mock ----------
vi.mock('@/stores/lobby', () => ({
  useLobbyStore: () => ({
    myRole: null,
    waitForGameStart: vi.fn(),
    waitForAttackerReplay: vi.fn(),
    emitAttackerReplay: vi.fn(),
    waitForDefenderReply: vi.fn(),
    emitDefenderReplay: vi.fn(),
    waitForGameOver: vi.fn(),
    emitGameOver: vi.fn(),
    onRestartVote: vi.fn(),
    waitForRestart: vi.fn(),
    resetGameChannels: vi.fn(),
    disconnect: vi.fn(),
    emitLiveFrame: vi.fn(),
    onLiveFrame: vi.fn(),
    offLiveFrame: vi.fn(),
    emitLiveShot: vi.fn(),
    onLiveShot: vi.fn(),
    offLiveShot: vi.fn(),
    emitRestartVote: vi.fn(),
    offRestartVote: vi.fn(),
  }),
}))

// ---------- GameEngine mock — captures the start() callback so tests can drive phase ----------
const mockStart = vi.fn()
vi.mock('@/game/GameEngine', () => ({
  ROUNDS_TO_WIN: 4,
  GameEngine: vi.fn().mockImplementation(() => ({
    init: vi.fn().mockResolvedValue(undefined),
    loadMap: vi.fn().mockResolvedValue(undefined),
    start: mockStart,
    destroy: vi.fn(),
  })),
}))

// ---------- child component stubs ----------
vi.mock('@/components/MapSelection.vue', () => ({
  default: { name: 'MapSelection', template: '<div />' },
}))
vi.mock('@/components/RoundProgressHUD.vue', () => ({
  default: { name: 'RoundProgressHUD', template: '<div />', props: ['roundsCompleted', 'totalRounds'] },
}))
vi.mock('@/components/LivesHUD.vue', () => ({
  default: { name: 'LivesHUD', template: '<div />', props: ['remaining', 'total'] },
}))
vi.mock('@/components/WeaponHUD.vue', () => ({
  default: { name: 'WeaponHUD', template: '<div />', props: ['state'] },
}))

const { default: GameView } = await import('@/views/GameView.vue')

beforeEach(() => {
  setActivePinia(createPinia())
  vi.clearAllMocks()
  localStorage.clear()
})

async function mountAndOpenPause() {
  const wrapper = mount(GameView, { attachTo: document.body })
  await flushPromises()
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
  await nextTick()
  return wrapper
}

describe('GameView — pause-menu music re-enable', () => {
  it('calls playMusic("attacker", 18) immediately when music is re-enabled during attacker phase', async () => {
    const wrapper = await mountAndOpenPause()

    // Phase is 'attacker' by default — toggle music off, clear mock, toggle back on
    await wrapper.find('.tweak-toggle').trigger('click')
    mockPlayMusic.mockClear()

    await wrapper.find('.tweak-toggle').trigger('click')

    expect(mockPlayMusic).toHaveBeenCalledWith('attacker', 18)

    wrapper.unmount()
  })

  it('calls playMusic("defender") immediately when music is re-enabled during defender phase', async () => {
    const wrapper = await mountAndOpenPause()

    // Drive phase to 'defender' via the onHud callback captured from engine.start()
    const onHud = mockStart.mock.calls[0]?.[2] as ((s: { phase: string }) => void) | undefined
    expect(onHud).toBeDefined()
    onHud?.({ phase: 'defender' })
    await nextTick()

    // Toggle music off, clear mock, toggle back on
    await wrapper.find('.tweak-toggle').trigger('click')
    mockPlayMusic.mockClear()

    await wrapper.find('.tweak-toggle').trigger('click')

    expect(mockPlayMusic).toHaveBeenCalledWith('defender')

    wrapper.unmount()
  })
})
