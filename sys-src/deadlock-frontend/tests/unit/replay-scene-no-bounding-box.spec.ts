import { describe, it, expect, vi, beforeEach } from 'vitest'
import { PLAYER_W, PLAYER_H } from '@/game/types'

function makeGraphics() {
  const g: Record<string, unknown> = {}
  g.clear = vi.fn().mockReturnValue(g)
  g.rect = vi.fn().mockReturnValue(g)
  g.fill = vi.fn().mockReturnValue(g)
  g.stroke = vi.fn().mockReturnValue(g)
  g.pivot = { set: vi.fn() }
  g.destroy = vi.fn()
  g.x = 0; g.y = 0; g.rotation = 0
  ;((globalThis as Record<string, unknown>).__graphics as unknown[]).push(g)
  return g
}

function makeContainer() {
  return { addChild: vi.fn(), removeChild: vi.fn(), destroy: vi.fn(), x: 0, y: 0, alpha: 1 }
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

const { ReplayScene } = await import('@/game/scenes/ReplayScene')

function drewPlayerBox(): boolean {
  const all = (globalThis as Record<string, unknown>).__graphics as Array<{ rect: { mock: { calls: unknown[][] } } }>
  return all.some((g) => g.rect.mock.calls.some((c) => c[2] === PLAYER_W && c[3] === PLAYER_H))
}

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

function makeReplay() {
  return {
    frames: [
      { timestamp: 0, x: 100, y: 100, facing: 1 as const, action: 'idle' as const },
      { timestamp: 1000, x: 120, y: 100, facing: 1 as const, action: 'idle' as const },
    ],
    duration: 1000,
  }
}

beforeEach(() => {
  ;(globalThis as Record<string, unknown>).__graphics = []
  vi.clearAllMocks()
})

describe('ReplayScene — no player bounding box', () => {
  it('does not draw a bounding box around the replayed player', () => {
    const scene = new ReplayScene(makeApp() as never, makeMapData() as never, makeReplay() as never, vi.fn())
    scene.mount()
    ;(scene as unknown as { update: (deltaMS: number) => void }).update(16)
    expect(drewPlayerBox()).toBe(false)
  })
})
