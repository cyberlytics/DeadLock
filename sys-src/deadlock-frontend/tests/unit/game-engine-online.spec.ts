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

// ---------- mock map glob ----------
vi.mock('../assets/maps/*.json', () => ({}))

// ---------- capture scene callbacks ----------
let capturedAttackerOnGoal: ((replay: ReplayData) => void) | null = null
let capturedAttackerOnFail: (() => void) | null = null  // covers collision death AND timeout
let capturedAttackerTimeLimit: number | null = null
let capturedAttackerOnLiveFrame: ((x: number, y: number, facing: 1 | -1) => void) | null = null
let capturedAttackerOnHudUpdate: ((s: unknown) => void) | null = null
let capturedDefenderOnComplete: ((defReplay: DefenderReplayData, defenderWon: boolean) => void) | null = null
let capturedDefenderOnLiveFrame: ((x: number, y: number, facing: 1 | -1) => void) | null = null
let capturedDefenderOnLiveShot: ((startX: number, startY: number, vx: number, vy: number) => void) | null = null
let capturedDefenderOnHudUpdate: ((s: unknown) => void) | null = null

const mockAttackerMount = vi.fn()
const mockAttackerDestroy = vi.fn()
const mockDefenderMount = vi.fn()
const mockDefenderDestroy = vi.fn()
const mockSpectatorMount = vi.fn()
const mockSpectatorUpdateLiveFrame = vi.fn()
const mockSpectatorAddLiveShotArrow = vi.fn()
const mockSpectatorDestroy = vi.fn()
let capturedCountdownOnDone: (() => void) | null = null

vi.mock('@/game/scenes/AttackerScene', () => ({
  AttackerScene: vi.fn().mockImplementation(
    (_app: unknown, _map: unknown, _defReplays: unknown,
     _initialLives: unknown, _recordHit: unknown,
     onGoal: (r: ReplayData) => void,
     onFail: () => void,  // AttackerScene calls this for both collision death and timeout
     onLiveFrame?: (x: number, y: number, f: 1 | -1) => void,
     onHudUpdate?: (s: unknown) => void,
     timeLimitMs?: number) => {
      capturedAttackerOnGoal = onGoal
      capturedAttackerOnFail = onFail
      capturedAttackerOnLiveFrame = onLiveFrame ?? null
      capturedAttackerOnHudUpdate = onHudUpdate ?? null
      capturedAttackerTimeLimit = timeLimitMs ?? null
      return { mount: mockAttackerMount, destroy: mockAttackerDestroy }
    },
  ),
}))

vi.mock('@/game/scenes/DefenderScene', () => ({
  DefenderScene: vi.fn().mockImplementation(
    (_app: unknown, _map: unknown, _replay: unknown,
     _matchLives: unknown,
     onComplete: (dr: DefenderReplayData, won: boolean) => void,
     onLiveFrame?: (x: number, y: number, f: 1 | -1) => void,
     onLiveShot?: (sx: number, sy: number, vx: number, vy: number) => void,
     onHudUpdate?: (s: unknown) => void) => {
      capturedDefenderOnComplete = onComplete
      capturedDefenderOnLiveFrame = onLiveFrame ?? null
      capturedDefenderOnLiveShot = onLiveShot ?? null
      capturedDefenderOnHudUpdate = onHudUpdate ?? null
      return { mount: mockDefenderMount, destroy: mockDefenderDestroy }
    },
  ),
}))

vi.mock('@/game/scenes/SpectatorScene', () => ({
  SpectatorScene: vi.fn().mockImplementation(() => ({
    mount: mockSpectatorMount,
    updateLiveFrame: mockSpectatorUpdateLiveFrame,
    addLiveShotArrow: mockSpectatorAddLiveShotArrow,
    destroy: mockSpectatorDestroy,
  })),
}))

vi.mock('@/game/ui/CountdownOverlay', () => ({
  CountdownOverlay: vi.fn().mockImplementation(
    (_app: unknown, _title: unknown, _sec: unknown, onDone: () => void) => {
      capturedCountdownOnDone = onDone
      return { mount: vi.fn().mockImplementation(() => { onDone() }) }
    },
  ),
}))

vi.mock('@/game/maps/TileMap', () => ({}))

const { GameEngine } = await import('@/game/GameEngine')

function makeMapData() {
  return { id: 'test', name: 'Test', width: 10, height: 10, tiles: [], startX: 0, startY: 0, goalX: 9, goalY: 9 }
}

function makeEngine() {
  const canvas = {} as HTMLCanvasElement
  const engine = new GameEngine(canvas)
  ;(engine as unknown as { mapData: unknown }).mapData = makeMapData()
  return engine
}

beforeEach(() => {
  vi.clearAllMocks()
  capturedAttackerOnGoal = null
  capturedAttackerOnFail = null
  capturedAttackerTimeLimit = null
  capturedAttackerOnLiveFrame = null
  capturedAttackerOnHudUpdate = null
  capturedDefenderOnComplete = null
  capturedDefenderOnLiveFrame = null
  capturedDefenderOnLiveShot = null
  capturedDefenderOnHudUpdate = null
  capturedCountdownOnDone = null
})

const fakeReplay: ReplayData = { frames: [], mapId: 'test', duration: 1000 }
const fakeDefReplay: DefenderReplayData = { frames: [], arrowPlacements: [], traps: [], obstacles: [], mapId: 'test', duration: 1000 }

describe('GameEngine.runAttackerRound()', () => {
  it('mounts an AttackerScene', () => {
    const engine = makeEngine()
    engine.runAttackerRound([], vi.fn(), vi.fn())
    expect(mockAttackerMount).toHaveBeenCalledOnce()
  })

  it('calls onGoal callback with replay when attacker reaches goal', () => {
    const engine = makeEngine()
    const onGoal = vi.fn()
    engine.runAttackerRound([], onGoal, vi.fn())

    capturedAttackerOnGoal!(fakeReplay)
    expect(onGoal).toHaveBeenCalledWith(fakeReplay)
  })

  // AttackerScene uses a single onFail callback for both collision death and timeout.
  // At the GameEngine boundary we verify this channel is wired correctly.
  // The timeout path is tested directly in attacker-scene-timeout.spec.ts.
  it('attacker failure (hit or timeout) calls onFail, not onGoal', () => {
    const engine = makeEngine()
    const onGoal = vi.fn()
    const onFail = vi.fn()
    engine.runAttackerRound([], onGoal, onFail)

    capturedAttackerOnFail!()
    expect(onFail).toHaveBeenCalledOnce()
    expect(onGoal).not.toHaveBeenCalled()
  })

  it('passes the 60s attacker time limit to AttackerScene', () => {
    const engine = makeEngine()
    engine.runAttackerRound([], vi.fn(), vi.fn())
    expect(capturedAttackerTimeLimit).toBe(60_000)
  })

  it('attacker onFail callback is forwarded to runAttackerRound caller', () => {
    const engine = makeEngine()
    const onFail = vi.fn()
    engine.runAttackerRound([], vi.fn(), onFail)

    capturedAttackerOnFail!()
    expect(onFail).toHaveBeenCalledOnce()
  })

  it('passes defenderReplays to AttackerScene', async () => {
    const { AttackerScene } = await import('@/game/scenes/AttackerScene')
    const engine = makeEngine()
    const defReplays = [fakeDefReplay]
    engine.runAttackerRound(defReplays, vi.fn(), vi.fn())
    // onLiveFrame and onHudUpdate are optional — may be undefined when not supplied
    expect(AttackerScene).toHaveBeenCalledWith(
      expect.anything(), expect.anything(), defReplays,
      expect.anything(), expect.any(Function),
      expect.any(Function), expect.any(Function),
      expect.toSatisfy((v: unknown) => v === undefined || typeof v === 'function'),
      expect.toSatisfy((v: unknown) => v === undefined || typeof v === 'function'),
      60_000,
      expect.toSatisfy((v: unknown) => v === undefined || typeof v === 'function'),
      expect.toSatisfy((v: unknown) => v === undefined || typeof v === 'function'),
    )
  })

  it('forwards the onLiveFrame callback to AttackerScene', () => {
    const engine = makeEngine()
    const onLiveFrame = vi.fn()
    engine.runAttackerRound([], vi.fn(), vi.fn(), onLiveFrame)
    expect(capturedAttackerOnLiveFrame).toBe(onLiveFrame)
  })

  it('forwards the onHudUpdate callback to AttackerScene', () => {
    const engine = makeEngine()
    const onHudUpdate = vi.fn()
    engine.runAttackerRound([], vi.fn(), vi.fn(), undefined, onHudUpdate)
    expect(capturedAttackerOnHudUpdate).toBe(onHudUpdate)
  })
})

describe('GameEngine.runDefenderRound()', () => {
  it('mounts a DefenderScene', () => {
    const engine = makeEngine()
    engine.runDefenderRound(fakeReplay, vi.fn())
    expect(mockDefenderMount).toHaveBeenCalledOnce()
  })

  it('forwards the defenderWon outcome reported by the DefenderScene to onComplete', () => {
    const engine = makeEngine()
    const onComplete = vi.fn()
    engine.runDefenderRound(fakeReplay, onComplete)

    // DefenderScene reports that the defender stopped the ghost.
    capturedDefenderOnComplete!(fakeDefReplay, true)
    expect(onComplete).toHaveBeenCalledWith(fakeDefReplay, true)
  })

  it('passes the attackerReplay to DefenderScene', async () => {
    const { DefenderScene } = await import('@/game/scenes/DefenderScene')
    const engine = makeEngine()
    engine.runDefenderRound(fakeReplay, vi.fn())
    expect(DefenderScene).toHaveBeenCalledWith(
      expect.anything(), expect.anything(), fakeReplay,
      expect.anything(),
      expect.any(Function),
      expect.toSatisfy((v: unknown) => v === undefined || typeof v === 'function'),
      expect.toSatisfy((v: unknown) => v === undefined || typeof v === 'function'),
      expect.toSatisfy((v: unknown) => v === undefined || typeof v === 'function'),
      expect.toSatisfy((v: unknown) => v === undefined || typeof v === 'function'),
    )
  })

  it('forwards the onLiveFrame callback to DefenderScene', () => {
    const engine = makeEngine()
    const onLiveFrame = vi.fn()
    engine.runDefenderRound(fakeReplay, vi.fn(), onLiveFrame)
    expect(capturedDefenderOnLiveFrame).toBe(onLiveFrame)
  })

  it('forwards the onLiveShot callback to DefenderScene', () => {
    const engine = makeEngine()
    const onLiveShot = vi.fn()
    engine.runDefenderRound(fakeReplay, vi.fn(), undefined, onLiveShot)
    expect(capturedDefenderOnLiveShot).toBe(onLiveShot)
  })

  it('forwards the onHudUpdate callback to DefenderScene', () => {
    const engine = makeEngine()
    const onHudUpdate = vi.fn()
    engine.runDefenderRound(fakeReplay, vi.fn(), undefined, undefined, onHudUpdate)
    expect(capturedDefenderOnHudUpdate).toBe(onHudUpdate)
  })
})

describe('GameEngine.startSpectator()', () => {
  it('mounts a SpectatorScene and returns a handle', () => {
    const engine = makeEngine()
    const handle = engine.startSpectator(null)
    expect(mockSpectatorMount).toHaveBeenCalledOnce()
    expect(handle).toHaveProperty('updateLiveFrame')
    expect(handle).toHaveProperty('addLiveShotArrow')
    expect(handle).toHaveProperty('stop')
  })

  it('handle.updateLiveFrame delegates to SpectatorScene.updateLiveFrame', () => {
    const engine = makeEngine()
    const handle = engine.startSpectator(null)
    handle.updateLiveFrame(10, 20, 1)
    expect(mockSpectatorUpdateLiveFrame).toHaveBeenCalledWith(10, 20, 1)
  })

  it('handle.addLiveShotArrow delegates to SpectatorScene.addLiveShotArrow', () => {
    const engine = makeEngine()
    const handle = engine.startSpectator(null)
    handle.addLiveShotArrow(5, 10, 300, -50)
    expect(mockSpectatorAddLiveShotArrow).toHaveBeenCalledWith(5, 10, 300, -50)
  })

  it('handle.stop destroys the SpectatorScene', () => {
    const engine = makeEngine()
    const handle = engine.startSpectator(null)
    handle.stop()
    expect(mockSpectatorDestroy).toHaveBeenCalledOnce()
  })

  it('passes the attackerReplay to SpectatorScene when spectating defender phase', async () => {
    const { SpectatorScene } = await import('@/game/scenes/SpectatorScene')
    const engine = makeEngine()
    engine.startSpectator(fakeReplay)
    expect(SpectatorScene).toHaveBeenCalledWith(
      expect.anything(), expect.anything(), fakeReplay,
    )
  })
})

describe('GameEngine.showYourTurn()', () => {
  it('mounts a CountdownOverlay and calls onDone when done', () => {
    const engine = makeEngine()
    const onDone = vi.fn()
    engine.showYourTurn(onDone)
    // CountdownOverlay mock calls onDone immediately on mount()
    expect(onDone).toHaveBeenCalledOnce()
  })
})
