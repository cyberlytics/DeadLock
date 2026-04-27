import { describe, it, expect } from 'vitest'
import { applyMovement, createMovementState } from '@/game/physics/Movement'
import { PLAYER_SPEED, DASH_SPEED } from '@/game/types'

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
    const solid = (tx: number, ty: number) => tx === 4 && ty === 0
    const state = createMovementState(3 * 64, 0)
    const next = applyMovement(
      { ...state, onGround: true },
      { left: false, right: true, jump: false, dash: false },
      1,
      solid,
    )
    expect(next.x).toBe(3 * 64)
  })
})
