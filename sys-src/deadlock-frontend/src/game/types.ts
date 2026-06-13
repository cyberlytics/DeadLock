// Kachel-Typen für das 2D-tiles-Array in den Map-JSONs
// Neue Typen hier eintragen — TileMap.ts und Movement.ts müssen entsprechend erweitert werden
export const TileType = {
  AIR:      0,  // Luft, keine Kollision
  SOLID:    1,  // Volle Wand, blockiert von allen Seiten
  PLATFORM: 2,  // Einweg-Plattform: von unten durchspringbar, Landung nur von oben
} as const
export type TileTypeValue = typeof TileType[keyof typeof TileType]

// Spielmodus: Einzelspieler, lokales 1v1 (Hot-Seat) oder Online-Multiplayer
export type GameMode = 'single' | 'local' | 'online'

// Die zwei Phasen einer Runde: Angreifer plant Route, Verteidiger platziert Fallen
export type Phase = 'attacker' | 'defender'

// Animationszustand des Spieler-Sprites (wird im Replay mitgespeichert)
export type CharacterAction = 'idle' | 'run' | 'jump' | 'dash' | 'fall'

// Ein einzelner aufgezeichneter Frame der Angreifer-Bewegung
export interface ReplayFrame {
  timestamp: number   // ms seit Phase-Start (absolut, nicht Delta)
  x: number           // Pixel-Position (linke Kante des Spielers)
  y: number           // Pixel-Position (obere Kante)
  facing: 1 | -1      // Blickrichtung zum Zeitpunkt des Frames
  action: CharacterAction
}

// Vollständiges Replay einer Angreifer-Phase — wird an DefenderScene übergeben
export interface ReplayData {
  frames: ReplayFrame[]
  mapId: string       // Referenz auf die Map-JSON, damit das Replay zur Stage passt
  duration: number    // Gesamtdauer in ms (= letzter Timestamp + Puffer)
}

// US2: drei Waffenkategorien, jeweils mit eigenem Vorrat und Verhalten
export type WeaponKind = 'arrow' | 'trap' | 'obstacle'

// Eine Platzierung des Verteidigers in einer Phase — wird im Replay gespeichert,
// damit Folge-Runden (US5: Persistenz) die gleichen Aktionen reproduzieren können.
export interface ArrowPlacement {
  timestamp: number       // ms seit Phase-Start, als der Pfeil platziert wurde
  tileX: number           // Tile-Koordinate der Quelle
  tileY: number
  direction: 1 | -1       // horizontale Flugrichtung (Blickrichtung des Verteidigers)
}

export interface TrapPlacement {
  timestamp: number       // ms seit Phase-Start, als die Falle gesetzt wurde
  tileX: number
  tileY: number
}

export interface ObstaclePlacement {
  timestamp: number       // ms seit Phase-Start, als das Hindernis gesetzt wurde
  tileX: number           // Anker-Tile (oberste Position des oszillierenden Blocks)
  tileY: number
}

// Vollständiges Replay einer Verteidiger-Phase — wird in folgende Angreifer-Phasen mitgegeben
export interface DefenderReplayData {
  frames: ReplayFrame[]              // Bewegung des Verteidigers
  arrowPlacements: ArrowPlacement[]  // tile-basierte Pfeil-Platzierungen
  traps: TrapPlacement[]             // statische Fallen (bleiben für ganze Phase)
  obstacles: ObstaclePlacement[]     // bewegliche Hindernisse (vertikal oszillierend)
  mapId: string
  duration: number
}

// Rohdaten einer Map-JSON (liegt unter src/assets/maps/*.json)
export interface TileMapData {
  id: string
  name: string
  width: number       // Anzahl Kacheln horizontal
  height: number      // Anzahl Kacheln vertikal
  tiles: number[][]   // 2D-Array: 1 = solide Wand, 0 = Luft
  startX: number      // Kachel-Koordinate des Startfelds (S)
  startY: number
  goalX: number       // Kachel-Koordinate des Zielfelds (G)
  goalY: number
}

// --- Spielkonstanten (zentral, damit Balancing-Änderungen nur hier gemacht werden) ---

export const TILE_SIZE = 64           // px pro Kachel (Renderer und Physik müssen übereinstimmen)
export const PLAYER_W = 36            // px, Hitbox-Breite  (Sprite ist 48px breit, Hitbox etwas enger)
export const PLAYER_H = 56            // px, Hitbox-Höhe
export const PLAYER_SPEED = 200       // px/s horizontale Laufgeschwindigkeit
export const JUMP_HEIGHT_TILES = 2.5    // Sprung reicht exakt 3 Kacheln hoch (bestimmt JUMP_VELOCITY)
// Double-Jump (zweiter Tap in der Luft): Höhe wird mit diesem Faktor multipliziert.
export const JUMP_BOOST_FACTOR = 1.5
export const DASH_SPEED = 600         // px/s während eines Dash-Frames
export const DASH_DURATION = 0.2      // s, wie lange der Dash aktiv bleibt
export const DASH_COOLDOWN = 1.5      // s, bevor erneut gedash werden kann
export const ATTACKER_TIME_LIMIT_MS = 60_000  // ms, Zeitlimit der Angreifer-Phase

// Wie eine Angreifer-Runde endete: Ziel erreicht oder Zeit abgelaufen.
export type AttackerRoundOutcome = 'goal' | 'timeout'

// Effekt-Stream: Welcher Preset soll am angegebenen Weltpunkt abgespielt werden.
// Wird über Socket an den wartenden Spectator-Spieler gestreamt, damit er die
// Partikel-Effekte des Gegners sieht.
export type EffectKind =
  | 'hit-burst'
  | 'double-jump'
  | 'goal-sparkle'
  | 'placement-dust'
  | 'muzzle-flash'
  | 'arrow-spark'
  | 'obstacle-slam'

export interface EffectEvent {
  kind: EffectKind
  x: number
  y: number
  /** Nur für muzzle-flash / arrow-spark relevant (Sprüh-Richtung). */
  direction?: 1 | -1
}

// Pfeil-Dimensionen (Hitbox, geteilt zwischen DefenderScene und AttackerScene)
export const ARROW_W = 20             // px Länge
export const ARROW_H = 6              // px Höhe

// Verteidiger-Munition (US2)
export const ARROW_SPEED = 500             // px/s für abgefeuerte Pfeile
export const ARROW_COUNT = 5               // maximale Pfeile pro Phase
export const STATIC_TRAP_COUNT = 2         // maximale statische Fallen pro Phase (persistieren über Runden — bewusst niedrig)
export const OBSTACLE_COUNT = 2            // maximale Hindernisse pro Phase

// Beweglicher Stein-Block (Thwomp-Stil): oszilliert vertikal zwischen Anker-Tile und
// OBSTACLE_RANGE_TILES Kacheln darunter; volle Periode = OBSTACLE_PERIOD Sekunden
export const OBSTACLE_RANGE_TILES = 2      // Anzahl Tiles, die der Block nach unten ausfährt
export const OBSTACLE_PERIOD = 2000        // ms pro vollem Auf-/Ab-Zyklus (Thwomp-Geschwindigkeit)

// Lebenssystem für den Angreifer-Ghost (US2). Default; in US6 konfigurierbar.
export const DEFAULT_GHOST_LIVES = 3
