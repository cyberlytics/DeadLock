import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { saveMap, getMaps, savedMapToTileMapData, deleteMap } from '@/api/maps-api';

const validData = {
  version: 1 as const,
  title: 'Test Map',
  cols: 5,
  rows: 5,
  tiles: Array(25).fill(0) as number[],
};

function mockFetch(status: number, body: unknown) {
  return vi.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  });
}

beforeEach(() => {
  vi.stubGlobal('fetch', mockFetch(201, { _id: 'abc', title: 'Test Map', cols: 5, rows: 5 }));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('saveMap', () => {
  it('sends a POST request to /api/maps with credentials', async () => {
    const fetchSpy = mockFetch(201, { _id: 'abc' });
    vi.stubGlobal('fetch', fetchSpy);
    await saveMap(validData);
    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/maps',
      expect.objectContaining({ method: 'POST', credentials: 'include' }),
    );
  });

  it('encodes title, cols, rows and tiles in the JSON body', async () => {
    const fetchSpy = mockFetch(201, { _id: 'abc' });
    vi.stubGlobal('fetch', fetchSpy);
    await saveMap(validData);
    const body = JSON.parse((fetchSpy.mock.calls[0][1] as RequestInit).body as string);
    expect(body.title).toBe('Test Map');
    expect(body.cols).toBe(5);
    expect(body.rows).toBe(5);
    expect(body.tiles).toHaveLength(25);
  });

  it('returns the saved map document on success', async () => {
    vi.stubGlobal('fetch', mockFetch(201, { _id: 'xyz', title: 'Test Map', cols: 5, rows: 5 }));
    const result = await saveMap(validData);
    expect(result._id).toBe('xyz');
    expect(result.title).toBe('Test Map');
  });

  it('throws UNAUTHORIZED when the server returns 401', async () => {
    vi.stubGlobal('fetch', mockFetch(401, { error: 'Unauthorized' }));
    await expect(saveMap(validData)).rejects.toThrow('UNAUTHORIZED');
  });

  it('throws VALIDATION_ERROR when the server returns 400', async () => {
    vi.stubGlobal('fetch', mockFetch(400, { error: 'Invalid payload' }));
    await expect(saveMap(validData)).rejects.toThrow('VALIDATION_ERROR');
  });

  it('throws NETWORK_ERROR when fetch itself rejects (no connection)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    await expect(saveMap(validData)).rejects.toThrow('NETWORK_ERROR');
  });
});

const savedMapFixture = {
  _id: 'abc123',
  title: 'My Map',
  cols: 3,
  rows: 2,
  // row 0: START(3) SOLID(1) EMPTY(0)
  // row 1: EMPTY(0) SOLID(1) GOAL(4)
  tiles: [3, 1, 0, 0, 1, 4],
};

describe('deleteMap', () => {
  it('sends a DELETE request to /api/maps/:id with credentials', async () => {
    const fetchSpy = mockFetch(204, null)
    vi.stubGlobal('fetch', fetchSpy)
    await deleteMap('abc123')
    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/maps/abc123',
      expect.objectContaining({ method: 'DELETE', credentials: 'include' }),
    )
  })

  it('resolves without error on 204', async () => {
    vi.stubGlobal('fetch', mockFetch(204, null))
    await expect(deleteMap('abc123')).resolves.toBeUndefined()
  })

  it('throws UNAUTHORIZED when the server returns 401', async () => {
    vi.stubGlobal('fetch', mockFetch(401, { error: 'Unauthorized' }))
    await expect(deleteMap('abc123')).rejects.toThrow('UNAUTHORIZED')
  })

  it('throws FORBIDDEN when the server returns 403', async () => {
    vi.stubGlobal('fetch', mockFetch(403, { error: 'Forbidden' }))
    await expect(deleteMap('abc123')).rejects.toThrow('FORBIDDEN')
  })

  it('throws NOT_FOUND when the server returns 404', async () => {
    vi.stubGlobal('fetch', mockFetch(404, { error: 'Not found' }))
    await expect(deleteMap('abc123')).rejects.toThrow('NOT_FOUND')
  })

  it('throws NETWORK_ERROR when fetch rejects', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    await expect(deleteMap('abc123')).rejects.toThrow('NETWORK_ERROR')
  })
})

describe('getMaps', () => {
  it('sends a GET request to /api/maps with credentials', async () => {
    const fetchSpy = mockFetch(200, [savedMapFixture]);
    vi.stubGlobal('fetch', fetchSpy);
    await getMaps();
    expect(fetchSpy).toHaveBeenCalledWith('/api/maps', expect.objectContaining({ credentials: 'include' }));
  });

  it('returns the array of saved maps on success', async () => {
    vi.stubGlobal('fetch', mockFetch(200, [savedMapFixture]));
    const result = await getMaps();
    expect(result).toHaveLength(1);
    expect(result[0]._id).toBe('abc123');
    expect(result[0].title).toBe('My Map');
  });

  it('returns an empty array when the server returns an empty list', async () => {
    vi.stubGlobal('fetch', mockFetch(200, []));
    const result = await getMaps();
    expect(result).toEqual([]);
  });

  it('throws NETWORK_ERROR when fetch rejects', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    await expect(getMaps()).rejects.toThrow('NETWORK_ERROR');
  });
});

describe('savedMapToTileMapData', () => {
  it('sets width and height from cols and rows', () => {
    const result = savedMapToTileMapData(savedMapFixture);
    expect(result.width).toBe(3);
    expect(result.height).toBe(2);
  });

  it('converts the flat tiles array to a 2D grid', () => {
    const result = savedMapToTileMapData(savedMapFixture);
    expect(result.tiles).toHaveLength(2);
    expect(result.tiles[0]).toHaveLength(3);
  });

  it('maps SOLID tiles (1) to 1 and EMPTY tiles (0) to 0', () => {
    const result = savedMapToTileMapData(savedMapFixture);
    expect(result.tiles[0][1]).toBe(1); // solid
    expect(result.tiles[0][2]).toBe(0); // empty
    expect(result.tiles[1][0]).toBe(0); // empty
    expect(result.tiles[1][1]).toBe(1); // solid
  });

  it('extracts startX and startY from the START tile (3)', () => {
    const result = savedMapToTileMapData(savedMapFixture);
    expect(result.startX).toBe(0);
    expect(result.startY).toBe(0);
  });

  it('extracts goalX and goalY from the GOAL tile (4)', () => {
    const result = savedMapToTileMapData(savedMapFixture);
    expect(result.goalX).toBe(2);
    expect(result.goalY).toBe(1);
  });

  it('sets START and GOAL cells to AIR (0) in the tile grid', () => {
    const result = savedMapToTileMapData(savedMapFixture);
    expect(result.tiles[0][0]).toBe(0); // START → AIR
    expect(result.tiles[1][2]).toBe(0); // GOAL  → AIR
  });

  it('maps PLATFORM tiles (2) to 2', () => {
    const map = { ...savedMapFixture, cols: 2, rows: 1, tiles: [2, 0] };
    const result = savedMapToTileMapData(map);
    expect(result.tiles[0][0]).toBe(2);
  });
});
