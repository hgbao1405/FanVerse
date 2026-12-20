import { useEffect, useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faEnvelope, faRightFromBracket, faUser } from '@fortawesome/free-solid-svg-icons';
import { Link, Outlet, useNavigate } from 'react-router-dom';
import {
  apiRequest,
  clearAuthState,
  dismissAuthNotice,
  getCsrfToken,
  getAuthGeneration,
  getAuthRevision,
  getCurrentUser,
  isAuthBlocked,
  restoreSession,
  showAuthNotice,
  startAuthSync,
  setCurrentUser,
  subscribeToAuth,
  subscribeToAuthNotice,
} from '../api/auth-api';
import type { AuthNotice, UserProfile } from '../api/auth-api';

export function RootLayout() {
  const navigate = useNavigate();
  const [user, setUser] = useState<UserProfile | null>(getCurrentUser());
  const [menuOpen, setMenuOpen] = useState(false);
  const [authNotice, setAuthNotice] = useState<AuthNotice | null>(null);

  useEffect(() => {
    const unsubscribe = subscribeToAuth((profile) => {
      setUser(profile);
      if (!profile) setMenuOpen(false);
    });
    const unsubscribeNotices = subscribeToAuthNotice(setAuthNotice);
    const stopAuthSync = startAuthSync();
    const revision = getAuthRevision();
    void restoreSession().catch(() => {
      if (getAuthRevision() === revision) setCurrentUser(null);
    });

    let lastFocusCheck = 0;
    let checkingSession = false;
    const revalidateWhenActive = () => {
      if (
        document.visibilityState === 'hidden' ||
        !getCurrentUser() ||
        isAuthBlocked() ||
        checkingSession ||
        Date.now() - lastFocusCheck < 2000
      ) {
        return;
      }
      checkingSession = true;
      lastFocusCheck = Date.now();
      const generation = getAuthGeneration();
      void apiRequest<UserProfile>('/users/me')
        .then((profile) => {
          if (getAuthGeneration() === generation && !isAuthBlocked()) setCurrentUser(profile);
        })
        .catch(() => undefined)
        .finally(() => {
          checkingSession = false;
        });
    };
    window.addEventListener('focus', revalidateWhenActive);
    document.addEventListener('visibilitychange', revalidateWhenActive);
    return () => {
      unsubscribe();
      unsubscribeNotices();
      stopAuthSync();
      window.removeEventListener('focus', revalidateWhenActive);
      document.removeEventListener('visibilitychange', revalidateWhenActive);
    };
  }, []);

  function logout() {
    const csrfToken = getCsrfToken();
    setMenuOpen(false);
    clearAuthState({ reason: 'logout', blockUntilLogin: true, broadcast: true });
    navigate('/account', { replace: true });
    void (async () => {
      try {
        let requestCsrf = csrfToken;
        if (!requestCsrf) {
          const csrfResponse = await fetch('/api/v1/auth/csrf', {
            headers: { Accept: 'application/json' },
            credentials: 'include',
          });
          if (!csrfResponse.ok) throw new Error('Could not issue the logout CSRF token.');
          const result = (await csrfResponse.json()) as { csrfToken: string };
          requestCsrf = result.csrfToken;
        }
        const response = await fetch('/api/v1/auth/logout', {
          method: 'POST',
          headers: { Accept: 'application/json', 'X-CSRF-Token': requestCsrf },
          credentials: 'include',
        });
        if (!response.ok) throw new Error('Session revocation was not accepted.');
      } catch {
        showAuthNotice('revoke-unconfirmed');
      }
    })();
  }

  return (
    <div className="min-h-screen bg-[#f7f5ff] text-[#211c36]">
      <header className="border-b border-violet-100 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link className="text-xl font-black tracking-tight text-violet-700" to="/">
            FanVerse
          </Link>
          {user ? (
            <div className="relative">
              <button
                aria-label="Mở menu tài khoản"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((open) => !open)}
                className="flex size-11 items-center justify-center rounded-full bg-violet-700 text-lg font-black text-white ring-2 ring-violet-100"
              >
                {user.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt=""
                    className="size-full rounded-full object-cover"
                  />
                ) : (
                  user.displayName.trim().slice(0, 1).toLocaleUpperCase('vi') || 'F'
                )}
              </button>
              {menuOpen && (
                <div className="absolute right-0 z-20 mt-3 w-56 rounded-2xl border border-violet-100 bg-white p-2 shadow-xl">
                  <p className="truncate px-3 py-2 text-sm font-bold">{user.displayName}</p>
                  <Link
                    className="block rounded-lg px-3 py-2 text-sm hover:bg-violet-50"
                    to="/account"
                    onClick={() => setMenuOpen(false)}
                  >
                    <FontAwesomeIcon icon={faUser} aria-hidden="true" className="mr-2" />
                    Hồ sơ
                  </Link>
                  <Link
                    className="block rounded-lg px-3 py-2 text-sm hover:bg-violet-50"
                    to="/account/email"
                    onClick={() => setMenuOpen(false)}
                  >
                    <FontAwesomeIcon icon={faEnvelope} aria-hidden="true" className="mr-2" />
                    Quản lý email
                  </Link>
                  <button
                    className="w-full rounded-lg px-3 py-2 text-left text-sm font-semibold text-rose-700 hover:bg-rose-50"
                    onClick={logout}
                  >
                    <FontAwesomeIcon
                      icon={faRightFromBracket}
                      aria-hidden="true"
                      className="mr-2"
                    />
                    Đăng xuất
                  </button>
                </div>
              )}
            </div>
          ) : (
            <Link
              className="rounded-full bg-violet-700 px-4 py-2 text-sm font-bold text-white"
              to="/account"
            >
              <FontAwesomeIcon icon={faRightFromBracket} aria-hidden="true" className="mr-2" />
              Đăng nhập
            </Link>
          )}
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-12">
        <Outlet />
      </main>
      <footer className="mx-auto max-w-6xl px-6 pb-8 text-sm text-slate-500">
        Cộng đồng fan · FanVerse
      </footer>
      {authNotice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
          <section
            aria-labelledby="auth-notice-title"
            aria-modal="true"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
            role="alertdialog"
          >
            <h2 id="auth-notice-title" className="text-xl font-black">
              {authNoticeTitle(authNotice.reason)}
            </h2>
            <p className="mt-3 text-sm leading-6 text-slate-700">
              {authNoticeMessage(authNotice.reason)}
            </p>
            <div className="mt-6 flex flex-wrap justify-end gap-3">
              <button
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold"
                onClick={() => dismissAuthNotice(authNotice.id)}
                type="button"
              >
                Xác nhận
              </button>
              <Link
                className="rounded-lg bg-violet-700 px-4 py-2 text-sm font-bold text-white"
                onClick={() => dismissAuthNotice(authNotice.id)}
                to="/account"
              >
                Đăng nhập
              </Link>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

function authNoticeTitle(reason: AuthNotice['reason']): string {
  return reason === 'revoke-unconfirmed' ? 'Chưa xác nhận thu hồi phiên' : 'Cần đăng nhập';
}

function authNoticeMessage(reason: AuthNotice['reason']): string {
  switch (reason) {
    case 'remote-logout':
      return 'Tài khoản của bạn đã đăng xuất khỏi máy.';
    case 'session-expired':
      return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
    case 'unauthenticated':
      return 'Bạn chưa đăng nhập. Vui lòng đăng nhập để tiếp tục.';
    case 'revoke-unconfirmed':
      return 'Đã đăng xuất trên tab này nhưng máy chủ chưa xác nhận thu hồi phiên. Các tab FanVerse vẫn bị khóa cho đến lần đăng nhập mới.';
  }
}
