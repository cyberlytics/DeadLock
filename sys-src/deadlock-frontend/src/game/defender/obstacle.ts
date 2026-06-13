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

/**
 * Erkennt, ob der Block zwischen zwei Frame-Zeitpunkten unten aufgeschlagen ist.
 * Der Tiefpunkt liegt bei timestamp + P/2 (mod P); gezählt wird, ob das Fenster
 * (prevMs, nowMs] einen solchen Tiefpunkt überschreitet — feuert genau einmal pro Zyklus.
 */
export function obstacleSlammedBetween(
  placement: ObstaclePlacement,
  prevMs: number,
  nowMs: number,
): boolean {
  const t1 = nowMs - placement.timestamp
  if (t1 < 0) return false
  const half = OBSTACLE_PERIOD / 2
  const t0 = Math.max(prevMs - placement.timestamp, 0)
  const k0 = Math.floor((t0 - half) / OBSTACLE_PERIOD)
  const k1 = Math.floor((t1 - half) / OBSTACLE_PERIOD)
  return k1 > k0
}

export type ObstacleContactSide = 'none' | 'top' | 'bottom' | 'horizontal'

/**
 * Klassifiziert die Kontaktseite zwischen Spieler und Block. Wird genutzt,
 * damit der Block nur von unten Schaden macht (Crush) und von oben als
 * mitfahrende Plattform funktioniert. Die kleinere Overlap-Achse bestimmt
 * die Seite — ist die vertikale Überlappung kleiner, kommt der Kontakt von
 * oben/unten, sonst seitlich. Bei vertikaler Klassifizierung entscheidet
 * der Player-Center, ob er über oder unter dem Block-Center liegt.
 */
export function obstacleContactSide(
  placement: ObstaclePlacement,
  playerX: number,
  playerY: number,
  elapsedMs: number,
): ObstacleContactSide {
  const box = obstacleHitbox(placement, elapsedMs)
  if (!box) return 'none'

  const pcx = playerX + PLAYER_W / 2
  const pcy = playerY + PLAYER_H / 2
  const ocx = box.x + box.w / 2
  const ocy = box.y + box.h / 2

  const dxOverlap = (PLAYER_W + box.w) / 2 - Math.abs(pcx - ocx)
  const dyOverlap = (PLAYER_H + box.h) / 2 - Math.abs(pcy - ocy)

  if (dxOverlap <= 0 || dyOverlap <= 0) return 'none'
  if (dxOverlap < dyOverlap) return 'horizontal'
  return pcy < ocy ? 'top' : 'bottom'
}
