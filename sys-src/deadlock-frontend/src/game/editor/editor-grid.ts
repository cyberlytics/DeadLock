export const EditorTileType = {
  EMPTY:    0,
  SOLID:    1,
  PLATFORM: 2,
  START:    3,
  GOAL:     4,
} as const;
export type EditorTileTypeValue = typeof EditorTileType[keyof typeof EditorTileType];

export function createEmptyGrid(cols: number, rows: number): EditorTileTypeValue[][] {
  return Array.from({ length: rows }, () => Array<EditorTileTypeValue>(cols).fill(EditorTileType.EMPTY));
}

export const EDITOR_TILE_COLORS: Record<EditorTileTypeValue, number> = {
  [EditorTileType.EMPTY]:    0x1A1A1A,
  [EditorTileType.SOLID]:    0x2A2A28,
  [EditorTileType.PLATFORM]: 0x4A3B1A,
  [EditorTileType.START]:    0x157055,
  [EditorTileType.GOAL]:     0xB33333,
};

export function tileFromPixel(px: number, py: number, tileSize: number): { col: number; row: number } {
  return {
    col: Math.floor(px / tileSize),
    row: Math.floor(py / tileSize),
  };
}

export function pixelFromTile(col: number, row: number, tileSize: number): { x: number; y: number } {
  return {
    x: col * tileSize,
    y: row * tileSize,
  };
}
