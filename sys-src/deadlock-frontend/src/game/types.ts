export type GameMode = 'single' | 'local' | 'online'
export type Phase = 'attacker' | 'defender'
export type CharacterAction = 'idle' | 'run' | 'jump' | 'dash' | 'fall'

export interface ReplayFrame {
  timestamp: number
  x: number
  y: number
  action: CharacterAction
}

export interface ReplayData {
  frames: ReplayFrame[]
  mapId: string
  duration: number
}

export interface TileMapData {
  id: string
  name: string
  width: number
  height: number
  tiles: number[][]
  startX: number
  startY: number
  goalX: number
  goalY: number
}

export const TILE_SIZE = 64
export const PLAYER_SPEED = 200
export const JUMP_HEIGHT_TILES = 3
export const DASH_SPEED = 600
export const DASH_DURATION = 0.2
export const DASH_COOLDOWN = 1.5
export const PHASE_TIME_LIMIT = 30
export const ARROW_SPEED = 500
export const BOMB_FUSE = 1.5
export const BOMB_RADIUS = 128
export const TRAP_COUNT = 3
export const ARROW_COUNT = 5
export const BOMB_COUNT = 2
