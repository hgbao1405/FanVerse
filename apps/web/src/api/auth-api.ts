export interface UserProfile {
  id: string;
  displayName: string;
  email: string | null;
  emailVerifiedAt: string | null;
  pendingEmail: string | null;
  username: string;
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
let currentUser: UserProfile | null = null;
let authRevision = 0;
const authListeners = new Set<(user: UserProfile | null) => void>();

export function setCsrfToken(value: string | null): void {
  csrfToken = value;
}

export function getCsrfToken(): string | null {
  return csrfToken;
}

export function setCurrentUser(user: UserProfile | null): void {
  currentUser = user;
  authRevision += 1;
  for (const listener of authListeners) listener(user);
}

export function getCurrentUser(): UserProfile | null {
  return currentUser;
}

export function getAuthRevision(): number {
  return authRevision;
}

export function subscribeToAuth(listener: (user: UserProfile | null) => void): () => void {
  authListeners.add(listener);
  return () => authListeners.delete(listener);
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

export async function establishSession(path: '/auth/login', body: unknown): Promise<AuthResponse> {
  const result = await apiRequest<AuthResponse>(path, {
    method: 'POST',
    body: JSON.stringify(body),
  });
  setCsrfToken(result.csrfToken);
  setCurrentUser(result.user);
  return result;
}

export async function restoreSession(): Promise<UserProfile> {
  const result = await apiRequest<{ csrfToken: string }>('/auth/csrf');
  setCsrfToken(result.csrfToken);
  const user = await apiRequest<UserProfile>('/users/me');
  setCurrentUser(user);
  return user;
}
