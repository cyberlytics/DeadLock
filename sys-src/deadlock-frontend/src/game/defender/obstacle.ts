import {
  TILE_SIZE,
  OBSTACLE_RANGE_TILES,
  OBSTACLE_PERIOD,
  PLAYER_W,
  PLAYER_H,
} from '../types'
import type { ObstaclePlacement } from '../types'
import { aabbOverlap } from './trap'
import type { AABB } from './trap'

/**
 * Beweglicher Stein-Block (US2): oszilliert vertikal zwischen dem Anker-Tile und
 * OBSTACLE_RANGE_TILES Tiles darunter. "Thwomp-Feel" — Block ist beim halben Zyklus
 * ganz unten, am Anfang/Ende ganz oben am Anker. Bewegung ist deterministisch (Zeit
 * relativ zur Platzierung), damit Replay-Wiedergabe in folgenden Runden konsistent ist.
 *
 * Gibt `null` zurück, solange `elapsedMs` vor `placement.timestamp` liegt — das
 * vereinfacht den Spawn-Mechanismus in der AttackerScene (Replay-Wiedergabe).
 */
export function obstacleHitbox(
  placement: ObstaclePlacement,
  elapsedMs: number,
): AABB | null {
  const tMs = elapsedMs - placement.timestamp
  if (tMs < 0) return null

  // Sinus-Easing 0→1→0 über eine Periode; bei t=0 oben, bei t=P/2 unten
  const phase = (tMs % OBSTACLE_PERIOD) / OBSTACLE_PERIOD   // 0..1
  const easing = (1 - Math.cos(phase * 2 * Math.PI)) / 2    // 0..1..0

  const baseY = placement.tileY * TILE_SIZE
  const yOffset = easing * OBSTACLE_RANGE_TILES * TILE_SIZE

  return {
    x: placement.tileX * TILE_SIZE,
    y: baseY + yOffset,
    w: TILE_SIZE,
    h: TILE_SIZE,
  }
}

export function intersectsObstacle(
  placement: ObstaclePlacement,
  ghostX: number,
  ghostY: number,
  elapsedMs: number,
): boolean {
  const box = obstacleHitbox(placement, elapsedMs)
  if (!box) return false
  return aabbOverlap(box, { x: ghostX, y: ghostY, w: PLAYER_W, h: PLAYER_H })
}
