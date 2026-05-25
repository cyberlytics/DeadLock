import { describe, it, expect } from 'vitest'
import {
  createEmptyGrid,
  tileFromPixel,
  pixelFromTile,
  EDITOR_TILE_COLORS,
  EditorTileType,
} from '@/game/editor/editor-grid'
import { TILE_SIZE } from '@/game/types'

describe('createEmptyGrid', () => {
  it('creates grid with correct row count', () => {
    const grid = createEmptyGrid(20, 10)
    expect(grid.length).toBe(10)
  })

  it('creates grid with correct column count', () => {
    const grid = createEmptyGrid(20, 10)
    expect(grid[0].length).toBe(20)
  })

  it('fills all tiles with EMPTY by default', () => {
    const grid = createEmptyGrid(5, 3)
    for (const row of grid) {
      for (const tile of row) {
        expect(tile).toBe(EditorTileType.EMPTY)
      }
    }
  })

  it('creates independent rows (no shared array references)', () => {
    const grid = createEmptyGrid(3, 2)
    grid[0][0] = EditorTileType.SOLID
    expect(grid[1][0]).toBe(EditorTileType.EMPTY)
  })
})

describe('EDITOR_TILE_COLORS', () => {
  it('has a color defined for EMPTY', () => {
    expect(EDITOR_TILE_COLORS[EditorTileType.EMPTY]).toBeDefined()
  })

  it('has a color defined for SOLID', () => {
    expect(EDITOR_TILE_COLORS[EditorTileType.SOLID]).toBeDefined()
  })

  it('has a color defined for PLATFORM', () => {
    expect(EDITOR_TILE_COLORS[EditorTileType.PLATFORM]).toBeDefined()
  })

  it('has a color defined for START', () => {
    expect(EDITOR_TILE_COLORS[EditorTileType.START]).toBeDefined()
  })

  it('has a color defined for GOAL', () => {
    expect(EDITOR_TILE_COLORS[EditorTileType.GOAL]).toBeDefined()
  })

  it('EMPTY and SOLID have distinct colors', () => {
    expect(EDITOR_TILE_COLORS[EditorTileType.EMPTY]).not.toBe(EDITOR_TILE_COLORS[EditorTileType.SOLID])
  })

  it('START and GOAL have distinct colors', () => {
    expect(EDITOR_TILE_COLORS[EditorTileType.START]).not.toBe(EDITOR_TILE_COLORS[EditorTileType.GOAL])
  })
})

describe('tileFromPixel', () => {
  it('converts pixel (0, 0) to tile (0, 0)', () => {
    expect(tileFromPixel(0, 0, TILE_SIZE)).toEqual({ col: 0, row: 0 })
  })

  it('converts pixel at the start of a tile boundary to that tile', () => {
    expect(tileFromPixel(TILE_SIZE, 0, TILE_SIZE)).toEqual({ col: 1, row: 0 })
  })

  it('converts pixel in the middle of a tile to the enclosing tile', () => {
    expect(tileFromPixel(TILE_SIZE + 1, TILE_SIZE + 1, TILE_SIZE)).toEqual({ col: 1, row: 1 })
  })

  it('converts pixel one before tile boundary to previous tile', () => {
    expect(tileFromPixel(TILE_SIZE - 1, 0, TILE_SIZE)).toEqual({ col: 0, row: 0 })
  })
})

describe('pixelFromTile', () => {
  it('converts tile (0, 0) to pixel (0, 0)', () => {
    expect(pixelFromTile(0, 0, TILE_SIZE)).toEqual({ x: 0, y: 0 })
  })

  it('converts tile (1, 0) to pixel (TILE_SIZE, 0)', () => {
    expect(pixelFromTile(1, 0, TILE_SIZE)).toEqual({ x: TILE_SIZE, y: 0 })
  })

  it('converts tile (2, 3) to correct pixel position', () => {
    expect(pixelFromTile(2, 3, TILE_SIZE)).toEqual({ x: 2 * TILE_SIZE, y: 3 * TILE_SIZE })
  })

  it('tileFromPixel and pixelFromTile are inverse operations', () => {
    const col = 4
    const row = 2
    const { x, y } = pixelFromTile(col, row, TILE_SIZE)
    expect(tileFromPixel(x, y, TILE_SIZE)).toEqual({ col, row })
  })
})
