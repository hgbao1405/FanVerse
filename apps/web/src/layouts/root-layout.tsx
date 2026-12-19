import { useEffect, useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faEnvelope, faRightFromBracket, faUser } from '@fortawesome/free-solid-svg-icons';
import { Link, Outlet, useNavigate } from 'react-router-dom';
import {
  apiRequest,
  getAuthRevision,
  getCsrfToken,
  getCurrentUser,
  setCsrfToken,
  setCurrentUser,
  subscribeToAuth,
} from '../api/auth-api';
import type { UserProfile } from '../api/auth-api';

export function RootLayout() {
  const navigate = useNavigate();
  const [user, setUser] = useState<UserProfile | null>(getCurrentUser());
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuError, setMenuError] = useState('');

  useEffect(() => {
    const unsubscribe = subscribeToAuth(setUser);
    const revision = getAuthRevision();
    void apiRequest<{ csrfToken: string }>('/auth/csrf')
      .then(async ({ csrfToken }) => {
        if (getAuthRevision() !== revision) return;
        setCsrfToken(csrfToken);
        const profile = await apiRequest<UserProfile>('/users/me');
        if (getAuthRevision() === revision) setCurrentUser(profile);
      })
      .catch(() => {
        if (getAuthRevision() === revision) setCurrentUser(null);
      });
    return unsubscribe;
  }, []);

  function logout() {
    const csrfToken = getCsrfToken();
    setMenuError('');
    setCsrfToken(null);
    setCurrentUser(null);
    setMenuOpen(false);
    navigate('/account', { replace: true });
    if (csrfToken) {
      void fetch('/api/v1/auth/logout', {
        method: 'POST',
        headers: { Accept: 'application/json', 'X-CSRF-Token': csrfToken },
        credentials: 'include',
      }).catch(() => undefined);
    }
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
                    onClick={() => void logout()}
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
      {menuError && (
        <p role="alert" className="mx-auto mt-3 max-w-6xl px-6 text-sm text-rose-700">
          {menuError}
        </p>
      )}
      <main className="mx-auto max-w-6xl px-6 py-12">
        <Outlet />
      </main>
      <footer className="mx-auto max-w-6xl px-6 pb-8 text-sm text-slate-500">
        Cộng đồng fan · FanVerse
      </footer>
    </div>
  );
}
