import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { ReplayData, DefenderReplayData } from '@/game/types'

// ---------- mock PixiJS Application ----------
vi.mock('pixi.js', () => ({
  Application: vi.fn().mockImplementation(() => ({
    init: vi.fn().mockResolvedValue(undefined),
    stage: { addChild: vi.fn(), removeChild: vi.fn() },
    screen: { width: 800, height: 600 },
    ticker: { add: vi.fn(), remove: vi.fn() },
    destroy: vi.fn(),
  })),
}))

vi.mock('../assets/maps/*.json', () => ({}))

vi.mock('@/utils/sound-manager', () => ({
  soundManager: { play: vi.fn(), stopMusic: vi.fn(), preload: vi.fn() },
}))

// ---------- capture scene callbacks ----------
let capturedAttackerOnGoal: ((replay: ReplayData) => void) | null = null
let capturedDefenderOnComplete: ((defReplay: DefenderReplayData, defenderWon: boolean) => void) | null = null
let capturedWinScreenWinner: 'attacker' | 'defender' | null = null

const mockAttackerMount = vi.fn()
const mockDefenderMount = vi.fn()
const mockWinScreenMount = vi.fn()

vi.mock('@/game/scenes/AttackerScene', () => ({
  AttackerScene: vi.fn().mockImplementation(
    (_app: unknown, _map: unknown, _defReplays: unknown,
     _initialLives: unknown, _recordHit: unknown,
     onGoal: (r: ReplayData) => void) => {
      capturedAttackerOnGoal = onGoal
      return { mount: mockAttackerMount, destroy: vi.fn() }
    },
  ),
}))

vi.mock('@/game/scenes/DefenderScene', () => ({
  DefenderScene: vi.fn().mockImplementation(
    (_app: unknown, _map: unknown, _replay: unknown, _matchLives: unknown,
     onComplete: (dr: DefenderReplayData, won: boolean) => void) => {
      capturedDefenderOnComplete = onComplete
      return { mount: mockDefenderMount, destroy: vi.fn() }
    },
  ),
}))

vi.mock('@/game/scenes/SpectatorScene', () => ({
  SpectatorScene: vi.fn().mockImplementation(() => ({ mount: vi.fn(), destroy: vi.fn() })),
}))

// CountdownOverlay fires onDone immediately on mount → the phase flow runs synchronously.
vi.mock('@/game/ui/CountdownOverlay', () => ({
  CountdownOverlay: vi.fn().mockImplementation(
    (_app: unknown, _title: unknown, _sec: unknown, onDone: () => void) => ({
      mount: vi.fn().mockImplementation(() => { onDone() }),
    }),
  ),
}))

vi.mock('@/game/ui/WinScreen', () => ({
  WinScreen: vi.fn().mockImplementation(
    (_app: unknown, winner: 'attacker' | 'defender') => {
      capturedWinScreenWinner = winner
      return { mount: mockWinScreenMount, destroy: vi.fn() }
    },
  ),
}))

vi.mock('@/game/maps/TileMap', () => ({}))

const { GameEngine } = await import('@/game/GameEngine')
const { WinScreen } = await import('@/game/ui/WinScreen')

function makeMapData() {
  return { id: 'test', name: 'Test', width: 10, height: 10, tiles: [], startX: 0, startY: 0, goalX: 9, goalY: 9 }
}

function makeEngine() {
  const engine = new GameEngine({} as HTMLCanvasElement)
  ;(engine as unknown as { mapData: unknown }).mapData = makeMapData()
  return engine
}

const fakeReplay: ReplayData = { frames: [], mapId: 'test', duration: 1000 }
const fakeDefReplay: DefenderReplayData = {
  frames: [], arrowPlacements: [], traps: [], obstacles: [], mapId: 'test', duration: 1000,
}

beforeEach(() => {
  vi.clearAllMocks()
  capturedAttackerOnGoal = null
  capturedDefenderOnComplete = null
  capturedWinScreenWinner = null
})

describe('GameEngine local match flow — defender fails to stop the ghost', () => {
  it('shows the attacker win screen and ends the match when the defender does not stop the ghost', () => {
    const engine = makeEngine()
    engine.start(vi.fn(), vi.fn(), vi.fn())

    // Round 1: attacker reaches the goal → switch into the defender phase.
    capturedAttackerOnGoal!(fakeReplay)
    expect(capturedDefenderOnComplete).not.toBeNull()
    mockAttackerMount.mockClear()

    // Defender fails (ghost reached the goal).
    capturedDefenderOnComplete!(fakeDefReplay, false)

    expect(WinScreen).toHaveBeenCalledTimes(1)
    expect(capturedWinScreenWinner).toBe('attacker')
    // The match must NOT continue into another attacker phase.
    expect(mockAttackerMount).not.toHaveBeenCalled()
  })

  it('clears the defender HUD (transition phase) so it does not cover the win screen when the defender fails', () => {
    const engine = makeEngine()
    const onHud = vi.fn()
    engine.start(vi.fn(), vi.fn(), onHud)

    // Reach the defender phase.
    capturedAttackerOnGoal!(fakeReplay)
    onHud.mockClear()

    // Defender fails → win screen is shown. The Vue weapon/defender HUD overlay
    // (rendered only while phase === 'defender') must be cleared, otherwise it stays
    // on top of the canvas win screen and the screen looks frozen.
    capturedDefenderOnComplete!(fakeDefReplay, false)

    expect(onHud).toHaveBeenCalledWith({ phase: 'transition' })
  })

  it('continues into the next attacker phase when the defender stops the ghost', () => {
    const engine = makeEngine()
    engine.start(vi.fn(), vi.fn(), vi.fn())

    capturedAttackerOnGoal!(fakeReplay)
    mockAttackerMount.mockClear()

    // Defender succeeds (ghost stopped).
    capturedDefenderOnComplete!(fakeDefReplay, true)

    expect(WinScreen).not.toHaveBeenCalled()
    // A fresh attacker phase is mounted after the role swap.
    expect(mockAttackerMount).toHaveBeenCalledTimes(1)
  })
})
