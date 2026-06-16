import { describe, it, expect, vi, beforeEach } from 'vitest'

// ---------- mock sound manager ----------
vi.mock('@/utils/sound-manager', () => ({
  soundManager: { play: vi.fn(), preload: vi.fn() },
}))

// ---------- mock PixiJS ----------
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
  g.x = 0; g.y = 0; g.rotation = 0; g.tint = 0xFFFFFF
  return g
}

function makeContainer() {
  return {
    addChild: vi.fn(),
    removeChild: vi.fn(),
    removeChildren: vi.fn().mockReturnValue([]),
    x: 0, y: 0, alpha: 1, visible: true,
    destroy: vi.fn(),
  }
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

function makeLongReplay() {
  // Long enough that the phase does not end during the test tick.
  return { frames: [], mapId: 'test', duration: 10_000 }
}

function makeLives() {
  return { remaining: 3, total: 3 }
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('DefenderScene — camera follows defender', () => {
  it('camera follows the defender player, not the attacker ghost, during the defender phase', () => {
    const app = makeApp()
    const scene = new DefenderScene(
      app as never, makeMapData(), makeLongReplay(), makeLives(), vi.fn(),
    )
    scene.mount()

    const internals = scene as unknown as {
      defMovState: { x: number; y: number }
      ghostFrame: { x: number; y: number; facing: 1 | -1 }
      ticker: ((t: { deltaMS: number }) => void) | null
      updateCameraTarget: (x: number, y: number) => void
    }

    const spy = vi.spyOn(internals, 'updateCameraTarget')

    // Trigger one game tick — this is when the camera target is decided.
    internals.ticker?.({ deltaMS: 16 })

    // Ghost is at (0, 0) because the replay has no frames (interpolate returns {x:0,y:0}).
    // Defender started at goalPosition (900, 400) and moved slightly due to gravity.
    // These must differ so the test is meaningful.
    expect(internals.defMovState.x).not.toBe(internals.ghostFrame.x)

    // The last call to updateCameraTarget must use the DEFENDER's position.
    const lastCall = spy.mock.calls.at(-1)!
    expect(lastCall[0]).toBe(internals.defMovState.x)
    expect(lastCall[1]).toBe(internals.defMovState.y)
  })
})