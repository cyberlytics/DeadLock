import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { ReplayData, DefenderReplayData } from '@/game/types'

// ---------- mock PixiJS Application ----------
vi.mock('pixi.js', () => ({
  Application: vi.fn().mockImplementation(() => ({
    init: vi.fn().mockResolvedValue(undefined),
    stage: { addChild: vi.fn(), removeChild: vi.fn() },
    destroy: vi.fn(),
  })),
}))

// ---------- mock map glob ----------
vi.mock('../assets/maps/*.json', () => ({}), { virtual: true })

// ---------- capture scene callbacks ----------
let capturedAttackerOnGoal: ((replay: ReplayData) => void) | null = null
let capturedAttackerOnHit: (() => void) | null = null
let capturedDefenderOnComplete: ((defReplay: DefenderReplayData, defenderWon: boolean) => void) | null = null

const mockAttackerMount = vi.fn()
const mockAttackerDestroy = vi.fn()
const mockDefenderMount = vi.fn()
const mockDefenderDestroy = vi.fn()

vi.mock('@/game/scenes/AttackerScene', () => ({
  AttackerScene: vi.fn().mockImplementation(
    (_app: unknown, _map: unknown, _defReplays: unknown, onGoal: (r: ReplayData) => void, onHit: () => void) => {
      capturedAttackerOnGoal = onGoal
      capturedAttackerOnHit = onHit
      return { mount: mockAttackerMount, destroy: mockAttackerDestroy }
    },
  ),
}))

vi.mock('@/game/scenes/DefenderScene', () => ({
  DefenderScene: vi.fn().mockImplementation(
    (_app: unknown, _map: unknown, _replay: unknown, onComplete: (dr: DefenderReplayData, dw: boolean) => void) => {
      capturedDefenderOnComplete = onComplete
      return { mount: mockDefenderMount, destroy: mockDefenderDestroy }
    },
  ),
}))

// import.meta.glob mock — return empty object so loadMap isn't required for these tests
vi.mock('@/game/maps/TileMap', () => ({}))

const { GameEngine } = await import('@/game/GameEngine')

function makeMapData() {
  return { id: 'test', name: 'Test', width: 10, height: 10, tiles: [], startX: 0, startY: 0, goalX: 9, goalY: 9 }
}

function makeEngine() {
  const canvas = {} as HTMLCanvasElement
  const engine = new GameEngine(canvas)
  // inject mapData directly via cast to bypass loadMap (avoids glob resolution)
  ;(engine as unknown as { mapData: unknown }).mapData = makeMapData()
  return engine
}

beforeEach(() => {
  vi.clearAllMocks()
  capturedAttackerOnGoal = null
  capturedAttackerOnHit = null
  capturedDefenderOnComplete = null
})

const fakeReplay: ReplayData = { frames: [], mapId: 'test', duration: 1000 }
const fakeDefReplay: DefenderReplayData = { frames: [], arrows: [], mapId: 'test', duration: 1000 }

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

  it('calls onHit callback when attacker is hit', () => {
    const engine = makeEngine()
    const onHit = vi.fn()
    engine.runAttackerRound([], vi.fn(), onHit)

    capturedAttackerOnHit!()
    expect(onHit).toHaveBeenCalledOnce()
  })

  it('passes defenderReplays to AttackerScene', async () => {
    const { AttackerScene } = await import('@/game/scenes/AttackerScene')
    const engine = makeEngine()
    const defReplays = [fakeDefReplay]
    engine.runAttackerRound(defReplays, vi.fn(), vi.fn())
    expect(AttackerScene).toHaveBeenCalledWith(
      expect.anything(), expect.anything(), defReplays, expect.any(Function), expect.any(Function),
    )
  })
})

describe('GameEngine.runDefenderRound()', () => {
  it('mounts a DefenderScene', () => {
    const engine = makeEngine()
    engine.runDefenderRound(fakeReplay, vi.fn())
    expect(mockDefenderMount).toHaveBeenCalledOnce()
  })

  it('calls onComplete with defReplay and defenderWon', () => {
    const engine = makeEngine()
    const onComplete = vi.fn()
    engine.runDefenderRound(fakeReplay, onComplete)

    capturedDefenderOnComplete!(fakeDefReplay, true)
    expect(onComplete).toHaveBeenCalledWith(fakeDefReplay, true)
  })

  it('passes the attackerReplay to DefenderScene', async () => {
    const { DefenderScene } = await import('@/game/scenes/DefenderScene')
    const engine = makeEngine()
    engine.runDefenderRound(fakeReplay, vi.fn())
    expect(DefenderScene).toHaveBeenCalledWith(
      expect.anything(), expect.anything(), fakeReplay, expect.any(Function),
    )
  })
})
