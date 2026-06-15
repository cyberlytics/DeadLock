import { describe, it, expect } from 'vitest'
import { doubleJumpEffect, arrowSparkEffect, obstacleSlamEffect } from '@/game/scenes/scene-effects'
import type { MovementState } from '@/game/physics/Movement'
import { PLAYER_W, PLAYER_H, TILE_SIZE } from '@/game/types'

function makeMovState(overrides: Partial<MovementState> = {}): MovementState {
  return {
    x: 0, y: 0, vx: 0, vy: 0,
    facing: 1, onGround: true,
    dashing: false, dashTimer: 0, dashCooldown: 0,
    jumpWasHeld: false, jumpEdgeAge: Infinity, boostAvailable: false,
    ...overrides,
  }
}

describe('doubleJumpEffect', () => {
  it('returns null when double jump was not consumed', () => {
    const prev = makeMovState({ boostAvailable: false })
    const cur  = makeMovState({ boostAvailable: false })
    expect(doubleJumpEffect(prev, cur)).toBeNull()
  })

  it('returns a double-jump effect event at the player feet when consumed', () => {
    const prev = makeMovState({ boostAvailable: true })
    const cur  = makeMovState({ x: 100, y: 200, boostAvailable: false })
    const e = doubleJumpEffect(prev, cur)
    expect(e).not.toBeNull()
    expect(e!.kind).toBe('double-jump')
    expect(e!.x).toBe(100 + PLAYER_W / 2)
    expect(e!.y).toBe(200 + PLAYER_H)
  })
})

describe('arrowSparkEffect', () => {
  it('returns an arrow-spark event with direction +1 when arrow moves right', () => {
    const e = arrowSparkEffect(50, 80, 5)
    expect(e.kind).toBe('arrow-spark')
    expect(e.x).toBe(50)
    expect(e.y).toBe(80)
    expect(e.direction).toBe(1)
  })

  it('returns direction -1 when arrow moves left (vx < 0)', () => {
    const e = arrowSparkEffect(50, 80, -5)
    expect(e.direction).toBe(-1)
  })

  it('returns direction +1 when vx is exactly 0', () => {
    const e = arrowSparkEffect(50, 80, 0)
    expect(e.direction).toBe(1)
  })
})

describe('obstacleSlamEffect', () => {
  it('returns an obstacle-slam event centred horizontally at the bottom of the box', () => {
    const box = { x: 128, y: 192, w: TILE_SIZE, h: TILE_SIZE }
    const e = obstacleSlamEffect(box)
    expect(e.kind).toBe('obstacle-slam')
    expect(e.x).toBe(128 + TILE_SIZE / 2)
    expect(e.y).toBe(192 + TILE_SIZE)
  })
})
