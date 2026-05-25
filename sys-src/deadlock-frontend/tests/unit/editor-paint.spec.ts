import { describe, it, expect } from 'vitest'
import { paintTile, eraseTile, findTile } from '@/game/editor/editor-paint'
import { createEmptyGrid, EditorTileType } from '@/game/editor/editor-grid'

describe('paintTile — basic placement', () => {
  it('places a SOLID tile at the given position', () => {
    const grid = createEmptyGrid(5, 5)
    const next = paintTile(grid, 2, 3, 'solid')
    expect(next[3][2]).toBe(EditorTileType.SOLID)
  })

  it('places a PLATFORM tile at the given position', () => {
    const grid = createEmptyGrid(5, 5)
    const next = paintTile(grid, 1, 1, 'platform')
    expect(next[1][1]).toBe(EditorTileType.PLATFORM)
  })

  it('does not mutate the original grid', () => {
    const grid = createEmptyGrid(5, 5)
    paintTile(grid, 2, 2, 'solid')
    expect(grid[2][2]).toBe(EditorTileType.EMPTY)
  })

  it('leaves all other tiles unchanged', () => {
    const grid = createEmptyGrid(3, 3)
    const next = paintTile(grid, 1, 1, 'solid')
    expect(next[0][0]).toBe(EditorTileType.EMPTY)
    expect(next[2][2]).toBe(EditorTileType.EMPTY)
  })

  it('returns the same grid when painting an already-matching tile', () => {
    const grid = createEmptyGrid(3, 3)
    const after = paintTile(grid, 1, 1, 'solid')
    const again = paintTile(after, 1, 1, 'solid')
    expect(again[1][1]).toBe(EditorTileType.SOLID)
  })
})

describe('paintTile — out-of-bounds', () => {
  it('returns the grid unchanged for a negative column', () => {
    const grid = createEmptyGrid(5, 5)
    const next = paintTile(grid, -1, 0, 'solid')
    expect(next).toEqual(grid)
  })

  it('returns the grid unchanged for a row beyond height', () => {
    const grid = createEmptyGrid(5, 5)
    const next = paintTile(grid, 0, 10, 'solid')
    expect(next).toEqual(grid)
  })

  it('returns the grid unchanged for a column beyond width', () => {
    const grid = createEmptyGrid(5, 5)
    const next = paintTile(grid, 10, 0, 'solid')
    expect(next).toEqual(grid)
  })
})

describe('paintTile — eraser', () => {
  it('sets a tile back to EMPTY', () => {
    const grid = createEmptyGrid(5, 5)
    const withTile = paintTile(grid, 2, 2, 'solid')
    const erased = paintTile(withTile, 2, 2, 'eraser')
    expect(erased[2][2]).toBe(EditorTileType.EMPTY)
  })

  it('erasing an already empty tile keeps it EMPTY', () => {
    const grid = createEmptyGrid(5, 5)
    const next = paintTile(grid, 0, 0, 'eraser')
    expect(next[0][0]).toBe(EditorTileType.EMPTY)
  })
})

describe('paintTile — START uniqueness', () => {
  it('places the START tile at the new position', () => {
    const grid = createEmptyGrid(5, 5)
    const next = paintTile(grid, 1, 1, 'start')
    expect(next[1][1]).toBe(EditorTileType.START)
  })

  it('clears the previous START when a new one is placed', () => {
    const grid = createEmptyGrid(5, 5)
    const first = paintTile(grid, 0, 0, 'start')
    const second = paintTile(first, 4, 4, 'start')
    expect(second[0][0]).toBe(EditorTileType.EMPTY)
    expect(second[4][4]).toBe(EditorTileType.START)
  })

  it('only one START exists after two placements', () => {
    const grid = createEmptyGrid(5, 5)
    const first = paintTile(grid, 0, 0, 'start')
    const second = paintTile(first, 3, 3, 'start')
    let startCount = 0
    for (const row of second) for (const cell of row) if (cell === EditorTileType.START) startCount++
    expect(startCount).toBe(1)
  })
})

describe('paintTile — GOAL uniqueness', () => {
  it('places the GOAL tile at the new position', () => {
    const grid = createEmptyGrid(5, 5)
    const next = paintTile(grid, 4, 4, 'goal')
    expect(next[4][4]).toBe(EditorTileType.GOAL)
  })

  it('clears the previous GOAL when a new one is placed', () => {
    const grid = createEmptyGrid(5, 5)
    const first = paintTile(grid, 0, 0, 'goal')
    const second = paintTile(first, 4, 4, 'goal')
    expect(second[0][0]).toBe(EditorTileType.EMPTY)
    expect(second[4][4]).toBe(EditorTileType.GOAL)
  })

  it('only one GOAL exists after two placements', () => {
    const grid = createEmptyGrid(5, 5)
    const first = paintTile(grid, 0, 0, 'goal')
    const second = paintTile(first, 3, 3, 'goal')
    let goalCount = 0
    for (const row of second) for (const cell of row) if (cell === EditorTileType.GOAL) goalCount++
    expect(goalCount).toBe(1)
  })

  it('START and GOAL can coexist independently', () => {
    const grid = createEmptyGrid(5, 5)
    const withStart = paintTile(grid, 0, 0, 'start')
    const withBoth = paintTile(withStart, 4, 4, 'goal')
    expect(withBoth[0][0]).toBe(EditorTileType.START)
    expect(withBoth[4][4]).toBe(EditorTileType.GOAL)
  })
})

describe('eraseTile', () => {
  it('sets the tile to EMPTY', () => {
    const grid = createEmptyGrid(5, 5)
    const withTile = paintTile(grid, 2, 2, 'solid')
    const erased = eraseTile(withTile, 2, 2)
    expect(erased[2][2]).toBe(EditorTileType.EMPTY)
  })

  it('does not mutate the original grid', () => {
    const grid = createEmptyGrid(5, 5)
    const withTile = paintTile(grid, 2, 2, 'solid')
    eraseTile(withTile, 2, 2)
    expect(withTile[2][2]).toBe(EditorTileType.SOLID)
  })

  it('is safe for out-of-bounds positions', () => {
    const grid = createEmptyGrid(3, 3)
    expect(() => eraseTile(grid, -1, 99)).not.toThrow()
  })
})

describe('findTile', () => {
  it('returns the position of a tile type', () => {
    const grid = createEmptyGrid(5, 5)
    const withStart = paintTile(grid, 2, 3, 'start')
    expect(findTile(withStart, EditorTileType.START)).toEqual({ col: 2, row: 3 })
  })

  it('returns null when the tile type is not present', () => {
    const grid = createEmptyGrid(5, 5)
    expect(findTile(grid, EditorTileType.GOAL)).toBeNull()
  })
})
