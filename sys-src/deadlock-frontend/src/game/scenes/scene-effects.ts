import { didConsumeDoubleJump } from '../physics/Movement'
import type { MovementState } from '../physics/Movement'
import type { EffectEvent } from '../types'
import { PLAYER_W, PLAYER_H, TILE_SIZE } from '../types'
import type { AABB } from '../defender/trap'

/**
 * Gibt ein double-jump-EffectEvent zurück, wenn zwischen prev und cur ein
 * Doppelsprung verbraucht wurde, sonst null.
 */
export function doubleJumpEffect(
  prev: MovementState,
  cur: MovementState,
): EffectEvent | null {
  if (!didConsumeDoubleJump(prev, cur)) return null
  return {
    kind: 'double-jump',
    x: cur.x + PLAYER_W / 2,
    y: cur.y + PLAYER_H,
  }
}

/**
 * Erstellt ein arrow-spark-EffectEvent für den Aufprallpunkt eines Pfeils.
 * direction: +1 wenn der Pfeil nach rechts flog, -1 nach links.
 */
export function arrowSparkEffect(x: number, y: number, vx: number): EffectEvent {
  return {
    kind: 'arrow-spark',
    x,
    y,
    direction: vx >= 0 ? 1 : -1,
  }
}

/**
 * Erstellt ein obstacle-slam-EffectEvent für den Aufschlagpunkt eines Hindernisses.
 * Partikel entstehen mittig an der Unterkante des Blocks.
 */
export function obstacleSlamEffect(box: AABB): EffectEvent {
  return {
    kind: 'obstacle-slam',
    x: box.x + TILE_SIZE / 2,
    y: box.y + TILE_SIZE,
  }
}
