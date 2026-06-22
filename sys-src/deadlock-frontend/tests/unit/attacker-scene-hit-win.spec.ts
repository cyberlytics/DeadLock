import { describe, it, expect, vi, beforeEach } from 'vitest'

// ---------- mock sound manager ----------
const mockPlay = vi.fn()
vi.mock('@/utils/sound-manager', () => ({
  soundManager: { play: mockPlay, preload: vi.fn(), fadeOutMusic: vi.fn() },
}))

// ---------- mock PixiJS ----------
// Real Pixi v8 throws when transform properties (.x/.y) are written after destroy().
// We model that here so the test reproduces the production "frozen screen" crash:
// the fatal hit calls onFail(), GameEngine tears the scene down synchronously, yet the
// in-flight tick keeps running and writes the camera offset onto the destroyed
// worldContainer — killing the Pixi render loop, so the win screen never paints.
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
  const state = { destroyed: false }
  let _x = 0
  let _y = 0
  const c: Record<string, unknown> = {
    addChild: vi.fn(),
    removeChild: vi.fn(),
    alpha: 1,
    destroy: vi.fn(() => { state.destroyed = true }),
  }
  Object.defineProperty(c, 'x', {
    get: () => _x,
    set: (v: number) => {
      if (state.destroyed) throw new Error('Cannot set x on a destroyed Container')
      _x = v
    },
  })
  Object.defineProperty(c, 'y', {
    get: () => _y,
    set: (v: number) => {
      if (state.destroyed) throw new Error('Cannot set y on a destroyed Container')
      _y = v
    },
  })
  return c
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

describe('AttackerScene — defender win on attacker elimination', () => {
  it('reaches the win screen directly, without a TREFFER countdown and without freezing', () => {
    const recordHit = vi.fn().mockReturnValue({
      lives: { remaining: 0, total: 3 },
      eliminated: true,
    })
    // GameEngine tears the scene down synchronously when the attacker is eliminated.
    let scene: InstanceType<typeof AttackerScene>
    const onFail = vi.fn(() => scene.destroy())
    scene = new AttackerScene(
      makeApp() as never, makeMapData(), [], { remaining: 1, total: 3 },
      recordHit, vi.fn(), onFail,
    )
    scene.mount()

    const ms = scene as unknown as SceneInternals
    // Player sits on a trap so the fatal hit fires from inside the update tick.
    ms.movState = { ...createMovementState(100, 100), onGround: true }
    ms.invulnTimer = 0
    ms.spawnedTraps = [{ placement: { tileX: 1, tileY: 1, timestamp: 0 }, graphic: makeGraphics() }]

    // The frame that delivers the killing blow must complete without throwing,
    // even though the scene is destroyed before it ends.
    expect(() => runFrame(scene)).not.toThrow()

    expect(recordHit).toHaveBeenCalled()
    expect(ms.finishedByFailure).toBe(true)
    // Win screen is reached directly — no intermediate TREFFER countdown.
    expect(mockMount).not.toHaveBeenCalled()
    expect(onFail).toHaveBeenCalledTimes(1)
  })
})
