import {
  TileType,
  OBSTACLE_RANGE_TILES,
  TILE_SIZE,
  PLAYER_W,
  PLAYER_H,
} from '../types'
import type {
  TileMapData,
  WeaponKind,
  ArrowPlacement,
  TrapPlacement,
  ObstaclePlacement,
  TileTypeValue,
} from '../types'

export type TileCoord = { tileX: number; tileY: number }

// Union mit Diskriminator `kind`, damit getOccupiedTiles je nach Waffe das richtige Verhalten wählt.
export type PlacementInput =
  | ({ kind: 'arrow' } & ArrowPlacement)
  | ({ kind: 'trap' } & TrapPlacement)
  | ({ kind: 'obstacle' } & ObstaclePlacement)

/**
 * Prüft, ob auf (tileX, tileY) ein Verteidigungsmittel platziert werden darf.
 * US2 AC1: nur leere AIR-Tiles innerhalb der Map; keine Überlappung mit anderen Platzierungen.
 * Start- und Zielfeld sind ebenfalls gesperrt, damit der Angreifer beim Spawn
 * bzw. am Ziel nicht zwangsläufig Schaden nimmt.
 * Pfeile blockieren keine Tiles — sie sollten daher nicht in `occupied` enthalten sein.
 *
 * Waffen-spezifische Zusatzregel: Fallen ('trap') dürfen nur auf einem AIR-Tile
 * platziert werden, unter dem sich ein SOLID- oder PLATFORM-Tile befindet.
 */
export function isValidPlacement(
  map: TileMapData,
  tileX: number,
  tileY: number,
  occupied: ReadonlyArray<TileCoord>,
  kind?: WeaponKind,
): boolean {
  if (tileX < 0 || tileY < 0) return false
  if (tileX >= map.width || tileY >= map.height) return false

  const row = map.tiles[tileY]
  if (!row) return false
  if (row[tileX] !== TileType.AIR) return false

  if (tileX === map.startX && tileY === map.startY) return false
  if (tileX === map.goalX  && tileY === map.goalY)  return false

  if (kind === 'trap') {
    const below = (map.tiles[tileY + 1]?.[tileX] ?? TileType.AIR) as TileTypeValue
    if (below !== TileType.SOLID && below !== TileType.PLATFORM) return false
  }

  return !occupied.some((t) => t.tileX === tileX && t.tileY === tileY)
}

/**
 * Tiles, die eine Platzierung für die Phase belegt (für Validierung weiterer Klicks).
 * - Falle: das eine Tile, auf dem sie liegt.
 * - Hindernis: Anker + alle Tiles, die der Block beim Oszillieren überstreicht.
 * - Pfeil: keine — der Pfeil verlässt die Tile sofort.
 */
export function getOccupiedTiles(p: PlacementInput): TileCoord[] {
  if (p.kind === 'arrow')    return []
  if (p.kind === 'trap')     return [{ tileX: p.tileX, tileY: p.tileY }]
  // Obstacle: vom Anker tileY bis tileY + OBSTACLE_RANGE_TILES (inkl.) — vertikal nach unten
  const tiles: TileCoord[] = []
  for (let dy = 0; dy <= OBSTACLE_RANGE_TILES; dy++) {
    tiles.push({ tileX: p.tileX, tileY: p.tileY + dy })
  }
  return tiles
}

// Bei Bedarf vom Aufrufer importierbarer Helper, der eine bestehende Liste von Platzierungen
// in eine flache Liste belegter Tiles umrechnet.
export function collectOccupied(placements: ReadonlyArray<PlacementInput>): TileCoord[] {
  return placements.flatMap(getOccupiedTiles)
}

// Mappt einen Pixel-Klick (Welt-Koordinaten) auf die Tile-Koordinate für die Platzierung.
export function pixelToTile(worldX: number, worldY: number, tileSize: number): TileCoord {
  return {
    tileX: Math.floor(worldX / tileSize),
    tileY: Math.floor(worldY / tileSize),
  }
}

/**
 * Tile, in der der Verteidiger gerade steht — Pfeile entstehen immer hier, unabhängig
 * von der Klick-Position. defX/defY sind die linke obere Ecke der Hitbox.
 */
export function defenderArrowSpawnTile(defX: number, defY: number): TileCoord {
  return pixelToTile(defX + PLAYER_W / 2, defY + PLAYER_H / 2, TILE_SIZE)
}

/**
 * Tile, in der der Verteidiger gerade steht — Fallen werden direkt unter dem
 * Verteidiger gesetzt, nicht an der Klick-Position. Damit ist die Reichweite
 * an die Spielfigur gebunden und nicht an die Maus.
 */
export function defenderTrapSpawnTile(defX: number, defY: number): TileCoord {
  return pixelToTile(defX + PLAYER_W / 2, defY + PLAYER_H / 2, TILE_SIZE)
}

/**
 * Anker-Tile für ein Hindernis, das auf das Verteidiger-Tile aufschlägt:
 * gleiche Spalte, OBSTACLE_RANGE_TILES Reihen höher. Im untersten Punkt
 * der Oszillation deckt der Block dann genau das Verteidiger-Tile ab —
 * d.h. die Block-Unterkante schlägt am Boden dieses Tiles auf.
 */
export function defenderObstacleAnchorTile(defX: number, defY: number): TileCoord {
  const stand = pixelToTile(defX + PLAYER_W / 2, defY + PLAYER_H / 2, TILE_SIZE)
  return { tileX: stand.tileX, tileY: stand.tileY - OBSTACLE_RANGE_TILES }
}

// Nur zur Vollständigkeit: gibt die Anzeige-Reihenfolge der Waffen im HUD wieder
export const WEAPON_HOTKEYS: Record<'1' | '2' | '3', WeaponKind> = {
  '1': 'arrow',
  '2': 'trap',
  '3': 'obstacle',
}
