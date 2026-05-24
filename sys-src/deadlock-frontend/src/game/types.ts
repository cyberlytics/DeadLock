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

// Ein einzelner aufgezeichneter Pfeilschuss des Verteidigers
export interface ArrowShot {
  timestamp: number   // ms seit Phase-Start als der Schuss abgefeuert wurde
  startX: number
  startY: number
  vx: number          // px/s horizontal
  vy: number          // px/s vertikal
}

// Vollständiges Replay einer Verteidiger-Phase — wird in folgende Angreifer-Phasen mitgegeben
export interface DefenderReplayData {
  frames: ReplayFrame[]  // Bewegung des Verteidigers
  arrows: ArrowShot[]    // alle abgefeuerten Pfeile (Zeitpunkt + Richtung)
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
export const DASH_SPEED = 600         // px/s während eines Dash-Frames
export const DASH_DURATION = 0.2      // s, wie lange der Dash aktiv bleibt
export const DASH_COOLDOWN = 1.5      // s, bevor erneut gedash werden kann
export const PHASE_TIME_LIMIT = 30    // s, maximale Planzeit pro Phase

// Pfeil-Dimensionen (Hitbox, geteilt zwischen DefenderScene und AttackerScene)
export const ARROW_W = 20             // px Länge
export const ARROW_H = 6              // px Höhe

// Verteidiger-Munition
export const ARROW_SPEED = 500        // px/s für abgefeuerte Pfeile
export const BOMB_FUSE = 1.5          // s bis zur Explosion
export const BOMB_RADIUS = 128        // px Explosionsradius
export const TRAP_COUNT = 3           // maximale Fallen pro Phase
export const ARROW_COUNT = 5          // maximale Pfeile pro Phase
export const BOMB_COUNT = 2           // maximale Bomben pro Phase
