import { afterEach, describe, expect, it, vi } from 'vitest';
import { getHealth } from './api-client';

afterEach(() => vi.unstubAllGlobals());

describe('getHealth', () => {
  it('returns the health response on success', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ status: 'ok', checks: { mongodb: 'ok' } }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    );

    await expect(getHealth()).resolves.toEqual({ status: 'ok', checks: { mongodb: 'ok' } });
  });

  it('keeps request context in API errors', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ detail: 'Mongo unavailable', requestId: 'req-1' }), {
          status: 503,
        }),
      ),
    );

    await expect(getHealth()).rejects.toMatchObject({
      status: 503,
      message: 'Mongo unavailable',
      requestId: 'req-1',
    });
  });
});
