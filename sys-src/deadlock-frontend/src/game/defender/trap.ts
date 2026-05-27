import { TILE_SIZE, PLAYER_W, PLAYER_H } from '../types'
import type { TrapPlacement } from '../types'

export interface AABB {
  x: number
  y: number
  w: number
  h: number
}

/**
 * Statische Falle (US2): belegt genau eine Tile, bleibt für die gesamte Phase liegen
 * und ist mehrfach auslösbar (jeder berührende Ghost verliert 1 Leben).
 */
export function trapHitbox(trap: TrapPlacement): AABB {
  return {
    x: trap.tileX * TILE_SIZE,
    y: trap.tileY * TILE_SIZE,
    w: TILE_SIZE,
    h: TILE_SIZE,
  }
}

export function intersectsTrap(
  trap: TrapPlacement,
  ghostX: number,
  ghostY: number,
): boolean {
  const h = trapHitbox(trap)
  return aabbOverlap(h, { x: ghostX, y: ghostY, w: PLAYER_W, h: PLAYER_H })
}

export function aabbOverlap(a: AABB, b: AABB): boolean {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  )
}
