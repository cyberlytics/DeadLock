import { ARROW_W, ARROW_H, PLAYER_W, PLAYER_H } from '../types'
import { aabbOverlap } from './trap'
import type { AABB } from './trap'

/**
 * Hitbox eines fliegenden Pfeils — Position ist das Zentrum (entspricht
 * der Pivot-Konvention der Render-Graphik).
 */
export function arrowHitbox(arrowCenterX: number, arrowCenterY: number): AABB {
  return {
    x: arrowCenterX - ARROW_W / 2,
    y: arrowCenterY - ARROW_H / 2,
    w: ARROW_W,
    h: ARROW_H,
  }
}

/**
 * Pixel-genauer Überlapp-Test zwischen einem fliegenden Pfeil und einer
 * Spieler-Hitbox. Wird sowohl von der AttackerScene (Treffer am Angreifer)
 * als auch von der DefenderScene (Treffer am Geist beendet die Phase) genutzt.
 */
export function intersectsArrowPlayer(
  arrowCenterX: number,
  arrowCenterY: number,
  playerX: number,
  playerY: number,
): boolean {
  return aabbOverlap(arrowHitbox(arrowCenterX, arrowCenterY), {
    x: playerX,
    y: playerY,
    w: PLAYER_W,
    h: PLAYER_H,
  })
}
