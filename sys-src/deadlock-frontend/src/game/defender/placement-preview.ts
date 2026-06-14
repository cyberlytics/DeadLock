import type { TileMapData } from '../types'
import type { WeaponState } from './weapon-selection'
import type { TileCoord } from './placement'
import {
  isValidPlacement,
  defenderTrapSpawnTile,
  defenderObstacleAnchorTile,
} from './placement'

export interface PreviewState {
  kind: 'trap' | 'obstacle'
  tileX: number
  tileY: number
  valid: boolean
}

/**
 * Berechnet die Platzierungs-Vorschau für die aktuell gewählte Waffe.
 * Nutzt exakt dieselben Spawn- und Validierungsregeln wie der Klick-Handler
 * (DefenderScene.onCanvasClick), damit Vorschau und echte Platzierung nie
 * voneinander abweichen. Pfeile haben keine Vorschau (Projektil, kein Tile).
 */
export function computePlacementPreview(
  weapons: WeaponState,
  defX: number,
  defY: number,
  map: TileMapData,
  occupied: ReadonlyArray<TileCoord>,
): PreviewState | null {
  const kind = weapons.selected
  if (kind === 'arrow') return null
  if (weapons.inventory[kind] <= 0) return null

  const { tileX, tileY } =
    kind === 'trap'
      ? defenderTrapSpawnTile(defX, defY)
      : defenderObstacleAnchorTile(defX, defY)

  return {
    kind,
    tileX,
    tileY,
    valid: isValidPlacement(map, tileX, tileY, occupied, kind),
  }
}

/** Sanfter Sinus-Puls um eine Basis-Transparenz — rein zeitabhängig, deterministisch. */
export function previewPulseAlpha(
  elapsedMs: number,
  base = 0.4,
  amplitude = 0.12,
  periodMs = 900,
): number {
  return base + amplitude * Math.sin((2 * Math.PI * elapsedMs) / periodMs)
}
