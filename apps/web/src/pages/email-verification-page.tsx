import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest, setCurrentUser } from '../api/auth-api';
import type { UserProfile } from '../api/auth-api';

export function EmailVerificationPage() {
  const started = useRef(false);
  const token = new URLSearchParams(location.search).get('token');
  const [state, setState] = useState<'loading' | 'success' | 'error'>(token ? 'loading' : 'error');
  const [message, setMessage] = useState(
    token ? 'Đang xác minh email…' : 'Liên kết xác minh không hợp lệ.',
  );

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (!token) return;
    history.replaceState(null, '', '/verify-email');
    void apiRequest('/auth/email/verify', {
      method: 'POST',
      body: JSON.stringify({ token }),
    })
      .then(async () => {
        setState('success');
        setMessage('Email đã được xác minh.');
        try {
          setCurrentUser(await apiRequest<UserProfile>('/users/me'));
        } catch {
          // Email links can be opened outside the authenticated browser session.
        }
      })
      .catch((reason: unknown) => {
        setState('error');
        setMessage(reason instanceof Error ? reason.message : 'Không xác minh được email.');
      });
  }, [token]);

  return (
    <section className="mx-auto max-w-xl rounded-3xl bg-white p-8 text-center shadow-xl">
      <p className="text-sm font-bold text-violet-700">FANVERSE · EMAIL</p>
      <h1 className="mt-3 text-2xl font-black">Xác minh email</h1>
      <p
        role={state === 'error' ? 'alert' : 'status'}
        className={`mt-5 rounded-xl p-4 text-sm ${state === 'success' ? 'bg-emerald-50 text-emerald-800' : state === 'error' ? 'bg-rose-50 text-rose-800' : 'bg-violet-50 text-violet-800'}`}
      >
        {message}
      </p>
      <Link to="/account/email" className="mt-6 inline-block font-bold text-violet-700 underline">
        Quay lại cài đặt email
      </Link>
    </section>
  );
}
