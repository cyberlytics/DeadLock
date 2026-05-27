import { describe, it, expect } from 'vitest'
import {
  isValidPlacement,
  getOccupiedTiles,
} from '@/game/defender/placement'
import type { TileMapData, ObstaclePlacement, TrapPlacement } from '@/game/types'
import { OBSTACLE_RANGE_TILES } from '@/game/types'

// 4x3 Map: Boden (SOLID) ganz unten, oben Luft
//  row 0: A A A A
//  row 1: A A A A
//  row 2: S S S S
const tinyMap: TileMapData = {
  id: 'tiny',
  name: 'tiny',
  width: 4,
  height: 3,
  startX: 0,
  startY: 1,
  goalX: 3,
  goalY: 1,
  tiles: [
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [1, 1, 1, 1],
  ],
}

describe('isValidPlacement', () => {
  it('accepts an empty AIR tile inside the map with no occupants', () => {
    expect(isValidPlacement(tinyMap, 1, 1, [])).toBe(true)
  })

  it('rejects a SOLID tile (only AIR tiles are valid)', () => {
    expect(isValidPlacement(tinyMap, 0, 2, [])).toBe(false)
  })

  it('rejects negative tile coordinates', () => {
    expect(isValidPlacement(tinyMap, -1, 1, [])).toBe(false)
    expect(isValidPlacement(tinyMap, 1, -1, [])).toBe(false)
  })

  it('rejects tile coordinates past the map bounds', () => {
    expect(isValidPlacement(tinyMap, 4, 1, [])).toBe(false)
    expect(isValidPlacement(tinyMap, 1, 3, [])).toBe(false)
  })

  it('rejects an AIR tile that is already occupied by another placement', () => {
    const occupied = [{ tileX: 2, tileY: 1 }]
    expect(isValidPlacement(tinyMap, 2, 1, occupied)).toBe(false)
  })

  it('does not block placement on adjacent tiles', () => {
    const occupied = [{ tileX: 1, tileY: 1 }]
    expect(isValidPlacement(tinyMap, 2, 1, occupied)).toBe(true)
  })
})

describe('getOccupiedTiles', () => {
  it('returns a single tile for a trap placement', () => {
    const trap: TrapPlacement = { timestamp: 0, tileX: 1, tileY: 1 }
    expect(getOccupiedTiles({ kind: 'trap', ...trap })).toEqual([
      { tileX: 1, tileY: 1 },
    ])
  })

  it('returns all swept tiles for an obstacle (anchor + range below)', () => {
    const obstacle: ObstaclePlacement = { timestamp: 0, tileX: 2, tileY: 0 }
    const tiles = getOccupiedTiles({ kind: 'obstacle', ...obstacle })
    expect(tiles).toHaveLength(OBSTACLE_RANGE_TILES + 1)
    expect(tiles[0]).toEqual({ tileX: 2, tileY: 0 })
    expect(tiles[tiles.length - 1]).toEqual({ tileX: 2, tileY: OBSTACLE_RANGE_TILES })
  })

  it('returns no occupied tiles for an arrow (projectile does not block)', () => {
    expect(
      getOccupiedTiles({
        kind: 'arrow',
        timestamp: 0,
        tileX: 1,
        tileY: 1,
        direction: 1,
      }),
    ).toEqual([])
  })
})
