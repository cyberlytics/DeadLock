import { describe, it, expect, vi, beforeEach } from 'vitest'

// ---------- mock sound manager ----------
vi.mock('@/utils/sound-manager', () => ({
  soundManager: { play: vi.fn(), preload: vi.fn(), fadeOutMusic: vi.fn() },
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
  return { addChild: vi.fn(), removeChild: vi.fn(), x: 0, y: 0, alpha: 1, visible: true }
}

vi.mock('pixi.js', () => ({
  Application: vi.fn(),
  Container: vi.fn().mockImplementation(makeContainer),
  Graphics: vi.fn().mockImplementation(makeGraphics),
}))

// ---------- mock TileMap ----------
vi.mock('@/game/maps/TileMap', () => ({
  TileMap: vi.fn().mockImplementation(() => ({
    container: makeContainer(),
    startPosition: { x: 50, y: 400 },
    goalPosition: { x: 900, y: 400 },
    isSolid: vi.fn().mockReturnValue(false),
    isPlatform: vi.fn().mockReturnValue(false),
  })),
}))

// ---------- mock PlayerSprite ----------
vi.mock('@/game/player/PlayerSprite', () => ({
  PlayerSprite: vi.fn().mockImplementation(() => ({
    container: { x: 0, y: 0, alpha: 1 },
    update: vi.fn(),
  })),
}))

// ---------- mock CountdownOverlay (auto-fires onDone when mounted) ----------
vi.mock('@/game/ui/CountdownOverlay', () => ({
  CountdownOverlay: vi.fn().mockImplementation(
    (_app: unknown, _title: unknown, _sec: unknown, onDone: () => void) => ({
      mount: vi.fn().mockImplementation(() => onDone()),
    }),
  ),
}))

const { AttackerScene } = await import('@/game/scenes/AttackerScene')

function makeApp() {
  return {
    stage: { addChild: vi.fn(), removeChild: vi.fn() },
    screen: { width: 800, height: 600 },
    ticker: { add: vi.fn(), remove: vi.fn() },
  }
}

function makeMapData() {
  return { id: 'test', name: 'Test', width: 20, height: 15, tiles: [], startX: 1, startY: 12, goalX: 18, goalY: 12 }
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('AttackerScene — timeout', () => {
  it('calls onFail immediately when the time limit expires', () => {
    const onFail = vi.fn()
    const onComplete = vi.fn()
    const scene = new AttackerScene(
      makeApp() as never, makeMapData(), [], { remaining: 3, total: 3 },
      vi.fn(), onComplete, onFail,
      undefined, undefined,
      100,  // 100 ms time limit
    )
    scene.mount()

    // Single tick of 200 ms blows past the 100 ms limit → handleTimeout() fires
    ;(scene as unknown as { update: (dt: number, deltaMS: number) => void }).update(0.2, 200)

    expect(onFail).toHaveBeenCalledOnce()
    expect(onComplete).not.toHaveBeenCalled()
  })

  it('does not call onFail before the time limit expires', () => {
    const onFail = vi.fn()
    const scene = new AttackerScene(
      makeApp() as never, makeMapData(), [], { remaining: 3, total: 3 },
      vi.fn(), vi.fn(), onFail,
      undefined, undefined,
      1000,  // 1 s limit
    )
    scene.mount()

    // 50 ms tick — well within the limit
    ;(scene as unknown as { update: (dt: number, deltaMS: number) => void }).update(0.05, 50)

    expect(onFail).not.toHaveBeenCalled()
  })
})
