import type { SerializedMap } from '@/game/editor/editor-serial';

export interface SavedMap {
  _id: string;
  title: string;
  cols: number;
  rows: number;
  tiles: number[];
  createdAt?: string;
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
