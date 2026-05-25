import { describe, it, expect } from 'vitest';
import { serializeMap, deserializeMap, editorGridToTileMapData } from '@/game/editor/editor-serial';
import { createEmptyGrid, EditorTileType } from '@/game/editor/editor-grid';
import { paintTile } from '@/game/editor/editor-paint';

describe('serializeMap', () => {
  it('returns an object with version 1', () => {
    const grid = createEmptyGrid(5, 5);
    const result = serializeMap(grid, 'Test');
    expect(result.version).toBe(1);
  });

  it('includes the map title', () => {
    const grid = createEmptyGrid(5, 5);
    const result = serializeMap(grid, 'My Map');
    expect(result.title).toBe('My Map');
  });

  it('includes correct cols and rows', () => {
    const grid = createEmptyGrid(10, 7);
    const result = serializeMap(grid, 'T');
    expect(result.cols).toBe(10);
    expect(result.rows).toBe(7);
  });

  it('tiles is a flat array with length cols * rows', () => {
    const grid = createEmptyGrid(5, 4);
    const result = serializeMap(grid, 'T');
    expect(result.tiles).toHaveLength(20);
  });

  it('tiles are in row-major order (row 0 first)', () => {
    const grid = createEmptyGrid(3, 2);
    const withTile = paintTile(grid, 2, 0, 'solid'); // row 0, col 2
    const result = serializeMap(withTile, 'T');
    expect(result.tiles[2]).toBe(EditorTileType.SOLID); // index = row*cols + col = 0*3+2 = 2
  });

  it('preserves all tile types', () => {
    let grid = createEmptyGrid(5, 5);
    grid = paintTile(grid, 0, 0, 'solid');
    grid = paintTile(grid, 1, 0, 'platform');
    grid = paintTile(grid, 2, 0, 'start');
    grid = paintTile(grid, 3, 0, 'goal');
    const result = serializeMap(grid, 'T');
    expect(result.tiles[0]).toBe(EditorTileType.SOLID);
    expect(result.tiles[1]).toBe(EditorTileType.PLATFORM);
    expect(result.tiles[2]).toBe(EditorTileType.START);
    expect(result.tiles[3]).toBe(EditorTileType.GOAL);
  });

  it('empty grid serializes to all-zero tiles', () => {
    const grid = createEmptyGrid(3, 3);
    const result = serializeMap(grid, 'T');
    expect(result.tiles.every(t => t === EditorTileType.EMPTY)).toBe(true);
  });

  it('does not mutate the original grid', () => {
    const grid = createEmptyGrid(3, 3);
    serializeMap(grid, 'T');
    expect(grid[0][0]).toBe(EditorTileType.EMPTY);
  });
});

describe('deserializeMap', () => {
  it('restores the title', () => {
    const grid = createEmptyGrid(5, 5);
    const data = serializeMap(grid, 'Restored Title');
    const { title } = deserializeMap(data);
    expect(title).toBe('Restored Title');
  });

  it('restores the grid dimensions', () => {
    const grid = createEmptyGrid(10, 6);
    const data = serializeMap(grid, 'T');
    const { grid: restored } = deserializeMap(data);
    expect(restored.length).toBe(6);
    expect(restored[0].length).toBe(10);
  });

  it('restores tile values correctly (round-trip)', () => {
    let grid = createEmptyGrid(5, 5);
    grid = paintTile(grid, 2, 3, 'solid');
    grid = paintTile(grid, 0, 0, 'start');
    grid = paintTile(grid, 4, 4, 'goal');
    const data = serializeMap(grid, 'T');
    const { grid: restored } = deserializeMap(data);
    expect(restored[3][2]).toBe(EditorTileType.SOLID);
    expect(restored[0][0]).toBe(EditorTileType.START);
    expect(restored[4][4]).toBe(EditorTileType.GOAL);
  });

  it('throws when version is missing', () => {
    expect(() => deserializeMap({ title: 'T', cols: 1, rows: 1, tiles: [0] })).toThrow();
  });

  it('throws when version is unsupported', () => {
    expect(() => deserializeMap({ version: 99, title: 'T', cols: 1, rows: 1, tiles: [0] })).toThrow();
  });

  it('throws when title is missing', () => {
    expect(() => deserializeMap({ version: 1, cols: 1, rows: 1, tiles: [0] })).toThrow();
  });

  it('throws when tiles length does not match cols * rows', () => {
    expect(() => deserializeMap({ version: 1, title: 'T', cols: 2, rows: 2, tiles: [0, 0, 0] })).toThrow();
  });

  it('throws when a tile value is invalid', () => {
    expect(() => deserializeMap({ version: 1, title: 'T', cols: 1, rows: 1, tiles: [99] })).toThrow();
  });

  it('throws when input is not an object', () => {
    expect(() => deserializeMap(null)).toThrow();
    expect(() => deserializeMap('string')).toThrow();
    expect(() => deserializeMap(42)).toThrow();
  });

  it('throws when cols or rows are not numbers', () => {
    expect(() => deserializeMap({ version: 1, title: 'T', cols: '5', rows: 5, tiles: [0, 0, 0, 0, 0] })).toThrow();
  });

  it('throws when tiles is not an array', () => {
    expect(() => deserializeMap({ version: 1, title: 'T', cols: 1, rows: 1, tiles: 'abc' })).toThrow();
  });
});

describe('editorGridToTileMapData', () => {
  it('sets width and height from grid dimensions', () => {
    const grid = createEmptyGrid(10, 6);
    const result = editorGridToTileMapData(grid, 'T');
    expect(result.width).toBe(10);
    expect(result.height).toBe(6);
  });

  it('sets the map name to the given title', () => {
    const grid = createEmptyGrid(5, 5);
    const result = editorGridToTileMapData(grid, 'My Map');
    expect(result.name).toBe('My Map');
  });

  it('uses __playtest__ as id', () => {
    const grid = createEmptyGrid(5, 5);
    expect(editorGridToTileMapData(grid, 'T').id).toBe('__playtest__');
  });

  it('maps SOLID tiles (1) directly to game SOLID (1)', () => {
    const grid = paintTile(createEmptyGrid(5, 5), 2, 1, 'solid');
    expect(editorGridToTileMapData(grid, 'T').tiles[1][2]).toBe(1);
  });

  it('maps PLATFORM tiles (2) directly to game PLATFORM (2)', () => {
    const grid = paintTile(createEmptyGrid(5, 5), 1, 1, 'platform');
    expect(editorGridToTileMapData(grid, 'T').tiles[1][1]).toBe(2);
  });

  it('maps EMPTY tiles to 0 (AIR)', () => {
    const grid = createEmptyGrid(5, 5);
    expect(editorGridToTileMapData(grid, 'T').tiles[0][0]).toBe(0);
  });

  it('extracts startX and startY from the START tile position', () => {
    const grid = paintTile(createEmptyGrid(5, 5), 2, 3, 'start');
    const result = editorGridToTileMapData(grid, 'T');
    expect(result.startX).toBe(2);
    expect(result.startY).toBe(3);
  });

  it('replaces the START tile cell with 0 (AIR) in the output tiles', () => {
    const grid = paintTile(createEmptyGrid(5, 5), 2, 3, 'start');
    expect(editorGridToTileMapData(grid, 'T').tiles[3][2]).toBe(0);
  });

  it('extracts goalX and goalY from the GOAL tile position', () => {
    const grid = paintTile(createEmptyGrid(5, 5), 4, 4, 'goal');
    const result = editorGridToTileMapData(grid, 'T');
    expect(result.goalX).toBe(4);
    expect(result.goalY).toBe(4);
  });

  it('replaces the GOAL tile cell with 0 (AIR) in the output tiles', () => {
    const grid = paintTile(createEmptyGrid(5, 5), 4, 4, 'goal');
    expect(editorGridToTileMapData(grid, 'T').tiles[4][4]).toBe(0);
  });

  it('does not mutate the original grid', () => {
    const grid = paintTile(createEmptyGrid(5, 5), 2, 3, 'start');
    editorGridToTileMapData(grid, 'T');
    expect(grid[3][2]).toBe(EditorTileType.START);
  });
});
