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
 * Beweglicher Stein-Block (US2): startet am Anker-Tile (Verteidiger-Position) und
 * schwingt OBSTACLE_RANGE_TILES Tiles nach oben. Der Block kehrt nach einer vollen
 * Periode zum Anker zurück — das ist der Slam-Moment (Dust-Effekt, Crush-Schaden).
 * Bewegung ist deterministisch (Zeit relativ zur Platzierung), damit die Replay-
 * Wiedergabe in folgenden Runden konsistent ist.
 *
 * Gibt `null` zurück, solange `elapsedMs` vor `placement.timestamp` liegt.
 */
export function obstacleHitbox(
  placement: ObstaclePlacement,
  elapsedMs: number,
): AABB | null {
  const tMs = elapsedMs - placement.timestamp
  if (tMs < 0) return null

  // Sinus-Easing 0→1→0 über eine Periode; bei t=0 am Anker, bei t=P/2 ganz oben
  const phase = (tMs % OBSTACLE_PERIOD) / OBSTACLE_PERIOD   // 0..1
  const easing = (1 - Math.cos(phase * 2 * Math.PI)) / 2    // 0..1..0

  const baseY = placement.tileY * TILE_SIZE
  const yOffset = easing * OBSTACLE_RANGE_TILES * TILE_SIZE

  return {
    x: placement.tileX * TILE_SIZE,
    y: baseY - yOffset,   // schwingt nach oben (y nimmt ab)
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
 * Erkennt, ob der Block zwischen zwei Frame-Zeitpunkten an den Anker zurückgekehrt ist
 * (Slam-Moment). Der Block kehrt nach jeder vollen Periode (t = k·P, k ≥ 1) zurück.
 * Feuert genau einmal pro Zyklus; k=0 (Start-Platzierung) zählt nicht als Slam.
 */
export function obstacleSlammedBetween(
  placement: ObstaclePlacement,
  prevMs: number,
  nowMs: number,
): boolean {
  const t1 = nowMs - placement.timestamp
  if (t1 <= 0) return false
  const t0 = Math.max(prevMs - placement.timestamp, 0)
  const k0 = Math.floor(t0 / OBSTACLE_PERIOD)
  const k1 = Math.floor(t1 / OBSTACLE_PERIOD)
  // k=0 ist der Startzeitpunkt (keine Rückkehr), k≥1 sind echte Slam-Momente
  return k1 > k0 && k1 >= 1
}

export function ghostHitByObstacles(
  placements: ObstaclePlacement[],
  ghostX: number,
  ghostY: number,
  elapsedMs: number,
): boolean {
  return placements.some((p) => intersectsObstacle(p, ghostX, ghostY, elapsedMs))
}

/**
 * Crush-Erkennung: Spieler/Geist wird nur dann getötet, wenn er zwischen dem
 * Block und einer soliden Kachel eingequetscht wird.
 * - 'bottom'-Kontakt (Block über Spieler): solider Boden unter den Füßen → crush
 * - 'top'-Kontakt (Block unter Spieler): solide Decke über dem Kopf → crush
 * - 'horizontal' oder kein Kontakt: kein Crush
 */
export function isObstacleCrush(
  placement: ObstaclePlacement,
  playerX: number,
  playerY: number,
  elapsedMs: number,
  isSolid: (tx: number, ty: number) => boolean,
): boolean {
  const side = obstacleContactSide(placement, playerX, playerY, elapsedMs)
  const colL = Math.floor(playerX / TILE_SIZE)
  const colR = Math.floor((playerX + PLAYER_W - 1) / TILE_SIZE)
  if (side === 'bottom') {
    const footRow = Math.floor((playerY + PLAYER_H) / TILE_SIZE)
    return isSolid(colL, footRow) || isSolid(colR, footRow)
  }
  if (side === 'top') {
    const headRow = Math.floor(playerY / TILE_SIZE)
    return isSolid(colL, headRow) || isSolid(colR, headRow)
  }
  return false
}

export function ghostCrushedByObstacles(
  placements: ObstaclePlacement[],
  ghostX: number,
  ghostY: number,
  elapsedMs: number,
  isSolid: (tx: number, ty: number) => boolean,
): boolean {
  return placements.some((p) => isObstacleCrush(p, ghostX, ghostY, elapsedMs, isSolid))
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
