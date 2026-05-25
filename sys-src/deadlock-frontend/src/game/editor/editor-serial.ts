import { EditorTileType, type EditorTileTypeValue } from './editor-grid';
import type { TileMapData } from '../types';

const CURRENT_VERSION = 1;

const VALID_TILE_VALUES = new Set<number>(Object.values(EditorTileType));

export interface SerializedMap {
  version: number;
  title: string;
  cols: number;
  rows: number;
  tiles: number[];
}

export function serializeMap(
  grid: EditorTileTypeValue[][],
  title: string,
): SerializedMap {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;
  const tiles: number[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      tiles.push(grid[r][c]);
    }
  }
  return { version: CURRENT_VERSION, title, cols, rows, tiles };
}

export function editorGridToTileMapData(
  grid: EditorTileTypeValue[][],
  title: string,
): TileMapData {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;
  let startX = 0, startY = 0, goalX = 0, goalY = 0;
  const tiles: number[][] = [];

  for (let r = 0; r < rows; r++) {
    const row: number[] = [];
    for (let c = 0; c < cols; c++) {
      const cell = grid[r][c];
      if (cell === EditorTileType.START)      { startX = c; startY = r; row.push(0); }
      else if (cell === EditorTileType.GOAL)  { goalX  = c; goalY  = r; row.push(0); }
      else                                    { row.push(cell); } // 0→0, 1→1, 2→2
    }
    tiles.push(row);
  }

  return { id: '__playtest__', name: title, width: cols, height: rows, tiles, startX, startY, goalX, goalY };
}

export function deserializeMap(raw: unknown): { grid: EditorTileTypeValue[][]; title: string } {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Invalid map data: expected an object');
  }

  const data = raw as Record<string, unknown>;

  if (data['version'] !== CURRENT_VERSION) {
    throw new Error(`Unsupported map version: ${data['version']}`);
  }

  if (typeof data['title'] !== 'string') {
    throw new Error('Invalid map data: title must be a string');
  }

  const cols = data['cols'];
  const rows = data['rows'];
  const tiles = data['tiles'];

  if (typeof cols !== 'number' || typeof rows !== 'number') {
    throw new Error('Invalid map data: cols and rows must be numbers');
  }

  if (!Array.isArray(tiles)) {
    throw new Error('Invalid map data: tiles must be an array');
  }

  if (tiles.length !== cols * rows) {
    throw new Error(`Invalid map data: expected ${cols * rows} tiles, got ${tiles.length}`);
  }

  for (const tile of tiles) {
    if (!VALID_TILE_VALUES.has(tile)) {
      throw new Error(`Invalid map data: unknown tile value ${tile}`);
    }
  }

  const grid: EditorTileTypeValue[][] = [];
  for (let r = 0; r < rows; r++) {
    const row: EditorTileTypeValue[] = [];
    for (let c = 0; c < cols; c++) {
      row.push(tiles[r * cols + c] as EditorTileTypeValue);
    }
    grid.push(row);
  }

  return { grid, title: data['title'] as string };
}
