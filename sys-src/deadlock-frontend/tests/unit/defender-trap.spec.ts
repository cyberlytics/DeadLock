import { describe, it, expect } from 'vitest'
import { trapHitbox, intersectsTrap } from '@/game/defender/trap'
import { TILE_SIZE, PLAYER_W, PLAYER_H } from '@/game/types'

describe('trapHitbox', () => {
  it('returns the tile-aligned AABB of a trap placement', () => {
    const box = trapHitbox({ timestamp: 0, tileX: 3, tileY: 5 })
    expect(box).toEqual({
      x: 3 * TILE_SIZE,
      y: 5 * TILE_SIZE,
      w: TILE_SIZE,
      h: TILE_SIZE,
    })
  })
})

describe('intersectsTrap', () => {
  it('detects overlap with the ghost AABB', () => {
    const trap = { timestamp: 0, tileX: 2, tileY: 2 }
    // Geist steht mittig auf der Trap-Tile
    const ghostX = 2 * TILE_SIZE + 2
    const ghostY = 2 * TILE_SIZE + 2
    expect(intersectsTrap(trap, ghostX, ghostY)).toBe(true)
  })

  it('returns false when ghost is one tile away', () => {
    const trap = { timestamp: 0, tileX: 2, tileY: 2 }
    const ghostX = 4 * TILE_SIZE
    const ghostY = 2 * TILE_SIZE
    expect(intersectsTrap(trap, ghostX, ghostY)).toBe(false)
  })

  it('returns false when ghost edges only touch the trap (no overlap)', () => {
    const trap = { timestamp: 0, tileX: 2, tileY: 2 }
    // Geist liegt exakt rechts neben der Trap (kein Pixel-Overlap)
    const ghostX = 2 * TILE_SIZE + TILE_SIZE
    const ghostY = 2 * TILE_SIZE
    expect(intersectsTrap(trap, ghostX, ghostY)).toBe(false)
  })

  it('uses player hitbox dimensions for the ghost', () => {
    // Geist liegt knapp vor der Trap-Tile; Hitbox-Breite entscheidet
    const trap = { timestamp: 0, tileX: 2, tileY: 2 }
    const ghostX = 2 * TILE_SIZE - PLAYER_W + 1 // 1 Pixel Overlap
    const ghostY = 2 * TILE_SIZE
    expect(intersectsTrap(trap, ghostX, ghostY)).toBe(true)

    // Selbe Y, aber außerhalb der Hitbox-Höhe → kein Treffer
    expect(intersectsTrap(trap, ghostX, ghostY - PLAYER_H)).toBe(false)
  })
})
