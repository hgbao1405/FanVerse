export interface UserProfile {
  id: string;
  displayName: string;
  email: string | null;
  username: string | null;
  avatarUrl: string | null;
  bio: string | null;
  globalRole: 'FAN' | 'MODERATOR' | 'ADMIN';
  status: 'ACTIVE' | 'LOCKED' | 'DELETED';
}

export interface AuthResponse {
  user: UserProfile;
  csrfToken: string;
}

let csrfToken: string | null = null;

export function setCsrfToken(value: string | null): void {
  csrfToken = value;
}

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set('Accept', 'application/json');
  if (options.body) headers.set('Content-Type', 'application/json');
  if (csrfToken && !['GET', 'HEAD', 'OPTIONS'].includes(options.method ?? 'GET')) {
    headers.set('X-CSRF-Token', csrfToken);
  }
  let response: Response;
  try {
    response = await fetch(`/api/v1${path}`, { ...options, headers, credentials: 'include' });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new Error('Không kết nối được máy chủ. Hãy kiểm tra API rồi thử lại.', { cause: error });
  }
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as {
      detail?: string;
      message?: string;
    } | null;
    throw new Error(
      payload?.detail ?? payload?.message ?? `Yêu cầu thất bại (${response.status}).`,
    );
  }
  return (response.status === 204 ? undefined : response.json()) as Promise<T>;
}

export async function establishSession(
  path: '/auth/login' | '/auth/register',
  body: unknown,
): Promise<AuthResponse> {
  const result = await apiRequest<AuthResponse>(path, {
    method: 'POST',
    body: JSON.stringify(body),
  });
  setCsrfToken(result.csrfToken);
  return result;
}

export async function restoreSession(): Promise<UserProfile> {
  const result = await apiRequest<{ csrfToken: string }>('/auth/csrf');
  setCsrfToken(result.csrfToken);
  return apiRequest<UserProfile>('/users/me');
}
