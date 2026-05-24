import { EditorTileType, type EditorTileTypeValue } from './editor-grid';
import { TOOLBAR_TOOLS } from './editor-toolbar';

const TOOL_TILE_MAP = new Map<string, EditorTileTypeValue>(
  TOOLBAR_TOOLS.filter(t => t.tileType !== null).map(t => [t.id, t.tileType!]),
);

function cloneGrid(grid: EditorTileTypeValue[][]): EditorTileTypeValue[][] {
  return grid.map(row => [...row]);
}

function inBounds(grid: EditorTileTypeValue[][], col: number, row: number): boolean {
  return row >= 0 && row < grid.length && col >= 0 && col < (grid[0]?.length ?? 0);
}

function clearType(grid: EditorTileTypeValue[][], type: EditorTileTypeValue): void {
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[r].length; c++) {
      if (grid[r][c] === type) grid[r][c] = EditorTileType.EMPTY;
    }
  }
}

export function paintTile(
  grid: EditorTileTypeValue[][],
  col: number,
  row: number,
  toolId: string,
): EditorTileTypeValue[][] {
  if (!inBounds(grid, col, row)) return grid;

  const tileType = toolId === 'eraser' ? EditorTileType.EMPTY : TOOL_TILE_MAP.get(toolId);
  if (tileType === undefined) return grid;

  const next = cloneGrid(grid);

  if (tileType === EditorTileType.START) clearType(next, EditorTileType.START);
  if (tileType === EditorTileType.GOAL)  clearType(next, EditorTileType.GOAL);

  next[row][col] = tileType;
  return next;
}

export function eraseTile(
  grid: EditorTileTypeValue[][],
  col: number,
  row: number,
): EditorTileTypeValue[][] {
  return paintTile(grid, col, row, 'eraser');
}

export function findTile(
  grid: EditorTileTypeValue[][],
  type: EditorTileTypeValue,
): { col: number; row: number } | null {
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[r].length; c++) {
      if (grid[r][c] === type) return { col: c, row: r };
    }
  }
  return null;
}
