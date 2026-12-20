import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowLeft, faEnvelope } from '@fortawesome/free-solid-svg-icons';
import { Link } from 'react-router-dom';
import {
  apiRequest,
  isAuthStateError,
  getCurrentUser,
  setCurrentUser,
  subscribeToAuth,
} from '../api/auth-api';
import type { UserProfile } from '../api/auth-api';

export function EmailSettingsPage() {
  const initialUser = getCurrentUser();
  const previousUserId = useRef(initialUser?.id ?? null);
  const [user, setUser] = useState<UserProfile | null>(initialUser);
  const [email, setEmail] = useState(initialUser?.pendingEmail ?? initialUser?.email ?? '');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const unsubscribe = subscribeToAuth((profile) => {
      setUser(profile);
      if (profile && profile.id !== previousUserId.current) {
        previousUserId.current = profile.id;
        setEmail(profile.pendingEmail ?? profile.email ?? '');
        setMessage('');
        setError('');
      } else if (!profile) {
        previousUserId.current = null;
        setEmail('');
        setMessage('');
        setError('');
        setBusy(false);
      }
    });
    return unsubscribe;
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setMessage('');
    setBusy(true);
    try {
      const result = await apiRequest<{ delivery: 'smtp' | 'fake' }>('/users/me/email', {
        method: 'PUT',
        body: JSON.stringify({ email: email.trim() }),
      });
      const profile = await apiRequest<UserProfile>('/users/me');
      setUser(profile);
      setCurrentUser(profile);
      setEmail(profile.pendingEmail ?? profile.email ?? email.trim());
      setMessage(
        result.delivery === 'smtp'
          ? 'Đã gửi email xác minh. Hãy kiểm tra hộp thư đến và thư rác.'
          : 'Liên kết xác minh đã được ghi vào hộp thư giả của môi trường phát triển.',
      );
    } catch (reason) {
      if (isAuthStateError(reason)) return;
      setError(reason instanceof Error ? reason.message : 'Không gửi được email xác minh.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mx-auto max-w-2xl rounded-3xl bg-white p-7 shadow-xl md:p-9">
      <Link to="/account" className="text-sm font-semibold text-violet-700 underline">
        <FontAwesomeIcon icon={faArrowLeft} aria-hidden="true" className="mr-2" />
        Hồ sơ
      </Link>
      <p className="mt-6 text-sm font-bold text-violet-700">CÀI ĐẶT TÀI KHOẢN</p>
      <h1 className="mt-1 text-3xl font-black">Quản lý email</h1>
      <p className="mt-3 text-sm leading-6 text-slate-600">
        Email đã xác minh có thể dùng để đăng nhập và khôi phục tài khoản. Bạn cũng có thể đăng nhập
        bằng username.
      </p>
      {user && (
        <div className="mt-6 rounded-xl bg-slate-50 p-4 text-sm">
          <p>
            Email hiện tại: <strong>{user.email ?? 'Chưa có email đã xác minh'}</strong>
          </p>
          <p className="mt-1">
            Trạng thái: <strong>{user.emailVerifiedAt ? 'Đã xác minh' : 'Chưa xác minh'}</strong>
          </p>
          {user.pendingEmail && (
            <p className="mt-1">
              Đang chờ xác minh: <strong>{user.pendingEmail}</strong>
            </p>
          )}
          {!user.email && !user.pendingEmail && (
            <p role="alert" className="mt-3 rounded-lg bg-rose-50 p-3 text-rose-800">
              Tài khoản chưa có email. Hãy thêm email bên dưới rồi xác minh để khôi phục mật khẩu.
            </p>
          )}
          {!user.emailVerifiedAt && (user.pendingEmail || user.email) && (
            <p role="alert" className="mt-3 rounded-lg bg-rose-50 p-3 text-rose-800">
              Email chưa xác minh. Hãy xác minh để sử dụng email đăng nhập và khôi phục mật khẩu.
            </p>
          )}
        </div>
      )}
      {message && (
        <p role="status" className="mt-5 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-5 rounded-xl bg-rose-50 p-3 text-sm text-rose-800">
          {error}
        </p>
      )}
      {user && (
        <form onSubmit={submit} className="mt-6 space-y-4">
          <label className="block text-sm font-semibold" htmlFor="account-email">
            Email
          </label>
          <input
            id="account-email"
            type="email"
            autoComplete="email"
            required
            maxLength={254}
            value={email}
            onChange={(event) => setEmail(event.currentTarget.value)}
            className="w-full rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100"
          />
          <button
            type="submit"
            disabled={busy || !email.trim()}
            className="w-full rounded-xl bg-violet-700 px-4 py-3 font-bold text-white disabled:opacity-50"
          >
            <FontAwesomeIcon icon={faEnvelope} aria-hidden="true" className="mr-2" />
            {busy ? 'Đang gửi…' : 'Gửi liên kết xác minh'}
          </button>
        </form>
      )}
    </section>
  );
}
