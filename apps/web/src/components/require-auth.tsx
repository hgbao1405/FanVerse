import { useEffect, useRef, useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import {
  ApiRequestError,
  getCurrentUser,
  isAuthBlocked,
  restoreSession,
  showAuthNotice,
  subscribeToAuth,
  type UserProfile,
} from '../api/auth-api';

type AccessState = 'checking' | 'allowed' | 'denied' | 'failed';

export function RequireAuth() {
  const navigate = useNavigate();
  const initialUser = getCurrentUser();
  const [user, setUser] = useState<UserProfile | null>(initialUser);
  const hadAccess = useRef(Boolean(initialUser && !isAuthBlocked()));
  const [access, setAccess] = useState<AccessState>(
    initialUser && !isAuthBlocked() ? 'allowed' : 'checking',
  );

  useEffect(() => {
    const unsubscribe = subscribeToAuth((profile) => {
      setUser(profile);
      if (profile && !isAuthBlocked()) {
        hadAccess.current = true;
        setAccess('allowed');
      } else if (!profile && hadAccess.current) {
        hadAccess.current = false;
        setAccess('denied');
        if (!isAuthBlocked()) showAuthNotice('unauthenticated');
        navigate('/account', { replace: true });
      }
    });
    if (initialUser && !isAuthBlocked()) return unsubscribe;
    let active = true;
    void restoreSession()
      .then((profile) => {
        if (!active) return;
        hadAccess.current = true;
        setUser(profile);
        setAccess('allowed');
      })
      .catch((error: unknown) => {
        if (!active) return;
        if (isAuthBlocked()) {
          showAuthNotice('unauthenticated');
          setAccess('denied');
          navigate('/account', { replace: true });
        } else if (error instanceof ApiRequestError && error.status === 401) {
          showAuthNotice('unauthenticated');
          setAccess('denied');
          navigate('/account', { replace: true });
        } else {
          setAccess('failed');
        }
      });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [initialUser, navigate]);

  if (access === 'allowed' && user && !isAuthBlocked()) return <Outlet />;
  if (access === 'failed') {
    return (
      <section role="alert" className="mx-auto max-w-xl rounded-2xl bg-white p-6 shadow-lg">
        Không thể kiểm tra phiên đăng nhập. Hãy tải lại trang khi kết nối máy chủ ổn định.
      </section>
    );
  }
  return null;
}
