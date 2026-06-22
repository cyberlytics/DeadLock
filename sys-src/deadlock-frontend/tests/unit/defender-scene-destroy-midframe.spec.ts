import { describe, it, expect, vi, beforeEach } from 'vitest'

// ---------- mock sound manager ----------
vi.mock('@/utils/sound-manager', () => ({
  soundManager: { play: vi.fn(), preload: vi.fn() },
}))

// ---------- mock PixiJS ----------
// Real Pixi v8 throws when transform properties (.x/.y) are written after destroy().
// We model that here so the test reproduces the production "frozen screen" crash:
// finish() tears the scene down synchronously (GameEngine destroys it in onComplete),
// yet the in-flight ticker keeps running and writes the camera offset onto the
// already-destroyed worldContainer.
function makeGraphics() {
  const g: Record<string, unknown> = {}
  g.clear = vi.fn().mockReturnValue(g)
  g.rect = vi.fn().mockReturnValue(g)
  g.fill = vi.fn().mockReturnValue(g)
  g.stroke = vi.fn().mockReturnValue(g)
  g.poly = vi.fn().mockReturnValue(g)
  g.circle = vi.fn().mockReturnValue(g)
  g.pivot = { set: vi.fn() }
  g.destroy = vi.fn()
  g.x = 0; g.y = 0; g.rotation = 0; g.tint = 0xffffff
  return g
}

function makeContainer() {
  const state = { destroyed: false }
  let _x = 0
  let _y = 0
  const c: Record<string, unknown> = {
    addChild: vi.fn(),
    removeChild: vi.fn(),
    removeChildren: vi.fn().mockReturnValue([]),
    alpha: 1,
    visible: true,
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

vi.mock('@/game/maps/TileMap', () => ({
  TileMap: vi.fn().mockImplementation(() => ({
    container: makeContainer(),
    startPosition: { x: 50, y: 400 },
    goalPosition: { x: 900, y: 400 },
    isSolid: vi.fn().mockReturnValue(false),
    isPlatform: vi.fn().mockReturnValue(false),
  })),
}))

vi.mock('@/game/player/PlayerSprite', () => ({
  PlayerSprite: vi.fn().mockImplementation(() => ({
    container: { x: 0, y: 0, alpha: 1 },
    update: vi.fn(),
  })),
}))

const { DefenderScene } = await import('@/game/scenes/DefenderScene')

function makeApp() {
  return {
    stage: { addChild: vi.fn(), removeChild: vi.fn() },
    screen: { width: 800, height: 600 },
    ticker: { add: vi.fn(), remove: vi.fn() },
    canvas: { addEventListener: vi.fn(), removeEventListener: vi.fn() },
  }
}

function makeMapData() {
  return {
    id: 'test', name: 'Test',
    width: 20, height: 15,
    tiles: [], startX: 1, startY: 12, goalX: 18, goalY: 12,
  }
}

function makeLives() {
  return { remaining: 3, total: 3 }
}

type SceneInternals = { ticker: ((t: { deltaMS: number }) => void) | null }

beforeEach(() => {
  vi.clearAllMocks()
})

describe('DefenderScene — survives a synchronous destroy during the finishing frame', () => {
  it('does not throw (no frozen screen) when onComplete destroys the scene as the ghost reaches the goal', () => {
    // duration 0 → the very first tick finishes the phase with the ghost "at the goal".
    // GameEngine tears the scene down synchronously inside onComplete; the in-flight tick
    // must not touch the destroyed worldContainer afterwards.
    let scene: InstanceType<typeof DefenderScene>
    scene = new DefenderScene(
      makeApp() as never, makeMapData(), { frames: [], mapId: 'test', duration: 0 },
      makeLives(),
      () => { scene.destroy() },
    )
    scene.mount()

    const internals = scene as unknown as SceneInternals
    expect(() => internals.ticker?.({ deltaMS: 16 })).not.toThrow()
  })
})
