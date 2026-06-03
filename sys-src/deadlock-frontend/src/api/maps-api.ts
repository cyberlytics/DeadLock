import type { SerializedMap } from '@/game/editor/editor-serial';
import type { TileMapData } from '@/game/types';

export interface SavedMap {
  _id: string;
  title: string;
  cols: number;
  rows: number;
  tiles: number[];
  createdAt?: string;
}

export function savedMapToTileMapData(map: SavedMap): TileMapData {
  let startX = 0, startY = 0, goalX = 0, goalY = 0;
  const tiles: number[][] = [];
  for (let row = 0; row < map.rows; row++) {
    const rowArr: number[] = [];
    for (let col = 0; col < map.cols; col++) {
      const t = map.tiles[row * map.cols + col];
      if (t === 3) { startX = col; startY = row; rowArr.push(0); }
      else if (t === 4) { goalX = col; goalY = row; rowArr.push(0); }
      else rowArr.push(t === 1 ? 1 : t === 2 ? 2 : 0);
    }
    tiles.push(rowArr);
  }
  return {
    id: map._id,
    name: map.title,
    width: map.cols,
    height: map.rows,
    tiles,
    startX, startY, goalX, goalY,
  };
}

export async function getMaps(): Promise<SavedMap[]> {
  let res: Response;
  try {
    res = await fetch('/api/maps', { credentials: 'include' });
  } catch {
    throw new Error('NETWORK_ERROR');
  }
  return res.json() as Promise<SavedMap[]>;
}

export async function deleteMap(id: string): Promise<void> {
  let res: Response;
  try {
    res = await fetch(`/api/maps/${id}`, { method: 'DELETE', credentials: 'include' });
  } catch {
    throw new Error('NETWORK_ERROR');
  }
  if (res.status === 401) throw new Error('UNAUTHORIZED');
  if (res.status === 403) throw new Error('FORBIDDEN');
  if (res.status === 404) throw new Error('NOT_FOUND');
}

export async function saveMap(data: SerializedMap): Promise<SavedMap> {
  let res: Response;
  try {
    res = await fetch('/api/maps', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: data.title, cols: data.cols, rows: data.rows, tiles: data.tiles }),
      credentials: 'include',
    });
  } catch {
    throw new Error('NETWORK_ERROR');
  }
  if (res.status === 401) throw new Error('UNAUTHORIZED');
  if (!res.ok) throw new Error('VALIDATION_ERROR');
  return res.json() as Promise<SavedMap>;
}
