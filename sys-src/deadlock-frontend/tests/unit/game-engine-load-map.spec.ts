import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

// ---------- mock PixiJS ----------
vi.mock('pixi.js', () => ({
  Application: vi.fn().mockImplementation(() => ({
    init: vi.fn().mockResolvedValue(undefined),
    stage: { addChild: vi.fn(), removeChild: vi.fn() },
    screen: { width: 800, height: 600 },
    ticker: { add: vi.fn(), remove: vi.fn() },
    destroy: vi.fn(),
  })),
}))

// ---------- local map glob: only 'flatland' exists locally ----------
vi.mock('../assets/maps/*.json', () => ({
  '../assets/maps/flatland.json': () =>
    Promise.resolve({ default: { width: 3, height: 2, tiles: [[0]], startX: 0, startY: 0, goalX: 2, goalY: 1 } }),
}), { virtual: true })

const backendMap = {
  _id: 'abc123def456abc123def456',
  title: 'Custom Map',
  cols: 3,
  rows: 2,
  tiles: [3, 1, 0, 0, 1, 4],
}

function mockFetch(status: number, body: unknown) {
  return vi.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  })
}

import { GameEngine } from '@/game/GameEngine'

let engine: GameEngine

beforeEach(() => {
  engine = new GameEngine(document.createElement('canvas'))
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('GameEngine.loadMap — local maps', () => {
  it('loads a known local map without calling fetch', async () => {
    const fetchSpy = mockFetch(200, backendMap)
    vi.stubGlobal('fetch', fetchSpy)
    await engine.loadMap('flatland')
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('throws for an unknown local map id when no backend fetch is configured', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    await expect(engine.loadMap('does-not-exist')).rejects.toThrow()
  })
})

describe('GameEngine.loadMap — backend fallback', () => {
  it('fetches GET /api/maps/:id when map id is not in local glob', async () => {
    const fetchSpy = mockFetch(200, backendMap)
    vi.stubGlobal('fetch', fetchSpy)
    await engine.loadMap('abc123def456abc123def456')
    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/maps/abc123def456abc123def456',
      expect.objectContaining({ credentials: 'include' }),
    )
  })

  it('sets mapData from the backend response after conversion', async () => {
    vi.stubGlobal('fetch', mockFetch(200, backendMap))
    await engine.loadMap('abc123def456abc123def456')
    // If mapData was set, start() should not throw due to missing mapData
    // We verify indirectly: no error thrown and the engine holds data
    expect(engine['mapData']).not.toBeNull()
  })

  it('throws when the backend returns 404', async () => {
    vi.stubGlobal('fetch', mockFetch(404, { error: 'Not found' }))
    await expect(engine.loadMap('abc123def456abc123def456')).rejects.toThrow()
  })

  it('throws NETWORK_ERROR when fetch rejects', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    await expect(engine.loadMap('abc123def456abc123def456')).rejects.toThrow('NETWORK_ERROR')
  })
})
