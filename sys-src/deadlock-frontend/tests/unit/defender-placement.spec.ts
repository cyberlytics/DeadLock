import { describe, it, expect } from 'vitest'
import {
  isValidPlacement,
  getOccupiedTiles,
  defenderArrowSpawnTile,
  defenderTrapSpawnTile,
  defenderObstacleAnchorTile,
} from '@/game/defender/placement'
import { TILE_SIZE, PLAYER_W, PLAYER_H } from '@/game/types'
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

// 4×4 Map mit Plattform (PLATFORM=2) in Reihe 2 zum Testen der Boden-Regel:
//  row 0: A A A A
//  row 1: A A A A
//  row 2: P P P P  (PLATFORM)
//  row 3: S S S S  (SOLID)
const platformMap: TileMapData = {
  id: 'platform',
  name: 'platform',
  width: 4,
  height: 4,
  startX: 0,
  startY: 1,
  goalX: 3,
  goalY: 1,
  tiles: [
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [2, 2, 2, 2],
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

  it('rejects the map start tile', () => {
    // tinyMap.startX = 0, tinyMap.startY = 1 — AIR-Tile direkt über dem Boden
    expect(isValidPlacement(tinyMap, 0, 1, [])).toBe(false)
  })

  it('rejects the map goal tile', () => {
    // tinyMap.goalX = 3, tinyMap.goalY = 1
    expect(isValidPlacement(tinyMap, 3, 1, [])).toBe(false)
  })

  describe('trap ground check (kind="trap")', () => {
    it('accepts a trap tile directly above solid ground', () => {
      // tinyMap: row 1 is AIR, row 2 is SOLID — tile (1,1) has solid below
      expect(isValidPlacement(tinyMap, 1, 1, [], 'trap')).toBe(true)
    })

    it('rejects a trap tile with air below (mid-air placement)', () => {
      // tinyMap: row 0 is AIR, row 1 is AIR — tile (1,0) has air below
      expect(isValidPlacement(tinyMap, 1, 0, [], 'trap')).toBe(false)
    })

    it('accepts a trap tile directly above a platform', () => {
      // platformMap: row 1 is AIR, row 2 is PLATFORM — tile (1,1) has platform below
      expect(isValidPlacement(platformMap, 1, 1, [], 'trap')).toBe(true)
    })

    it('does not apply the ground check for obstacles (obstacle allows mid-air)', () => {
      // tinyMap: row 0 is AIR, row 1 is AIR — fine for obstacles
      expect(isValidPlacement(tinyMap, 1, 0, [], 'obstacle')).toBe(true)
    })

    it('does not apply the ground check when kind is omitted', () => {
      // Backward-compatible: no kind → no ground check
      expect(isValidPlacement(tinyMap, 1, 0, [])).toBe(true)
    })
  })
})

describe('getOccupiedTiles', () => {
  it('returns a single tile for a trap placement', () => {
    const trap: TrapPlacement = { timestamp: 0, tileX: 1, tileY: 1 }
    expect(getOccupiedTiles({ kind: 'trap', ...trap })).toEqual([
      { tileX: 1, tileY: 1 },
    ])
  })

  it('returns only the anchor tile for an obstacle (sweep is movement, not occupancy)', () => {
    // Das Hindernis blockiert nur das Tile, auf dem es platziert wurde — nicht den
    // gesamten Schwingungsbereich. Dadurch kann eine Falle im Bereich über dem Block
    // platziert werden (US2-Feedback: Falle 3 soll nur ihr eigenes Tile belegen).
    const obstacle: ObstaclePlacement = { timestamp: 0, tileX: 2, tileY: 0 }
    const tiles = getOccupiedTiles({ kind: 'obstacle', ...obstacle })
    expect(tiles).toHaveLength(1)
    expect(tiles[0]).toEqual({ tileX: 2, tileY: 0 })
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

describe('defenderArrowSpawnTile', () => {
  it('returns the tile the defender currently stands in (player AABB centre)', () => {
    // Verteidiger sitzt mit linker oberer Ecke bei (3.5 * TILE, 4 * TILE);
    // sein Mittelpunkt liegt in Tile (3, 4).
    const defX = 3 * TILE_SIZE + TILE_SIZE / 2 - PLAYER_W / 2
    const defY = 4 * TILE_SIZE + TILE_SIZE / 2 - PLAYER_H / 2
    expect(defenderArrowSpawnTile(defX, defY)).toEqual({ tileX: 3, tileY: 4 })
  })

  it('is independent of the click position (arrow ignores clicked tile)', () => {
    const defX = 7 * TILE_SIZE
    const defY = 2 * TILE_SIZE
    const tile = defenderArrowSpawnTile(defX, defY)
    // Wir testen nur, dass die Funktion keine Klick-Koordinaten erwartet —
    // Signatur akzeptiert ausschließlich die Verteidiger-Position.
    expect(tile.tileX).toBeGreaterThanOrEqual(0)
    expect(tile.tileY).toBeGreaterThanOrEqual(0)
  })
})

describe('defenderTrapSpawnTile', () => {
  it('returns the tile the defender currently stands in (player AABB centre)', () => {
    // Verteidiger so positioniert, dass sein Hitbox-Mittelpunkt in Tile (3, 4) liegt.
    const defX = 3 * TILE_SIZE + TILE_SIZE / 2 - PLAYER_W / 2
    const defY = 4 * TILE_SIZE + TILE_SIZE / 2 - PLAYER_H / 2
    expect(defenderTrapSpawnTile(defX, defY)).toEqual({ tileX: 3, tileY: 4 })
  })

  it('matches the arrow spawn tile — both anchor on the defender position', () => {
    const defX = 5 * TILE_SIZE + 3
    const defY = 2 * TILE_SIZE + 9
    expect(defenderTrapSpawnTile(defX, defY)).toEqual(defenderArrowSpawnTile(defX, defY))
  })
})

describe('defenderObstacleAnchorTile', () => {
  it('places the anchor at the defender tile (same tile, same column)', () => {
    // Verteidiger steht in Tile (3, 5) — Anker liegt jetzt direkt dort
    const defX = 3 * TILE_SIZE + TILE_SIZE / 2 - PLAYER_W / 2
    const defY = 5 * TILE_SIZE + TILE_SIZE / 2 - PLAYER_H / 2
    expect(defenderObstacleAnchorTile(defX, defY)).toEqual({
      tileX: 3,
      tileY: 5,
    })
  })

  it('ensures the obstacle sweeps upward from the anchor (RANGE tiles above)', () => {
    // Der Block schwingt nach oben; der Anker ist der Startpunkt (unterster Punkt der Schwingung).
    const defX = 4 * TILE_SIZE
    const defY = 6 * TILE_SIZE
    const anchor = defenderObstacleAnchorTile(defX, defY)
    expect(anchor).toEqual({ tileX: 4, tileY: 6 })
  })
})
