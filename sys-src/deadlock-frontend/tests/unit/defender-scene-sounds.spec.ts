import { describe, it, expect, vi, beforeEach } from 'vitest'

// ---------- mock sound manager ----------
const mockPlay = vi.fn()
vi.mock('@/utils/sound-manager', () => ({
  soundManager: { play: mockPlay, preload: vi.fn() },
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
  g.x = 0; g.y = 0; g.rotation = 0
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
    canvas: { addEventListener: vi.fn() },
  }
}

function makeMapData() {
  return {
    id: 'test', name: 'Test',
    width: 20, height: 15,
    tiles: [], startX: 1, startY: 12, goalX: 18, goalY: 12,
  }
}

function makeReplay() {
  return { frames: [], mapId: 'test', duration: 0 }
}

function makeLives() {
  return { remaining: 3, total: 3 }
}

type SceneInternals = {
  activeArrows: { x: number; y: number; vx: number; vy: number; graphic: ReturnType<typeof makeGraphics> }[]
  ghostFrame: { x: number; y: number; facing: 1 | -1 }
  finished: boolean
  updateArrows: (dt: number) => void
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('DefenderScene — ghost hit sounds', () => {
  it('plays ghostHit and ghostDie when an arrow hits the ghost', () => {
    const app = makeApp()
    const scene = new DefenderScene(
      app as never, makeMapData(), makeReplay(), makeLives(), vi.fn(),
    )
    scene.mount()

    const internals = scene as unknown as SceneInternals
    // Place ghost and arrow at the same spot → guaranteed intersection
    internals.ghostFrame = { x: 100, y: 100, facing: 1 }
    internals.activeArrows = [{
      x: 100, y: 100, vx: 300, vy: 0, graphic: makeGraphics() as never,
    }]

    internals.updateArrows(0.016)

    expect(mockPlay).toHaveBeenCalledWith('ghostHit')
    expect(mockPlay).toHaveBeenCalledWith('ghostDie')
  })

  it('does NOT play arrowHit redundantly when ghost is hit (arrow sound already plays on placement)', () => {
    const app = makeApp()
    const scene = new DefenderScene(
      app as never, makeMapData(), makeReplay(), makeLives(), vi.fn(),
    )
    scene.mount()

    const internals = scene as unknown as SceneInternals
    internals.ghostFrame = { x: 100, y: 100, facing: 1 }
    internals.activeArrows = [{
      x: 100, y: 100, vx: 300, vy: 0, graphic: makeGraphics() as never,
    }]

    internals.updateArrows(0.016)

    expect(mockPlay).not.toHaveBeenCalledWith('arrowHit')
  })
})
