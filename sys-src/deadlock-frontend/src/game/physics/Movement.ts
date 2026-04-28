import {
  PLAYER_SPEED,
  DASH_SPEED,
  DASH_DURATION,
  DASH_COOLDOWN,
  TILE_SIZE,
  JUMP_HEIGHT_TILES,
} from '../types'

const GRAVITY = 1200
const JUMP_VELOCITY = -Math.sqrt(2 * GRAVITY * JUMP_HEIGHT_TILES * TILE_SIZE)

export interface MovementState {
  x: number
  y: number
  vx: number
  vy: number
  onGround: boolean
  facing: 1 | -1
  dashing: boolean
  dashTimer: number
  dashCooldown: number
}

export function createMovementState(x: number, y: number): MovementState {
  return { x, y, vx: 0, vy: 0, onGround: false, facing: 1, dashing: false, dashTimer: 0, dashCooldown: 0 }
}

export interface InputState {
  left: boolean
  right: boolean
  jump: boolean
  dash: boolean
}

export function applyMovement(
  state: MovementState,
  input: InputState,
  dt: number,
  isSolid: (tx: number, ty: number) => boolean,
): MovementState {
  let { x, y, vx, vy, onGround, facing, dashing, dashTimer, dashCooldown } = state

  dashCooldown = Math.max(0, dashCooldown - dt)
  dashTimer = Math.max(0, dashTimer - dt)

  if (dashTimer > 0) {
    vx = facing * DASH_SPEED
  } else {
    dashing = false
    if (input.dash && dashCooldown === 0) {
      dashing = true
      dashTimer = DASH_DURATION
      dashCooldown = DASH_COOLDOWN
      vx = facing * DASH_SPEED
    } else {
      if (input.left) { vx = -PLAYER_SPEED; facing = -1 }
      else if (input.right) { vx = PLAYER_SPEED; facing = 1 }
      else vx = 0
    }
  }

  if (input.jump && onGround) {
    vy = JUMP_VELOCITY
    onGround = false
  }

  if (!dashing) vy += GRAVITY * dt
  const newX = x + vx * dt
  const newY = y + vy * dt

  const tileX = Math.floor(newX / TILE_SIZE)
  const tileY = Math.floor(newY / TILE_SIZE)

  onGround = false
  const resolvedY = isSolid(tileX, tileY + 1) ? tileY * TILE_SIZE : newY
  if (resolvedY !== newY) { vy = 0; onGround = true }

  const resolvedX = isSolid(Math.floor(newX / TILE_SIZE), tileY) ? x : newX

  return { x: resolvedX, y: resolvedY, vx, vy, onGround, facing, dashing, dashTimer, dashCooldown }
}
