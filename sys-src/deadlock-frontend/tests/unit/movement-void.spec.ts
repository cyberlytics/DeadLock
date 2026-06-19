import { describe, it, expect } from 'vitest'
import { hasFallenIntoVoid } from '@/game/physics/Movement'
import { TILE_SIZE } from '@/game/types'

// worldHeight = mapHeight * TILE_SIZE = Y-Koordinate der Map-Unterkante
const WORLD_HEIGHT = 15 * TILE_SIZE // 960

describe('hasFallenIntoVoid', () => {
  it('is false while the player is above the map bottom', () => {
    expect(hasFallenIntoVoid(400, WORLD_HEIGHT)).toBe(false)
  })

  it('is false exactly one pixel above the map bottom', () => {
    expect(hasFallenIntoVoid(WORLD_HEIGHT - 1, WORLD_HEIGHT)).toBe(false)
  })

  it('is true once the player top reaches the map bottom', () => {
    expect(hasFallenIntoVoid(WORLD_HEIGHT, WORLD_HEIGHT)).toBe(true)
  })

  it('is true when the player has fallen far below the map', () => {
    expect(hasFallenIntoVoid(WORLD_HEIGHT + 500, WORLD_HEIGHT)).toBe(true)
  })
})
