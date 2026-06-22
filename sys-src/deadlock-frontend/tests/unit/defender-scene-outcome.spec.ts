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
  g.x = 0; g.y = 0; g.rotation = 0; g.tint = 0xffffff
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

function makeLives() {
  return { remaining: 3, total: 3 }
}

type SceneInternals = {
  activeArrows: { x: number; y: number; vx: number; vy: number; graphic: ReturnType<typeof makeGraphics> }[]
  ghostFrame: { x: number; y: number; facing: 1 | -1 }
  ticker: ((t: { deltaMS: number }) => void) | null
  updateArrows: (dt: number) => void
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('DefenderScene — reports the round outcome via onComplete', () => {
  it('reports defenderWon=true when the defender stops the ghost (arrow hit)', () => {
    const onComplete = vi.fn()
    const scene = new DefenderScene(
      makeApp() as never, makeMapData(), { frames: [], mapId: 'test', duration: 10_000 },
      makeLives(), onComplete,
    )
    scene.mount()

    const internals = scene as unknown as SceneInternals
    // Place ghost and arrow at the same spot → guaranteed intersection → defender stops the ghost
    internals.ghostFrame = { x: 100, y: 100, facing: 1 }
    internals.activeArrows = [{
      x: 100, y: 100, vx: 300, vy: 0, graphic: makeGraphics() as never,
    }]

    internals.updateArrows(0.016)

    expect(onComplete).toHaveBeenCalledWith(expect.anything(), true)
  })

  it('reports defenderWon=false when the ghost reaches the goal (replay fully played back)', () => {
    const onComplete = vi.fn()
    const scene = new DefenderScene(
      // duration 0 → the very first tick pushes replayElapsed past the replay end with no hit
      makeApp() as never, makeMapData(), { frames: [], mapId: 'test', duration: 0 },
      makeLives(), onComplete,
    )
    scene.mount()

    const internals = scene as unknown as SceneInternals
    internals.ticker?.({ deltaMS: 16 })

    expect(onComplete).toHaveBeenCalledWith(expect.anything(), false)
  })
})
