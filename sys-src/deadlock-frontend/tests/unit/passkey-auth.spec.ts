import { describe, it, expect, vi } from 'vitest';
import { passkeyLogin } from '@/utils/passkey-auth';

describe('passkeyLogin — begin request', () => {
  it('throws with server error message when begin returns non-ok', async () => {
    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: false,
      json: () => Promise.resolve({ error: 'User not found' }),
    } as unknown as Response);

    await expect(passkeyLogin('unknown@example.com', vi.fn())).rejects.toThrow('User not found');
  });

  it('sends usernameOrEmail in begin request body', async () => {
    const fakeOptions = { challenge: 'abc123' };
    const fakeUser = { id: '1', username: 'alice', email: 'alice@example.com' };

    global.fetch = vi.fn()
      .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(fakeOptions) } as unknown as Response)
      .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(fakeUser) } as unknown as Response);

    const mockAuth = vi.fn().mockResolvedValue({ id: 'cred-id', type: 'public-key' });
    await passkeyLogin('alice', mockAuth);

    const beginCall = (global.fetch as ReturnType<typeof vi.fn>).mock.calls[0];
    const body = JSON.parse(beginCall[1].body as string);
    expect(body.usernameOrEmail).toBe('alice');
  });

  it('sends request to /api/auth/passkey/login/begin', async () => {
    const fakeOptions = { challenge: 'abc123' };
    const fakeUser = { id: '1', username: 'alice', email: 'alice@example.com' };

    global.fetch = vi.fn()
      .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(fakeOptions) } as unknown as Response)
      .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(fakeUser) } as unknown as Response);

    const mockAuth = vi.fn().mockResolvedValue({ id: 'cred-id' });
    await passkeyLogin('alice', mockAuth);

    const [url] = (global.fetch as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(url).toBe('/api/auth/passkey/login/begin');
  });
});

describe('passkeyLogin — authenticateFn', () => {
  it('calls authenticateFn with options returned from begin', async () => {
    const fakeOptions = { challenge: 'xyz', allowCredentials: [] };
    const fakeCredential = { id: 'cred-id', type: 'public-key' };
    const fakeUser = { id: '1', username: 'alice', email: 'alice@example.com' };

    global.fetch = vi.fn()
      .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(fakeOptions) } as unknown as Response)
      .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(fakeUser) } as unknown as Response);

    const mockAuth = vi.fn().mockResolvedValue(fakeCredential);
    await passkeyLogin('alice@example.com', mockAuth);

    expect(mockAuth).toHaveBeenCalledWith({ optionsJSON: fakeOptions });
  });
});

describe('passkeyLogin — complete request', () => {
  it('sends credential and usernameOrEmail to complete endpoint', async () => {
    const fakeOptions = { challenge: 'abc123' };
    const fakeCredential = { id: 'cred-id', type: 'public-key', response: {} };
    const fakeUser = { id: '1', username: 'alice', email: 'alice@example.com' };

    global.fetch = vi.fn()
      .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(fakeOptions) } as unknown as Response)
      .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(fakeUser) } as unknown as Response);

    const mockAuth = vi.fn().mockResolvedValue(fakeCredential);
    await passkeyLogin('alice', mockAuth);

    const completeCall = (global.fetch as ReturnType<typeof vi.fn>).mock.calls[1];
    const body = JSON.parse(completeCall[1].body as string);
    expect(body.id).toBe('cred-id');
    expect(body.usernameOrEmail).toBe('alice');
  });

  it('throws when complete returns non-ok', async () => {
    const fakeOptions = { challenge: 'abc123' };
    const fakeCredential = { id: 'cred-id', type: 'public-key' };

    global.fetch = vi.fn()
      .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(fakeOptions) } as unknown as Response)
      .mockResolvedValueOnce({ ok: false, json: () => Promise.resolve({}) } as unknown as Response);

    const mockAuth = vi.fn().mockResolvedValue(fakeCredential);
    await expect(passkeyLogin('alice', mockAuth)).rejects.toThrow();
  });

  it('returns user data on success', async () => {
    const fakeOptions = { challenge: 'abc123' };
    const fakeCredential = { id: 'cred-id', type: 'public-key' };
    const fakeUser = { id: '42', username: 'bob', email: 'bob@example.com' };

    global.fetch = vi.fn()
      .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(fakeOptions) } as unknown as Response)
      .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(fakeUser) } as unknown as Response);

    const mockAuth = vi.fn().mockResolvedValue(fakeCredential);
    const result = await passkeyLogin('bob', mockAuth);

    expect(result).toEqual(fakeUser);
  });
});
