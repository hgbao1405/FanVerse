export interface HealthResponse {
  status: 'ok';
  checks: { mongodb: 'ok' };
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly requestId?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export async function getHealth(signal?: AbortSignal): Promise<HealthResponse> {
  let response: Response;
  try {
    response = await fetch('/api/v1/health', {
      method: 'GET',
      headers: { Accept: 'application/json' },
      credentials: 'include',
      signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ApiError('Không thể kết nối tới API. Hãy kiểm tra backend rồi thử lại.', 0);
  }

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as {
      detail?: string;
      requestId?: string;
    } | null;
    throw new ApiError(
      payload?.detail ?? 'Dịch vụ hiện chưa sẵn sàng.',
      response.status,
      payload?.requestId,
    );
  }

  return (await response.json()) as HealthResponse;
}
