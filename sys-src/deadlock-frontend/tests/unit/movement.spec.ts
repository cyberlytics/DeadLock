import { describe, it, expect } from 'vitest'
import { applyMovement, createMovementState } from '@/game/physics/Movement'
import { PLAYER_SPEED, PLAYER_W, DASH_SPEED, TILE_SIZE } from '@/game/types'

const noSolid = () => false

describe('Movement', () => {
  it('moves right at PLAYER_SPEED', () => {
    const state = createMovementState(0, 0)
    const next = applyMovement(state, { left: false, right: true, jump: false, dash: false }, 1, noSolid)
    expect(next.x).toBeCloseTo(PLAYER_SPEED)
  })

  it('moves left at PLAYER_SPEED', () => {
    const state = createMovementState(400, 0)
    const next = applyMovement(state, { left: true, right: false, jump: false, dash: false }, 1, noSolid)
    expect(next.x).toBeCloseTo(400 - PLAYER_SPEED)
  })

  it('dash covers ~120px in 0.2s', () => {
    let state = createMovementState(0, 0)
    state = { ...state, onGround: true, facing: 1 }
    const after = applyMovement(state, { left: false, right: false, jump: false, dash: true }, 0.2, noSolid)
    expect(after.x).toBeCloseTo(DASH_SPEED * 0.2, 0)
  })

  it('dash cooldown prevents immediate re-dash', () => {
    let state = createMovementState(0, 0)
    state = { ...state, onGround: true, facing: 1 }
    state = applyMovement(state, { left: false, right: false, jump: false, dash: true }, 0.01, noSolid)
    const xAfterFirst = state.x
    state = applyMovement(state, { left: false, right: false, jump: false, dash: true }, 0.01, noSolid)
    expect(state.x).toBeGreaterThan(xAfterFirst)
    expect(state.dashCooldown).toBeGreaterThan(0)
  })

  it('stops at solid tile', () => {
    // Ground at row 5, wall at column 4 — player starts on ground just left of wall
    const GROUND_ROW = 5
    const WALL_COL  = 4
    const solid = (tx: number, ty: number) => ty === GROUND_ROW || tx === WALL_COL

    const startY = GROUND_ROW * TILE_SIZE - 56  // player sits on top of ground row (PLAYER_H=56)
    const state = createMovementState(3 * TILE_SIZE, startY)
    const next = applyMovement(
      { ...state, onGround: true },
      { left: false, right: true, jump: false, dash: false },
      0.2,
      solid,
    )
    // right edge snaps to left face of wall: WALL_COL*TILE_SIZE - PLAYER_W
    expect(next.x).toBe(WALL_COL * TILE_SIZE - PLAYER_W)
  })
})
