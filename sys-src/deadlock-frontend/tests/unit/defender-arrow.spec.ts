import { describe, it, expect } from 'vitest'
import { arrowHitbox, intersectsArrowPlayer } from '@/game/defender/arrow'
import { ARROW_W, ARROW_H, PLAYER_W, PLAYER_H } from '@/game/types'

describe('arrowHitbox', () => {
  it('returns the AABB centered on the arrow position', () => {
    const box = arrowHitbox(100, 50)
    expect(box).toEqual({
      x: 100 - ARROW_W / 2,
      y: 50 - ARROW_H / 2,
      w: ARROW_W,
      h: ARROW_H,
    })
  })
})

describe('intersectsArrowPlayer', () => {
  it('detects overlap when arrow center lies inside the player hitbox', () => {
    const playerX = 100
    const playerY = 100
    const arrowX = playerX + PLAYER_W / 2
    const arrowY = playerY + PLAYER_H / 2
    expect(intersectsArrowPlayer(arrowX, arrowY, playerX, playerY)).toBe(true)
  })

  it('returns false when arrow is clearly outside the player', () => {
    const playerX = 100
    const playerY = 100
    const arrowX = playerX + PLAYER_W + ARROW_W
    const arrowY = playerY
    expect(intersectsArrowPlayer(arrowX, arrowY, playerX, playerY)).toBe(false)
  })

  it('returns false when arrow edges only touch the player (no pixel overlap)', () => {
    const playerX = 100
    const playerY = 100
    // Arrow center is positioned so its right edge exactly meets the player left edge
    const arrowX = playerX - ARROW_W / 2
    const arrowY = playerY + PLAYER_H / 2
    expect(intersectsArrowPlayer(arrowX, arrowY, playerX, playerY)).toBe(false)
  })

  it('detects vertical overlap at the player feet', () => {
    const playerX = 100
    const playerY = 100
    const arrowX = playerX + PLAYER_W / 2
    const arrowY = playerY + PLAYER_H - 1
    expect(intersectsArrowPlayer(arrowX, arrowY, playerX, playerY)).toBe(true)
  })
})
