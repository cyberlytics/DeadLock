import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { saveMap } from '@/api/maps-api';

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
