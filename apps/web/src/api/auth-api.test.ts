import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  apiRequest,
  AuthStateError,
  clearAuthState,
  establishSession,
  getAuthGeneration,
  getCurrentUser,
  isAuthBlocked,
  setCsrfToken,
  setCurrentUser,
  subscribeToAuthNotice,
} from './auth-api';

afterEach(() => {
  vi.restoreAllMocks();
  clearAuthState({ reason: 'logout', blockUntilLogin: false, broadcast: false });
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
    await establishSession('/auth/login', { identifier: 'fan', password: 'secret' });
    fetchMock.mockClear();
    fetchMock.mockResolvedValue(new Response('{}', { status: 200 }));

    await apiRequest('/users/me/password', { method: 'PUT', body: '{}' });

    expect(new Headers(fetchMock.mock.calls[0]![1]?.headers).get('X-CSRF-Token')).toBe(
      'rotated-token',
    );
  });

  it('clears an active session and emits one expiry notice after an authenticated 401', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      if (String(input).endsWith('/auth/login')) {
        return new Response(JSON.stringify({ user: { id: 'u1' }, csrfToken: 'session-1' }), {
          status: 200,
        });
      }
      return new Response(JSON.stringify({ message: 'Unauthorized' }), { status: 401 });
    });
    await establishSession('/auth/login', {});
    const notices: string[] = [];
    const unsubscribe = subscribeToAuthNotice((notice) => {
      if (notice) notices.push(notice.reason);
    });

    const error = await apiRequest('/users/me').catch((reason: unknown) => reason);

    expect(error).toBeInstanceOf(AuthStateError);
    expect(getCurrentUser()).toBeNull();
    expect(isAuthBlocked()).toBe(true);
    expect(notices).toEqual(['session-expired']);
    unsubscribe();
  });

  it('does not clear a newer login when an older request returns 401', async () => {
    let resolveOldRequest!: (response: Response) => void;
    const oldResponse = new Promise<Response>((resolve) => {
      resolveOldRequest = resolve;
    });
    let loginNumber = 0;
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      if (String(input).endsWith('/auth/login')) {
        loginNumber += 1;
        return new Response(
          JSON.stringify({ user: { id: `user-${loginNumber}` }, csrfToken: `csrf-${loginNumber}` }),
          { status: 200 },
        );
      }
      return oldResponse;
    });
    await establishSession('/auth/login', { identifier: 'first-user' });
    const generationOfOldRequest = getAuthGeneration();
    const staleRequest = apiRequest('/users/me');
    await establishSession('/auth/login', { identifier: 'different-user' });
    const generationOfNewSession = getAuthGeneration();
    resolveOldRequest(new Response(JSON.stringify({ message: 'Unauthorized' }), { status: 401 }));

    const staleError = await staleRequest.catch((reason: unknown) => reason);

    expect(staleError).toBeInstanceOf(AuthStateError);
    expect((staleError as AuthStateError).kind).toBe('stale');
    expect(generationOfNewSession).toBeGreaterThan(generationOfOldRequest);
    expect(getCurrentUser()?.id).toBe('user-2');
    expect(isAuthBlocked()).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('ignores a successful response from the previous session after another account logs in', async () => {
    let resolveOldRequest!: (response: Response) => void;
    const oldResponse = new Promise<Response>((resolve) => {
      resolveOldRequest = resolve;
    });
    let loginNumber = 0;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      if (String(input).endsWith('/auth/login')) {
        loginNumber += 1;
        return new Response(
          JSON.stringify({ user: { id: `user-${loginNumber}` }, csrfToken: `csrf-${loginNumber}` }),
          { status: 200 },
        );
      }
      return oldResponse;
    });
    await establishSession('/auth/login', { identifier: 'first-user' });
    const staleProfileRequest = apiRequest('/users/me');
    await establishSession('/auth/login', { identifier: 'different-user' });
    resolveOldRequest(
      new Response(JSON.stringify({ id: 'user-1', displayName: 'Previous account' }), {
        status: 200,
      }),
    );

    const staleResponse = await staleProfileRequest.catch((reason: unknown) => reason);

    expect(staleResponse).toBeInstanceOf(AuthStateError);
    expect((staleResponse as AuthStateError).kind).toBe('stale');
    expect(getCurrentUser()?.id).toBe('user-2');
  });

  it('does not treat an anonymous 401 or failed login as an expired active session', async () => {
    setCurrentUser(null);
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(
        new Response(JSON.stringify({ message: 'Unauthorized' }), { status: 401 }),
      );
    const notices: string[] = [];
    const unsubscribe = subscribeToAuthNotice((notice) => {
      if (notice) notices.push(notice.reason);
    });

    await expect(apiRequest('/auth/csrf')).rejects.toThrow('Unauthorized');
    await expect(apiRequest('/auth/login', { method: 'POST', body: '{}' })).rejects.toThrow(
      '(401)',
    );

    expect(isAuthBlocked()).toBe(false);
    expect(notices).toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    unsubscribe();
  });

  it('keeps public responses intact and emits only one notice for concurrent session failures', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      if (String(input).endsWith('/auth/login')) {
        return new Response(JSON.stringify({ user: { id: 'u1' }, csrfToken: 'session-1' }), {
          status: 200,
        });
      }
      if (String(input).endsWith('/artists')) return new Response('{"items":[]}', { status: 200 });
      return new Response(JSON.stringify({ message: 'Unauthorized' }), { status: 401 });
    });
    await establishSession('/auth/login', {});
    const notices: string[] = [];
    const unsubscribe = subscribeToAuthNotice((notice) => {
      if (notice) notices.push(notice.reason);
    });

    await expect(apiRequest('/artists')).resolves.toEqual({ items: [] });
    const results = await Promise.allSettled([apiRequest('/users/me'), apiRequest('/users/me')]);

    expect(results.every((result) => result.status === 'rejected')).toBe(true);
    expect(notices).toEqual(['session-expired']);
    expect(getCurrentUser()).toBeNull();
    unsubscribe();
  });
});
