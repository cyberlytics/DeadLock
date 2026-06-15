import { describe, it, expect } from 'vitest'
import {
  computePlacementPreview,
  previewPulseAlpha,
} from '@/game/defender/placement-preview'
import {
  defenderTrapSpawnTile,
  defenderObstacleAnchorTile,
} from '@/game/defender/placement'
import { createWeaponState } from '@/game/defender/weapon-selection'
import type { WeaponState } from '@/game/defender/weapon-selection'
import { TILE_SIZE, PLAYER_W, PLAYER_H, OBSTACLE_RANGE_TILES } from '@/game/types'
import type { TileMapData, WeaponKind } from '@/game/types'

// 6x6 Map: Boden (SOLID) ganz unten, oben Luft; Start links, Ziel rechts auf dem Boden-Level
//  rows 0-4: AIR
//  row 5:    SOLID
const previewMap: TileMapData = {
  id: 'preview-map',
  name: 'preview-map',
  width: 6,
  height: 6,
  startX: 0,
  startY: 4,
  goalX: 5,
  goalY: 4,
  tiles: [
    [0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0],
    [1, 1, 1, 1, 1, 1],
  ],
}

// Verteidiger so positionieren, dass sein Hitbox-Mittelpunkt in (tileX, tileY) liegt
function defenderAt(tileX: number, tileY: number): { defX: number; defY: number } {
  return {
    defX: tileX * TILE_SIZE + TILE_SIZE / 2 - PLAYER_W / 2,
    defY: tileY * TILE_SIZE + TILE_SIZE / 2 - PLAYER_H / 2,
  }
}

function weaponsWith(selected: WeaponKind, count = 2): WeaponState {
  const base = createWeaponState()
  return {
    selected,
    inventory: { ...base.inventory, [selected]: count },
  }
}

describe('computePlacementPreview', () => {
  it('returns null when an arrow is selected (no preview for projectiles)', () => {
    const { defX, defY } = defenderAt(2, 4)
    expect(computePlacementPreview(weaponsWith('arrow'), defX, defY, previewMap, [])).toBeNull()
  })

  it('returns null when the selected weapon inventory is empty', () => {
    const { defX, defY } = defenderAt(2, 4)
    expect(computePlacementPreview(weaponsWith('trap', 0), defX, defY, previewMap, [])).toBeNull()
  })

  it('previews a trap at the defender stand tile, valid on open AIR', () => {
    const { defX, defY } = defenderAt(2, 4)
    const expected = defenderTrapSpawnTile(defX, defY)
    expect(computePlacementPreview(weaponsWith('trap'), defX, defY, previewMap, [])).toEqual({
      kind: 'trap',
      tileX: expected.tileX,
      tileY: expected.tileY,
      valid: true,
    })
  })

  it('previews an obstacle at the defender tile (anchor = defender position)', () => {
    const { defX, defY } = defenderAt(2, 4)
    const expected = defenderObstacleAnchorTile(defX, defY)
    expect(expected.tileY).toBe(4)  // Anker liegt jetzt am Verteidiger-Tile
    expect(computePlacementPreview(weaponsWith('obstacle'), defX, defY, previewMap, [])).toEqual({
      kind: 'obstacle',
      tileX: expected.tileX,
      tileY: expected.tileY,
      valid: true,
    })
  })

  it('marks the preview invalid when the spawn tile is already occupied', () => {
    const { defX, defY } = defenderAt(2, 4)
    const occupied = [{ tileX: 2, tileY: 4 }]
    const p = computePlacementPreview(weaponsWith('trap'), defX, defY, previewMap, occupied)
    expect(p).not.toBeNull()
    expect(p!.valid).toBe(false)
  })

  it('marks the preview invalid on the map start tile', () => {
    const { defX, defY } = defenderAt(previewMap.startX, previewMap.startY)
    const p = computePlacementPreview(weaponsWith('trap'), defX, defY, previewMap, [])
    expect(p).not.toBeNull()
    expect(p!.valid).toBe(false)
  })

  it('marks the preview invalid on the map goal tile', () => {
    const { defX, defY } = defenderAt(previewMap.goalX, previewMap.goalY)
    const p = computePlacementPreview(weaponsWith('trap'), defX, defY, previewMap, [])
    expect(p).not.toBeNull()
    expect(p!.valid).toBe(false)
  })

  it('marks the preview invalid when the defender stands inside a SOLID tile area', () => {
    // Mittelpunkt in Boden-Tile (2, 5) — Falle würde im SOLID landen
    const { defX, defY } = defenderAt(2, 5)
    const p = computePlacementPreview(weaponsWith('trap'), defX, defY, previewMap, [])
    expect(p).not.toBeNull()
    expect(p!.valid).toBe(false)
  })

  it('marks the obstacle preview invalid when the anchor tile is occupied', () => {
    // Verteidiger in Reihe 4 — Anker bei (2,4); bereits von einem anderen Hindernis belegt
    const { defX, defY } = defenderAt(2, 4)
    const occupied = [{ tileX: 2, tileY: 4 }]
    const p = computePlacementPreview(weaponsWith('obstacle'), defX, defY, previewMap, occupied)
    expect(p).not.toBeNull()
    expect(p!.kind).toBe('obstacle')
    expect(p!.valid).toBe(false)
  })
})

describe('previewPulseAlpha', () => {
  it('returns the base alpha at t=0', () => {
    expect(previewPulseAlpha(0, 0.4, 0.12, 900)).toBeCloseTo(0.4)
  })

  it('peaks at base + amplitude after a quarter period', () => {
    expect(previewPulseAlpha(225, 0.4, 0.12, 900)).toBeCloseTo(0.52)
  })

  it('stays within [base - amplitude, base + amplitude] over a full period', () => {
    for (let t = 0; t <= 900; t += 25) {
      const a = previewPulseAlpha(t, 0.4, 0.12, 900)
      expect(a).toBeGreaterThanOrEqual(0.28 - 1e-9)
      expect(a).toBeLessThanOrEqual(0.52 + 1e-9)
    }
  })

  it('uses sensible defaults (base 0.4)', () => {
    expect(previewPulseAlpha(0)).toBeCloseTo(0.4)
  })
})
