import { describe, it, expect } from 'vitest'
import {
  obstacleHitbox,
  intersectsObstacle,
  ghostHitByObstacles,
  isObstacleCrush,
  ghostCrushedByObstacles,
  obstacleContactSide,
  obstacleSlammedBetween,
} from '@/game/defender/obstacle'
import {
  TILE_SIZE,
  OBSTACLE_RANGE_TILES,
  OBSTACLE_PERIOD,
  PLAYER_W,
  PLAYER_H,
} from '@/game/types'

describe('obstacleHitbox', () => {
  // Anker liegt am Verteidiger-Tile (tileY=2). Der Block startet hier und
  // schwingt nach oben — Slam wenn er an den Anker zurückkehrt (t=P, 2P, …).
  const placement = { timestamp: 0, tileX: 4, tileY: 2 }

  it('sits exactly on the anchor tile when elapsed time relative is 0', () => {
    const box = obstacleHitbox(placement, 0)!
    expect(box.x).toBe(4 * TILE_SIZE)
    expect(box.y).toBe(2 * TILE_SIZE)
    expect(box.w).toBe(TILE_SIZE)
    expect(box.h).toBe(TILE_SIZE)
  })

  it('returns to the anchor at the start of every full period (Slam-Moment)', () => {
    const box = obstacleHitbox(placement, OBSTACLE_PERIOD)!
    expect(box.y).toBeCloseTo(2 * TILE_SIZE, 1)
  })

  it('reaches the top of its arc exactly at half period (RANGE tiles above anchor)', () => {
    const box = obstacleHitbox(placement, OBSTACLE_PERIOD / 2)!
    expect(box.y).toBeCloseTo(2 * TILE_SIZE - OBSTACLE_RANGE_TILES * TILE_SIZE, 1)
  })

  it('stays within [anchor - range, anchor] vertically over a full period', () => {
    const bottom = 2 * TILE_SIZE
    const top    = bottom - OBSTACLE_RANGE_TILES * TILE_SIZE
    for (let t = 0; t <= OBSTACLE_PERIOD; t += OBSTACLE_PERIOD / 16) {
      const box = obstacleHitbox(placement, t)!
      expect(box.y).toBeGreaterThanOrEqual(top - 0.01)
      expect(box.y).toBeLessThanOrEqual(bottom + 0.01)
    }
  })

  it('is ignored (off-screen) before its placement timestamp', () => {
    const before = obstacleHitbox(placement, -1)
    expect(before).toBeNull()
  })
})

describe('intersectsObstacle', () => {
  // Anker bei tileY=2; Block schwingt nach oben bis tileY=2-RANGE.
  const placement = { timestamp: 0, tileX: 4, tileY: 2 }

  it('detects a ghost at the anchor position at t=0 (block starts at anchor)', () => {
    // t=0 → Block liegt am Anker
    const ghostX = 4 * TILE_SIZE
    const ghostY = 2 * TILE_SIZE - PLAYER_H + 1  // Spieler-Kopf 1px in Block
    expect(intersectsObstacle(placement, ghostX, ghostY, 0)).toBe(true)
  })

  it('does not detect a ghost far below the anchor', () => {
    const ghostX = 4 * TILE_SIZE
    const ghostY = 2 * TILE_SIZE + 2 * TILE_SIZE  // unterhalb des Ankers
    expect(intersectsObstacle(placement, ghostX, ghostY, 0)).toBe(false)
  })

  it('detects a ghost at the top of the arc at half period', () => {
    // half period → Block ist ganz oben (anchor - RANGE)
    const ghostX = 4 * TILE_SIZE
    const ghostY = (2 - OBSTACLE_RANGE_TILES) * TILE_SIZE
    expect(intersectsObstacle(placement, ghostX, ghostY, OBSTACLE_PERIOD / 2)).toBe(true)
  })

  it('returns false before placement timestamp', () => {
    const ghostX = 4 * TILE_SIZE
    const ghostY = 2 * TILE_SIZE
    expect(intersectsObstacle(placement, ghostX, ghostY, -1)).toBe(false)
  })
})

describe('obstacleContactSide', () => {
  // Block ruht (elapsed 0) auf Anker-Tile (4, 2); Hitbox = (256, 128, 64, 64)
  const placement = { timestamp: 0, tileX: 4, tileY: 2 }

  it('returns "none" without overlap', () => {
    const farX = 10 * TILE_SIZE
    const farY = 10 * TILE_SIZE
    expect(obstacleContactSide(placement, farX, farY, 0)).toBe('none')
  })

  it('returns "none" before the placement timestamp', () => {
    expect(obstacleContactSide(placement, 4 * TILE_SIZE, 2 * TILE_SIZE, -1)).toBe('none')
  })

  it('returns "top" when the player stands on the block', () => {
    // Spieler so positioniert, dass Unterkante 1px in den Block einsinkt
    const playerX = 4 * TILE_SIZE + (TILE_SIZE - PLAYER_W) / 2
    const playerY = 2 * TILE_SIZE - PLAYER_H + 1
    expect(obstacleContactSide(placement, playerX, playerY, 0)).toBe('top')
  })

  it('returns "bottom" when the block presses down on the player from above', () => {
    // Spieler steckt mit dem Kopf 1px unter der Block-Unterkante
    const playerX = 4 * TILE_SIZE + (TILE_SIZE - PLAYER_W) / 2
    const playerY = 2 * TILE_SIZE + TILE_SIZE - 1
    expect(obstacleContactSide(placement, playerX, playerY, 0)).toBe('bottom')
  })

  it('returns "horizontal" when the player walks into the side', () => {
    // Spieler greift seitlich in den Block hinein, vertikal komplett überlappend
    const playerX = 4 * TILE_SIZE + TILE_SIZE - 2  // 2px Seiten-Overlap rechts
    const playerY = 2 * TILE_SIZE + TILE_SIZE / 2 - PLAYER_H / 2 // vertikal mittig
    expect(obstacleContactSide(placement, playerX, playerY, 0)).toBe('horizontal')
  })
})

describe('obstacleSlammedBetween', () => {
  // Block schwingt nach oben und kehrt nach einer vollen Periode (t=P) zum Anker
  // zurück — das ist der Slam-Moment. Der Dust-Effekt feuert genau einmal pro Zyklus.
  const placement = { timestamp: 0, tileX: 4, tileY: 2 }
  const period = OBSTACLE_PERIOD

  it('detects a slam when the frame window crosses the end of a full period (return to anchor)', () => {
    expect(obstacleSlammedBetween(placement, period - 100, period + 100)).toBe(true)
  })

  it('does not fire while the block is rising (first half)', () => {
    expect(obstacleSlammedBetween(placement, 0, period / 2 - 100)).toBe(false)
  })

  it('does not fire at the top of the arc (half period)', () => {
    expect(obstacleSlammedBetween(placement, period / 2 - 100, period / 2 + 100)).toBe(false)
  })

  it('does not fire while the block is descending toward the anchor (second half)', () => {
    expect(obstacleSlammedBetween(placement, period / 2 + 100, period - 100)).toBe(false)
  })

  it('fires once per cycle (second slam at 2×period)', () => {
    expect(obstacleSlammedBetween(placement, 2 * period - 100, 2 * period + 100)).toBe(true)
  })

  it('fires when the window ends exactly on the period boundary', () => {
    expect(obstacleSlammedBetween(placement, period - 1, period)).toBe(true)
    expect(obstacleSlammedBetween(placement, period, period + 1)).toBe(false)
  })

  it('never fires before the placement timestamp', () => {
    const late = { timestamp: 5_000, tileX: 4, tileY: 2 }
    expect(obstacleSlammedBetween(late, period - 100, period + 100)).toBe(false)
  })

  it('respects the placement timestamp as cycle origin', () => {
    const late = { timestamp: 5_000, tileX: 4, tileY: 2 }
    expect(obstacleSlammedBetween(late, 5_000 + period - 100, 5_000 + period + 100)).toBe(true)
  })

  it('does not fire at t=0 (start placement is not a slam)', () => {
    expect(obstacleSlammedBetween(placement, -1, 1)).toBe(false)
  })
})

describe('ghostHitByObstacles', () => {
  const ghostX = 4 * TILE_SIZE
  const ghostY = 2 * TILE_SIZE - PLAYER_H + 1

  it('returns true when the ghost overlaps any obstacle in the list', () => {
    const placements = [
      { timestamp: 0, tileX: 0, tileY: 10 },  // weit weg
      { timestamp: 0, tileX: 4, tileY: 2 },    // trifft den Geist
    ]
    expect(ghostHitByObstacles(placements, ghostX, ghostY, 0)).toBe(true)
  })

  it('returns false when no obstacle overlaps the ghost', () => {
    const placements = [
      { timestamp: 0, tileX: 0, tileY: 10 },
      { timestamp: 0, tileX: 8, tileY: 2 },
    ]
    expect(ghostHitByObstacles(placements, ghostX, ghostY, 0)).toBe(false)
  })

  it('returns false for an empty obstacle list', () => {
    expect(ghostHitByObstacles([], ghostX, ghostY, 0)).toBe(false)
  })

  it('respects placement timestamp — obstacle not yet active does not count as a hit', () => {
    const placements = [{ timestamp: 5_000, tileX: 4, tileY: 2 }]
    expect(ghostHitByObstacles(placements, ghostX, ghostY, 4_999)).toBe(false)
  })
})

// Für isObstacleCrush und ghostCrushedByObstacles:
// Block bei tileX=4, tileY=2 (t=0): Hitbox {x:256, y:128, w:64, h:64}, ocy=160
// 'bottom'-Position (Spieler UNTER Block): playerX=270, playerY=191 → footRow=3, col=4
// 'top'-Position    (Spieler ÜBER Block):  playerX=270, playerY=73  → headRow=1, col=4
// 'horizontal'-Position:                   playerX=318, playerY=132

describe('isObstacleCrush', () => {
  const placement = { timestamp: 0, tileX: 4, tileY: 2 }
  // 'bottom': Obstacle oben, drückt Spieler nach unten → Boden-Tile bei (4, 3)
  const bottomX = 4 * TILE_SIZE + (TILE_SIZE - PLAYER_W) / 2   // 270
  const bottomY = 2 * TILE_SIZE + TILE_SIZE - 1                  // 191
  // 'top': Spieler steht auf dem Block → Decken-Tile bei (4, 1)
  const topX = bottomX
  const topY = 2 * TILE_SIZE - PLAYER_H + 1                      // 73
  // 'horizontal': Seite des Blocks
  const sideX = 4 * TILE_SIZE + TILE_SIZE - 2                    // 318
  const sideY = 2 * TILE_SIZE + TILE_SIZE / 2 - PLAYER_H / 2    // 132

  const neverSolid = () => false

  it('returns true when obstacle presses player down onto solid floor (bottom crush)', () => {
    const hasFloor = (tx: number, ty: number) => tx === 4 && ty === 3
    expect(isObstacleCrush(placement, bottomX, bottomY, 0, hasFloor)).toBe(true)
  })

  it('returns false for bottom contact when there is no solid floor below', () => {
    expect(isObstacleCrush(placement, bottomX, bottomY, 0, neverSolid)).toBe(false)
  })

  it('returns true when obstacle lifts player into a solid ceiling (top crush)', () => {
    const hasCeiling = (tx: number, ty: number) => tx === 4 && ty === 1
    expect(isObstacleCrush(placement, topX, topY, 0, hasCeiling)).toBe(true)
  })

  it('returns false for top contact when there is no ceiling above', () => {
    expect(isObstacleCrush(placement, topX, topY, 0, neverSolid)).toBe(false)
  })

  it('returns false for horizontal (side) contact regardless of surrounding tiles', () => {
    const alwaysSolid = () => true
    expect(isObstacleCrush(placement, sideX, sideY, 0, alwaysSolid)).toBe(false)
  })

  it('returns false when there is no contact', () => {
    expect(isObstacleCrush(placement, 0, 0, 0, () => true)).toBe(false)
  })

  it('returns false before the placement timestamp', () => {
    const hasTiles = () => true
    expect(isObstacleCrush({ timestamp: 5_000, tileX: 4, tileY: 2 }, bottomX, bottomY, 4_999, hasTiles)).toBe(false)
  })
})

describe('ghostCrushedByObstacles', () => {
  // Ghost steht am Boden unter dem Block → footRow=3 ist solid
  const ghostX = 4 * TILE_SIZE + (TILE_SIZE - PLAYER_W) / 2
  const ghostY = 2 * TILE_SIZE + TILE_SIZE - 1
  const hasFloor = (tx: number, ty: number) => tx === 4 && ty === 3

  it('returns true when any obstacle would crush the ghost', () => {
    const placements = [
      { timestamp: 0, tileX: 0, tileY: 10 },
      { timestamp: 0, tileX: 4, tileY: 2 },
    ]
    expect(ghostCrushedByObstacles(placements, ghostX, ghostY, 0, hasFloor)).toBe(true)
  })

  it('returns false when obstacles only touch laterally (side contact)', () => {
    // Ghost ist seitlich am Block; footRow=3 ist solid, aber Kontakt ist 'horizontal'
    const sideGhostX = 4 * TILE_SIZE + TILE_SIZE - 2
    const sideGhostY = 2 * TILE_SIZE + TILE_SIZE / 2 - PLAYER_H / 2
    const placements = [{ timestamp: 0, tileX: 4, tileY: 2 }]
    expect(ghostCrushedByObstacles(placements, sideGhostX, sideGhostY, 0, () => true)).toBe(false)
  })

  it('returns false for an empty list', () => {
    expect(ghostCrushedByObstacles([], ghostX, ghostY, 0, hasFloor)).toBe(false)
  })

  it('returns false before placement timestamp', () => {
    const placements = [{ timestamp: 5_000, tileX: 4, tileY: 2 }]
    expect(ghostCrushedByObstacles(placements, ghostX, ghostY, 4_999, hasFloor)).toBe(false)
  })
})
