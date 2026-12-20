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

export type AuthNoticeReason =
  'remote-logout' | 'session-expired' | 'unauthenticated' | 'revoke-unconfirmed';
export interface AuthNotice {
  id: string;
  reason: AuthNoticeReason;
}

export class AuthStateError extends Error {
  constructor(readonly kind: 'expired' | 'blocked' | 'stale') {
    super(
      kind === 'expired'
        ? 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.'
        : kind === 'blocked'
          ? 'Bạn chưa đăng nhập. Vui lòng đăng nhập để tiếp tục.'
          : 'Yêu cầu từ phiên đăng nhập cũ đã được bỏ qua.',
    );
    this.name = 'AuthStateError';
  }
}

export class ApiRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'ApiRequestError';
  }
}

type SessionEndReason = 'logout' | 'expired';
interface SessionEndMessage {
  channel: 'fanverse-auth';
  type: 'session-ended';
  reason: SessionEndReason;
  eventId: string;
  senderId: string;
}

const SIGNED_OUT_STORAGE_KEY = 'fanverse.auth.signed-out';
const CHANNEL_NAME = 'fanverse-auth';
const PUBLIC_401_PATHS = [
  '/auth/login',
  '/auth/register',
  '/auth/password/forgot',
  '/auth/password/reset',
  '/auth/email/verify',
  '/auth/email/verification/resend',
];
const PRIVATE_PATHS = ['/auth/csrf', '/auth/logout', '/users/me'];

let csrfToken: string | null = null;
let currentUser: UserProfile | null = null;
let authGeneration = 0;
let authRevision = 0;
let authBlocked = readSignedOutTombstone();
let restorePromise: Promise<UserProfile> | null = null;
const tabId = createEventId();
const authListeners = new Set<(user: UserProfile | null) => void>();
const noticeListeners = new Set<(notice: AuthNotice | null) => void>();
const seenEventIds = new Set<string>();
let activeNotice: AuthNotice | null = null;

export function setCsrfToken(value: string | null): void {
  csrfToken = value;
}

export function getCsrfToken(): string | null {
  return csrfToken;
}

export function setCurrentUser(user: UserProfile | null): void {
  if (user === null) {
    if (currentUser !== null || csrfToken !== null) authGeneration += 1;
    csrfToken = null;
  } else if (currentUser?.id !== user.id) {
    authGeneration += 1;
  }
  currentUser = user;
  authRevision += 1;
  notifyAuthListeners();
}

export function getCurrentUser(): UserProfile | null {
  return currentUser;
}

export function getAuthRevision(): number {
  return authRevision;
}

export function getAuthGeneration(): number {
  return authGeneration;
}

export function isAuthBlocked(): boolean {
  return authBlocked;
}

export function subscribeToAuth(listener: (user: UserProfile | null) => void): () => void {
  authListeners.add(listener);
  return () => authListeners.delete(listener);
}

export function subscribeToAuthNotice(listener: (notice: AuthNotice | null) => void): () => void {
  noticeListeners.add(listener);
  if (activeNotice) listener(activeNotice);
  return () => noticeListeners.delete(listener);
}

export function showAuthNotice(reason: AuthNoticeReason): void {
  if (activeNotice) return;
  notifyNotice({ id: createEventId(), reason });
}

export function dismissAuthNotice(id: string): void {
  if (activeNotice?.id !== id) return;
  activeNotice = null;
  for (const listener of noticeListeners) listener(null);
}

export function isAuthStateError(error: unknown): error is AuthStateError {
  return error instanceof AuthStateError;
}

export function startAuthSync(): () => void {
  if (typeof window === 'undefined') return () => undefined;
  const onMessage = (event: MessageEvent<unknown>) => receiveSessionEnd(event.data);
  let channel: BroadcastChannel | null = null;
  if (typeof BroadcastChannel !== 'undefined') {
    try {
      channel = new BroadcastChannel(CHANNEL_NAME);
      channel.addEventListener('message', onMessage);
    } catch {
      channel = null;
    }
  }
  const onStorage = (event: StorageEvent) => {
    if (event.key !== SIGNED_OUT_STORAGE_KEY || !event.newValue) return;
    try {
      receiveSessionEnd(JSON.parse(event.newValue) as unknown);
    } catch {
      // Ignore malformed cross-tab messages.
    }
  };
  window.addEventListener('storage', onStorage);
  return () => {
    channel?.removeEventListener('message', onMessage);
    channel?.close();
    window.removeEventListener('storage', onStorage);
  };
}

export function clearAuthState(options: {
  reason: SessionEndReason;
  blockUntilLogin: boolean;
  broadcast: boolean;
  notice?: AuthNoticeReason;
}): void {
  const eventId = createEventId();
  csrfToken = null;
  currentUser = null;
  authBlocked = options.blockUntilLogin;
  authGeneration += 1;
  authRevision += 1;
  restorePromise = null;
  clearActiveNotice();
  if (options.blockUntilLogin)
    writeSignedOutTombstone({
      channel: CHANNEL_NAME,
      type: 'session-ended',
      reason: options.reason,
      eventId,
      senderId: tabId,
    });
  else removeSignedOutTombstone();
  notifyAuthListeners();
  if (options.broadcast) broadcastSessionEnd(options.reason, eventId);
  if (options.notice) notifyNotice({ id: eventId, reason: options.notice });
}

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method ?? 'GET').toUpperCase();
  if (authBlocked && requiresSession(path)) {
    throw new AuthStateError('blocked');
  }
  const requestGeneration = authGeneration;
  const authenticatedAtStart = currentUser !== null || csrfToken !== null;
  const headers = new Headers(options.headers);
  headers.set('Accept', 'application/json');
  if (options.body) headers.set('Content-Type', 'application/json');
  if (csrfToken && !['GET', 'HEAD', 'OPTIONS'].includes(method)) {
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
    if (response.status === 401 && authenticatedAtStart && !isPublic401Path(path)) {
      if (requestGeneration !== authGeneration) throw new AuthStateError('stale');
      clearAuthState({
        reason: 'expired',
        blockUntilLogin: true,
        broadcast: true,
        notice: 'session-expired',
      });
      throw new AuthStateError('expired');
    }
    throw new ApiRequestError(
      payload?.detail ?? payload?.message ?? `Yêu cầu thất bại (${response.status}).`,
      response.status,
    );
  }
  if (authenticatedAtStart && requestGeneration !== authGeneration) {
    throw new AuthStateError('stale');
  }
  return (response.status === 204 ? undefined : response.json()) as Promise<T>;
}

export async function establishSession(path: '/auth/login', body: unknown): Promise<AuthResponse> {
  const result = await apiRequest<AuthResponse>(path, {
    method: 'POST',
    body: JSON.stringify(body),
  });
  authGeneration += 1;
  authBlocked = false;
  removeSignedOutTombstone();
  csrfToken = result.csrfToken;
  currentUser = result.user;
  authRevision += 1;
  restorePromise = null;
  clearActiveNotice();
  notifyAuthListeners();
  return result;
}

export async function restoreSession(): Promise<UserProfile> {
  if (authBlocked) throw new Error('Authentication was cleared in this browser.');
  if (currentUser) return currentUser;
  if (restorePromise) return restorePromise;
  const generationAtStart = authGeneration;
  const promise = (async () => {
    const result = await apiRequest<{ csrfToken: string }>('/auth/csrf');
    if (authGeneration !== generationAtStart || authBlocked) {
      throw new Error('Session restoration was superseded.');
    }
    setCsrfToken(result.csrfToken);
    const user = await apiRequest<UserProfile>('/users/me');
    if (authGeneration !== generationAtStart || authBlocked) {
      throw new Error('Session restoration was superseded.');
    }
    authGeneration += 1;
    currentUser = user;
    authRevision += 1;
    notifyAuthListeners();
    return user;
  })();
  restorePromise = promise;
  try {
    return await promise;
  } finally {
    if (restorePromise === promise) restorePromise = null;
  }
}

function requiresSession(path: string): boolean {
  return PRIVATE_PATHS.some(
    (privatePath) => path === privatePath || path.startsWith(`${privatePath}/`),
  );
}

function isPublic401Path(path: string): boolean {
  return PUBLIC_401_PATHS.some(
    (publicPath) => path === publicPath || path.startsWith(`${publicPath}/`),
  );
}

function broadcastSessionEnd(reason: SessionEndReason, eventId = createEventId()): void {
  const message: SessionEndMessage = {
    channel: CHANNEL_NAME,
    type: 'session-ended',
    reason,
    eventId,
    senderId: tabId,
  };
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel(CHANNEL_NAME);
      channel.postMessage(message);
      channel.close();
    }
  } catch {
    // Storage event below is the fallback when BroadcastChannel is unavailable.
  }
  writeSignedOutTombstone(message);
}

function receiveSessionEnd(value: unknown): void {
  if (!isSessionEndMessage(value) || value.senderId === tabId || seenEventIds.has(value.eventId))
    return;
  seenEventIds.add(value.eventId);
  if (seenEventIds.size > 100) seenEventIds.delete(seenEventIds.values().next().value!);
  csrfToken = null;
  currentUser = null;
  authBlocked = true;
  authGeneration += 1;
  authRevision += 1;
  restorePromise = null;
  writeSignedOutTombstone(value);
  notifyAuthListeners();
  notifyNotice({
    id: value.eventId,
    reason: value.reason === 'logout' ? 'remote-logout' : 'session-expired',
  });
}

function isSessionEndMessage(value: unknown): value is SessionEndMessage {
  if (typeof value !== 'object' || value === null) return false;
  const message = value as Partial<SessionEndMessage>;
  return (
    message.channel === CHANNEL_NAME &&
    message.type === 'session-ended' &&
    (message.reason === 'logout' || message.reason === 'expired') &&
    typeof message.eventId === 'string' &&
    typeof message.senderId === 'string'
  );
}

function writeSignedOutTombstone(message: SessionEndMessage): void {
  try {
    window.localStorage.setItem(SIGNED_OUT_STORAGE_KEY, JSON.stringify(message));
  } catch {
    // BroadcastChannel remains the primary path if storage is unavailable.
  }
}

function removeSignedOutTombstone(): void {
  try {
    window.localStorage.removeItem(SIGNED_OUT_STORAGE_KEY);
  } catch {
    // The in-memory auth state remains authoritative for this tab.
  }
}

function readSignedOutTombstone(): boolean {
  try {
    return (
      typeof window !== 'undefined' && window.localStorage.getItem(SIGNED_OUT_STORAGE_KEY) !== null
    );
  } catch {
    return false;
  }
}

function notifyAuthListeners(): void {
  for (const listener of authListeners) listener(currentUser);
}

function notifyNotice(notice: AuthNotice): void {
  activeNotice = notice;
  for (const listener of noticeListeners) listener(notice);
}

function clearActiveNotice(): void {
  if (!activeNotice) return;
  activeNotice = null;
  for (const listener of noticeListeners) listener(null);
}

function createEventId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
