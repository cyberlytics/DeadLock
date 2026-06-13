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
  g.x = 0
  g.y = 0
  g.rotation = 0
  return g
}

function makeContainer() {
  return { addChild: vi.fn(), x: 0, y: 0, alpha: 1 }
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
    container: { x: 0, y: 0, alpha: 1, scaleX: 1 },
    update: vi.fn(),
  })),
}))

// ---------- mock CountdownOverlay ----------
vi.mock('@/game/ui/CountdownOverlay', () => ({
  CountdownOverlay: vi.fn().mockImplementation(() => ({
    mount: vi.fn(),
  })),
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

function makeLives() {
  return { remaining: 3, total: 3 }
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('AttackerScene — jump sounds', () => {
  it('plays jump sound when attacker leaves the ground (normal jump)', () => {
    const app = makeApp()
    const scene = new AttackerScene(
      app as never, makeMapData(), [], makeLives(),
      vi.fn(), vi.fn(), vi.fn(),
    )
    scene.mount()

    // Force movState to grounded + upward velocity start (as if just jumped)
    const ms = (scene as unknown as Record<string, unknown>)
    ms.movState = {
      ...createMovementState(50, 400),
      onGround: true,
      vy: 0,
      boostAvailable: false,
      jumpWasHeld: false,
      jumpEdgeAge: Number.POSITIVE_INFINITY,
    }
    ms.input = { left: false, right: false, jump: true, dash: false }

    mockPlay.mockClear()
    ;(scene as unknown as { update: (dt: number, deltaMS: number) => void }).update(0.016, 16)

    expect(mockPlay).toHaveBeenCalledWith('jump')
  })

  it('plays jump sound on double-jump (boostAvailable consumed mid-air)', () => {
    const app = makeApp()
    const scene = new AttackerScene(
      app as never, makeMapData(), [], makeLives(),
      vi.fn(), vi.fn(), vi.fn(),
    )
    scene.mount()

    const ms = (scene as unknown as Record<string, unknown>)
    // Simulate: mid-air state after a normal jump, boost not yet used
    ms.movState = {
      ...createMovementState(50, 300),
      onGround: false,
      vy: -150,
      boostAvailable: true,
      jumpWasHeld: false,        // key was released between jumps
      jumpEdgeAge: 0.05,         // short time since key was last released
    }
    // Press jump again in mid-air → triggers double-jump
    ms.input = { left: false, right: false, jump: true, dash: false }

    mockPlay.mockClear()
    ;(scene as unknown as { update: (dt: number, deltaMS: number) => void }).update(0.016, 16)

    expect(mockPlay).toHaveBeenCalledWith('jump')
  })

  it('does not play jump sound when holding jump mid-air without a new edge', () => {
    const app = makeApp()
    const scene = new AttackerScene(
      app as never, makeMapData(), [], makeLives(),
      vi.fn(), vi.fn(), vi.fn(),
    )
    scene.mount()

    const ms = (scene as unknown as Record<string, unknown>)
    // Already consumed boost, still mid-air, holding jump (not a new edge)
    ms.movState = {
      ...createMovementState(50, 300),
      onGround: false,
      vy: -50,
      boostAvailable: false,
      jumpWasHeld: true,        // was already held → no edge
      jumpEdgeAge: 0.1,
    }
    ms.input = { left: false, right: false, jump: true, dash: false }

    mockPlay.mockClear()
    ;(scene as unknown as { update: (dt: number, deltaMS: number) => void }).update(0.016, 16)

    expect(mockPlay).not.toHaveBeenCalledWith('jump')
  })
})
