import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiRequest, establishSession, setCsrfToken } from './auth-api';

afterEach(() => {
  vi.restoreAllMocks();
  setCsrfToken(null);
});

describe('auth API client', () => {
  it('sends same-site cookies and the in-memory CSRF token on writes', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    setCsrfToken('csrf-value');

    await apiRequest('/users/me', { method: 'PATCH', body: JSON.stringify({ bio: 'fan' }) });

    const [, init] = fetchMock.mock.calls[0]!;
    expect(init?.credentials).toBe('include');
    expect(new Headers(init?.headers).get('X-CSRF-Token')).toBe('csrf-value');
  });

  it('keeps new session CSRF material in memory after login', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ user: { id: 'u1' }, csrfToken: 'rotated-token' }), {
        status: 200,
      }),
    );
    await establishSession('/auth/login', { loginIdentifier: 'fan', password: 'secret' });
    fetchMock.mockClear();
    fetchMock.mockResolvedValue(new Response('{}', { status: 200 }));

    await apiRequest('/users/me/password', { method: 'PUT', body: '{}' });

    expect(new Headers(fetchMock.mock.calls[0]![1]?.headers).get('X-CSRF-Token')).toBe(
      'rotated-token',
    );
  });
});
