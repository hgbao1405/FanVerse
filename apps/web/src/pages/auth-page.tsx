import { useEffect, useId, useState } from 'react';
import type { FormEvent } from 'react';
import { apiRequest, establishSession, restoreSession, setCsrfToken } from '../api/auth-api';
import type { UserProfile } from '../api/auth-api';

type Mode = 'login' | 'register' | 'forgot' | 'reset' | 'profile' | 'password';

export function AuthPage() {
  const [mode, setMode] = useState<Mode>(
    location.pathname === '/reset-password' ? 'reset' : 'login',
  );
  const [user, setUser] = useState<UserProfile | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [resetToken, setResetToken] = useState(
    () => new URLSearchParams(location.search).get('token') ?? '',
  );

  useEffect(() => {
    void restoreSession()
      .then((profile) => {
        setUser(profile);
        setMode('profile');
        setError('');
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (resetToken && location.search.includes('token='))
      history.replaceState(null, '', '/reset-password');
  }, [resetToken]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setMessage('');
    setBusy(true);
    const form = new FormData(event.currentTarget);
    const value = (key: string) => String(form.get(key) ?? '');
    try {
      if (mode === 'login' || mode === 'register') {
        const body =
          mode === 'login'
            ? { loginIdentifier: value('loginIdentifier'), password: value('password') }
            : {
                loginIdentifier: value('loginIdentifier'),
                displayName: value('displayName'),
                email: value('email') || undefined,
                password: value('password'),
              };
        const result = await establishSession(`/auth/${mode}`, body);
        setUser(result.user);
        setMode('profile');
        setMessage(mode === 'register' ? 'Tài khoản đã được tạo.' : 'Bạn đã đăng nhập.');
      } else if (mode === 'forgot') {
        await apiRequest('/auth/password/forgot', {
          method: 'POST',
          body: JSON.stringify({ loginIdentifier: value('loginIdentifier') }),
        });
        setMessage(
          'Nếu tài khoản có thể khôi phục, hướng dẫn đã được ghi vào hộp thư giả trong môi trường phát triển.',
        );
      } else if (mode === 'reset') {
        if (value('newPassword') !== value('confirmNewPassword')) {
          throw new Error('Mật khẩu xác nhận không khớp.');
        }
        const token = resetToken || value('token');
        await apiRequest('/auth/password/reset', {
          method: 'POST',
          body: JSON.stringify({ token, newPassword: value('newPassword') }),
        });
        setMessage('Mật khẩu đã đổi. Tất cả phiên đăng nhập cũ đã bị thu hồi.');
        setResetToken('');
        setMode('login');
      } else if (mode === 'profile') {
        const updated = await apiRequest<UserProfile>('/users/me', {
          method: 'PATCH',
          body: JSON.stringify({
            displayName: value('displayName'),
            username: value('username') || null,
            bio: value('bio') || null,
          }),
        });
        setUser(updated);
        setMessage('Hồ sơ đã được cập nhật.');
      } else {
        if (value('newPassword') !== value('confirmNewPassword')) {
          throw new Error('Mật khẩu xác nhận không khớp.');
        }
        const result = await apiRequest<{ user: UserProfile; csrfToken: string }>(
          '/users/me/password',
          {
            method: 'PUT',
            body: JSON.stringify({
              currentPassword: value('currentPassword'),
              newPassword: value('newPassword'),
            }),
          },
        );
        setCsrfToken(result.csrfToken);
        setUser(result.user);
        setMessage('Mật khẩu đã đổi; phiên hiện tại được làm mới và các phiên khác đã bị thu hồi.');
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Đã xảy ra lỗi.');
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    setError('');
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
      setCsrfToken(null);
      setUser(null);
      setMode('login');
      setMessage('Bạn đã đăng xuất.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Đăng xuất thất bại.');
    }
  }

  const title: Record<Mode, string> = {
    login: 'Chào mừng trở lại',
    register: 'Tạo tài khoản FanVerse',
    forgot: 'Khôi phục mật khẩu',
    reset: 'Đặt mật khẩu mới',
    profile: 'Hồ sơ của bạn',
    password: 'Đổi mật khẩu',
  };
  return (
    <section className="mx-auto grid max-w-5xl gap-8 md:grid-cols-[0.9fr_1.1fr]">
      <div className="rounded-3xl bg-gradient-to-br from-violet-800 via-violet-700 to-fuchsia-600 p-8 text-white shadow-xl md:p-10">
        <p className="text-sm font-bold uppercase tracking-[0.2em] text-violet-200">
          FanVerse · cộng đồng người hâm mộ
        </p>
        <h1 className="mt-5 text-4xl font-black leading-tight">Gần hơn với nghệ sĩ bạn yêu mến.</h1>
        <p className="mt-4 max-w-md text-violet-100">
          Tạo hồ sơ cá nhân và chuẩn bị tham gia những hoạt động dành cho fan.
        </p>
        <div className="mt-10 rounded-2xl border border-white/20 bg-white/10 p-5 text-sm">
          <strong>Bảo mật tài khoản</strong>
          <p className="mt-2 text-violet-100">
            Phiên đăng nhập được quản lý bằng cookie bảo mật. Mật khẩu được băm trước khi lưu.
          </p>
        </div>
      </div>
      <div className="rounded-3xl bg-white p-7 shadow-xl md:p-9">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-violet-700">TÀI KHOẢN</p>
            <h2 className="mt-1 text-2xl font-black">{title[mode]}</h2>
          </div>
          {user && (
            <button
              className="text-sm font-semibold text-slate-500 underline"
              onClick={() => void logout()}
            >
              Đăng xuất
            </button>
          )}
        </div>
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
        {mode === 'profile' && user ? (
          <form onSubmit={submit} className="mt-6 space-y-4">
            <Field
              label="Tên hiển thị"
              name="displayName"
              required
              defaultValue={user.displayName}
            />
            <Field
              label="Tên người dùng"
              name="username"
              defaultValue={user.username ?? ''}
              placeholder="vd: minhfan"
            />
            <Field
              label="Email"
              name="email"
              type="email"
              defaultValue={user.email ?? ''}
              disabled
            />
            <label className="block text-sm font-semibold">
              Giới thiệu
              <textarea
                name="bio"
                maxLength={500}
                defaultValue={user.bio ?? ''}
                className="mt-1 min-h-24 w-full rounded-xl border border-slate-200 px-4 py-3 font-normal"
              />
            </label>
            <p className="text-xs text-slate-500">Vai trò: {user.globalRole}</p>
            <Submit busy={busy}>Lưu hồ sơ</Submit>
          </form>
        ) : (
          <form onSubmit={submit} className="mt-6 space-y-4">
            {(mode === 'login' || mode === 'register' || mode === 'forgot') && (
              <Field
                label="Tên đăng nhập hoặc email"
                name="loginIdentifier"
                required
                autoComplete="username"
              />
            )}
            {mode === 'register' && (
              <>
                <Field label="Tên hiển thị" name="displayName" required />
                <Field
                  label="Email (không bắt buộc)"
                  name="email"
                  type="email"
                  autoComplete="email"
                />
              </>
            )}
            {mode === 'login' && (
              <Field
                label="Mật khẩu"
                name="password"
                type="password"
                required
                autoComplete="current-password"
              />
            )}
            {(mode === 'register' || mode === 'reset' || mode === 'password') && (
              <Field
                label={mode === 'register' ? 'Mật khẩu' : 'Mật khẩu mới'}
                name={mode === 'register' ? 'password' : 'newPassword'}
                type="password"
                minLength={8}
                required
                autoComplete="new-password"
              />
            )}
            {(mode === 'reset' || mode === 'password') && (
              <Field
                label="Xác nhận mật khẩu mới"
                name="confirmNewPassword"
                type="password"
                minLength={8}
                required
                autoComplete="new-password"
              />
            )}
            {mode === 'password' && (
              <Field
                label="Mật khẩu hiện tại"
                name="currentPassword"
                type="password"
                required
                autoComplete="current-password"
              />
            )}
            {mode === 'reset' && !resetToken && (
              <Field label="Mã khôi phục" name="token" required />
            )}
            <Submit busy={busy}>
              {mode === 'login'
                ? 'Đăng nhập'
                : mode === 'register'
                  ? 'Tạo tài khoản'
                  : mode === 'forgot'
                    ? 'Gửi hướng dẫn'
                    : mode === 'reset'
                      ? 'Đặt lại mật khẩu'
                      : 'Cập nhật mật khẩu'}
            </Submit>
          </form>
        )}
        <div className="mt-6 flex flex-wrap gap-x-4 gap-y-2 text-sm font-semibold text-violet-700">
          {user && mode === 'profile' ? (
            <button onClick={() => setMode('password')}>Đổi mật khẩu</button>
          ) : null}
          {mode !== 'login' && !user && <button onClick={() => setMode('login')}>Đăng nhập</button>}
          {mode !== 'register' && !user && (
            <button onClick={() => setMode('register')}>Tạo tài khoản</button>
          )}
          {mode !== 'forgot' && mode === 'login' && (
            <button onClick={() => setMode('forgot')}>Quên mật khẩu?</button>
          )}
          {mode === 'forgot' && (
            <button onClick={() => setMode('reset')}>Đã có mã khôi phục</button>
          )}
        </div>
      </div>
    </section>
  );
}

function Field(props: {
  label: string;
  name: string;
  type?: string;
  required?: boolean;
  minLength?: number;
  maxLength?: number;
  autoComplete?: string;
  defaultValue?: string;
  placeholder?: string;
  disabled?: boolean;
}) {
  const id = useId();
  const [passwordVisible, setPasswordVisible] = useState(false);
  const isPassword = props.type === 'password';
  const { label, ...inputProps } = props;
  return (
    <div className="block text-sm font-semibold">
      <label htmlFor={id}>{label}</label>
      <div className="relative mt-1">
        <input
          {...inputProps}
          id={id}
          type={isPassword && passwordVisible ? 'text' : props.type}
          className={`w-full rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100 disabled:bg-slate-50 ${isPassword ? 'pr-20' : ''}`}
        />
        {isPassword && (
          <button
            type="button"
            aria-label={`${passwordVisible ? 'Ẩn' : 'Hiện'} mật khẩu: ${label}`}
            aria-pressed={passwordVisible}
            onClick={() => setPasswordVisible((visible) => !visible)}
            className="absolute inset-y-0 right-3 my-auto h-fit rounded px-2 py-1 text-xs font-bold text-violet-700 hover:bg-violet-50 focus-visible:outline-2 focus-visible:outline-violet-700"
          >
            {passwordVisible ? 'Ẩn' : 'Hiện'}
          </button>
        )}
      </div>
    </div>
  );
}

function Submit({ children, busy }: { children: string; busy: boolean }) {
  return (
    <button
      type="submit"
      disabled={busy}
      className="w-full rounded-xl bg-violet-700 px-4 py-3 font-bold text-white shadow-lg shadow-violet-200 transition hover:bg-violet-800 disabled:opacity-50"
    >
      {busy ? 'Đang xử lý…' : children}
    </button>
  );
}
