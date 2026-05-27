import { describe, it, expect } from 'vitest'
import { obstacleHitbox, intersectsObstacle } from '@/game/defender/obstacle'
import {
  TILE_SIZE,
  OBSTACLE_RANGE_TILES,
  OBSTACLE_PERIOD,
  PLAYER_H,
} from '@/game/types'

describe('obstacleHitbox', () => {
  const placement = { timestamp: 0, tileX: 4, tileY: 2 }

  it('sits exactly on the anchor tile when elapsed time relative is 0', () => {
    const box = obstacleHitbox(placement, 0)!
    expect(box.x).toBe(4 * TILE_SIZE)
    expect(box.y).toBe(2 * TILE_SIZE)
    expect(box.w).toBe(TILE_SIZE)
    expect(box.h).toBe(TILE_SIZE)
  })

  it('returns to the anchor at the start of every full period', () => {
    const box = obstacleHitbox(placement, OBSTACLE_PERIOD)!
    expect(box.y).toBeCloseTo(2 * TILE_SIZE, 1)
  })

  it('reaches the bottom of its range exactly at half period', () => {
    const box = obstacleHitbox(placement, OBSTACLE_PERIOD / 2)!
    expect(box.y).toBeCloseTo(2 * TILE_SIZE + OBSTACLE_RANGE_TILES * TILE_SIZE, 1)
  })

  it('stays within [anchor, anchor + range] vertically over a full period', () => {
    const top    = 2 * TILE_SIZE
    const bottom = top + OBSTACLE_RANGE_TILES * TILE_SIZE
    for (let t = 0; t <= OBSTACLE_PERIOD; t += OBSTACLE_PERIOD / 16) {
      const box = obstacleHitbox(placement, t)!
      expect(box.y).toBeGreaterThanOrEqual(top - 0.01)
      expect(box.y).toBeLessThanOrEqual(bottom + 0.01)
    }
  })

  it('is ignored (off-screen) before its placement timestamp', () => {
    // sub-zero relative time → vor Platzierung; Hitbox darf nicht treffen
    const before = obstacleHitbox(placement, -1)
    expect(before).toBeNull()
  })
})

describe('intersectsObstacle', () => {
  const placement = { timestamp: 0, tileX: 4, tileY: 2 }

  it('detects a ghost directly under the block at half period', () => {
    // half period → Block ist ganz unten
    const ghostX = 4 * TILE_SIZE
    const ghostY = 2 * TILE_SIZE + OBSTACLE_RANGE_TILES * TILE_SIZE
    expect(intersectsObstacle(placement, ghostX, ghostY, OBSTACLE_PERIOD / 2)).toBe(true)
  })

  it('does not detect a ghost two tiles below the resting anchor', () => {
    const ghostX = 4 * TILE_SIZE
    const ghostY = 2 * TILE_SIZE + (OBSTACLE_RANGE_TILES + 1) * TILE_SIZE + PLAYER_H
    expect(intersectsObstacle(placement, ghostX, ghostY, 0)).toBe(false)
  })

  it('returns false before placement timestamp', () => {
    const ghostX = 4 * TILE_SIZE
    const ghostY = 2 * TILE_SIZE
    expect(intersectsObstacle(placement, ghostX, ghostY, -1)).toBe(false)
  })
})
