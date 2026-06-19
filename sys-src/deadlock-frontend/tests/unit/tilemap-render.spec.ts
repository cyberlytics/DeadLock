import { describe, it, expect, vi, beforeEach } from 'vitest'

// Captures the text content of every Pixi Text created while building a TileMap
const textInstances: string[] = []

function makeGraphics() {
  const g: Record<string, unknown> = {}
  g.rect = vi.fn().mockReturnValue(g)
  g.fill = vi.fn().mockReturnValue(g)
  g.stroke = vi.fn().mockReturnValue(g)
  return g
}

function makeContainer() {
  return { addChild: vi.fn() }
}

vi.mock('pixi.js', () => ({
  Container: vi.fn().mockImplementation(makeContainer),
  Graphics: vi.fn().mockImplementation(makeGraphics),
  Text: vi.fn().mockImplementation((opts: { text: string }) => {
    textInstances.push(opts.text)
    return { anchor: { set: vi.fn() }, x: 0, y: 0, alpha: 1 }
  }),
}))

const { TileMap } = await import('@/game/maps/TileMap')

// 2x2 map, every tile SOLID (type 1); start top-left, goal bottom-right
function makeMapData() {
  return {
    id: 'm', name: 'M', width: 2, height: 2,
    tiles: [
      [1, 1],
      [1, 1],
    ],
    startX: 0, startY: 0, goalX: 1, goalY: 1,
  }
}

beforeEach(() => {
  textInstances.length = 0
  vi.clearAllMocks()
})

describe('TileMap rendering', () => {
  it('does not render tile-type numbers on blocks', () => {
    new TileMap(makeMapData())
    const numeric = textInstances.filter((t) => /^\d+$/.test(t))
    expect(numeric).toEqual([])
  })

  it('still renders the start (S) and goal (G) labels', () => {
    new TileMap(makeMapData())
    expect(textInstances).toContain('S')
    expect(textInstances).toContain('G')
  })
})
