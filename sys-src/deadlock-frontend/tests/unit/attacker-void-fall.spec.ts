import { describe, it, expect, vi, beforeEach } from 'vitest'

// ---------- mock sound manager ----------
const mockPlay = vi.fn()
vi.mock('@/utils/sound-manager', () => ({
  soundManager: { play: mockPlay, preload: vi.fn(), fadeOutMusic: vi.fn() },
}))

// ---------- mock PixiJS ----------
function makeGraphics() {
  const g: Record<string, unknown> = {}
  g.clear = vi.fn().mockReturnValue(g)
  g.rect = vi.fn().mockReturnValue(g)
  g.fill = vi.fn().mockReturnValue(g)
  g.stroke = vi.fn().mockReturnValue(g)
  g.pivot = { set: vi.fn() }
  g.destroy = vi.fn()
  g.x = 0
  g.y = 0
  g.rotation = 0
  return g
}

function makeContainer() {
  return { addChild: vi.fn(), removeChild: vi.fn(), x: 0, y: 0, alpha: 1 }
}

vi.mock('pixi.js', () => ({
  Application: vi.fn(),
  Container: vi.fn().mockImplementation(makeContainer),
  Graphics: vi.fn().mockImplementation(makeGraphics),
}))

// ---------- mock TileMap ----------
const START = { x: 50, y: 400 }
vi.mock('@/game/maps/TileMap', () => ({
  TileMap: vi.fn().mockImplementation(() => ({
    container: makeContainer(),
    startPosition: START,
    goalPosition: { x: 900, y: 400 },
    isSolid: vi.fn().mockReturnValue(false),
    isPlatform: vi.fn().mockReturnValue(false),
  })),
}))

// ---------- mock PlayerSprite ----------
vi.mock('@/game/player/PlayerSprite', () => ({
  PlayerSprite: vi.fn().mockImplementation(() => ({
    container: { x: 0, y: 0, alpha: 1, scaleX: 1 },
    update: vi.fn(),
  })),
}))

// ---------- mock CountdownOverlay ----------
const mockMount = vi.fn()
vi.mock('@/game/ui/CountdownOverlay', () => ({
  CountdownOverlay: vi.fn().mockImplementation(() => ({ mount: mockMount })),
}))

const { AttackerScene } = await import('@/game/scenes/AttackerScene')
const { createMovementState } = await import('@/game/physics/Movement')

function makeApp() {
  return {
    stage: { addChild: vi.fn(), removeChild: vi.fn() },
    screen: { width: 800, height: 600 },
    ticker: { add: vi.fn(), remove: vi.fn() },
  }
}

// height 15 → worldHeight = 15 * 64 = 960
function makeMapData() {
  return {
    id: 'test', name: 'Test',
    width: 20, height: 15,
    tiles: [], startX: 1, startY: 12, goalX: 18, goalY: 12,
  }
}

type SceneInternals = Record<string, unknown>
function runFrame(scene: unknown) {
  ;(scene as { update: (dt: number, deltaMS: number) => void }).update(0.016, 16)
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('AttackerScene — falling into the void', () => {
  it('loses a life and respawns at the start when the player falls below the map', () => {
    const recordHit = vi.fn().mockReturnValue({
      lives: { remaining: 2, total: 3 },
      eliminated: false,
    })
    const onFail = vi.fn()
    const scene = new AttackerScene(
      makeApp() as never, makeMapData(), [], { remaining: 3, total: 3 },
      recordHit, vi.fn(), onFail,
    )
    scene.mount()

    const ms = scene as unknown as SceneInternals
    // player is well below the map bottom (worldHeight = 960)
    ms.movState = { ...createMovementState(50, 2000), onGround: false }

    runFrame(scene)

    expect(recordHit).toHaveBeenCalledTimes(1)
    expect(mockPlay).toHaveBeenCalledWith('die')
    expect(onFail).not.toHaveBeenCalled()
    // respawned back at the start position
    expect((ms.movState as { x: number; y: number }).x).toBe(START.x)
    expect((ms.movState as { x: number; y: number }).y).toBe(START.y)
  })

  it('ends the round when the fatal fall takes the last life', () => {
    const recordHit = vi.fn().mockReturnValue({
      lives: { remaining: 0, total: 3 },
      eliminated: true,
    })
    const onFail = vi.fn()
    const scene = new AttackerScene(
      makeApp() as never, makeMapData(), [], { remaining: 1, total: 3 },
      recordHit, vi.fn(), onFail,
    )
    scene.mount()

    const ms = scene as unknown as SceneInternals
    ms.movState = { ...createMovementState(50, 2000), onGround: false }

    runFrame(scene)

    expect(recordHit).toHaveBeenCalledTimes(1)
    expect(mockPlay).toHaveBeenCalledWith('die')
    expect(mockMount).toHaveBeenCalled() // elimination countdown shown
    expect(ms.finishedByFailure).toBe(true)
    // not respawned — player stays in the void, round is over
    expect((ms.movState as { y: number }).y).not.toBe(START.y)
  })

  it('does not lose a life while the player is within the map bounds', () => {
    const recordHit = vi.fn().mockReturnValue({
      lives: { remaining: 2, total: 3 },
      eliminated: false,
    })
    const scene = new AttackerScene(
      makeApp() as never, makeMapData(), [], { remaining: 3, total: 3 },
      recordHit, vi.fn(), vi.fn(),
    )
    scene.mount()

    const ms = scene as unknown as SceneInternals
    ms.movState = { ...createMovementState(50, 400), onGround: true }

    runFrame(scene)

    expect(recordHit).not.toHaveBeenCalled()
    expect(mockPlay).not.toHaveBeenCalledWith('die')
  })
})
