import { useEffect, useId, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faEye,
  faEyeSlash,
  faFloppyDisk,
  faPenToSquare,
  faRightToBracket,
  faPaperPlane,
  faUserPlus,
  faXmark,
} from '@fortawesome/free-solid-svg-icons';
import { Link } from 'react-router-dom';
import {
  apiRequest,
  establishSession,
  getCurrentUser,
  isAuthStateError,
  setCsrfToken,
  setCurrentUser,
  subscribeToAuth,
} from '../api/auth-api';
import type { UserProfile } from '../api/auth-api';

type Mode = 'login' | 'register' | 'forgot' | 'resend' | 'reset' | 'profile' | 'password';

export function AuthPage() {
  const initialUser = getCurrentUser();
  const [user, setUser] = useState<UserProfile | null>(initialUser);
  const [mode, setMode] = useState<Mode>(() =>
    initialUser ? 'profile' : location.pathname === '/reset-password' ? 'reset' : 'login',
  );
  const hadAuthenticatedUser = useRef(Boolean(initialUser));
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [resetToken, setResetToken] = useState(
    () => new URLSearchParams(location.search).get('token') ?? '',
  );

  useEffect(() => {
    return subscribeToAuth((profile) => {
      setUser(profile);
      if (profile) {
        hadAuthenticatedUser.current = true;
        setMode('profile');
      } else if (hadAuthenticatedUser.current) {
        hadAuthenticatedUser.current = false;
        setMode('login');
        setResetToken('');
        setBusy(false);
      }
      setMessage('');
      setError('');
    });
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
        if (mode === 'login') {
          const result = await establishSession('/auth/login', {
            identifier: value('identifier'),
            password: value('password'),
          });
          setUser(result.user);
          setMode('profile');
          setMessage('Bạn đã đăng nhập.');
        } else {
          const result = await apiRequest<{ delivery: 'smtp' | 'fake' }>('/auth/register', {
            method: 'POST',
            body: JSON.stringify({
              username: value('username'),
              displayName: value('displayName'),
              email: value('email'),
              password: value('password'),
            }),
          });
          setMode('login');
          setMessage(
            result.delivery === 'smtp'
              ? 'Tài khoản đã tạo. Hãy xác minh email trong hộp thư trước khi đăng nhập.'
              : 'Tài khoản đã tạo. Hãy mở liên kết xác minh trong hộp thư giả của môi trường phát triển.',
          );
        }
      } else if (mode === 'forgot') {
        const result = await apiRequest<{ delivery: 'smtp' | 'fake' }>('/auth/password/forgot', {
          method: 'POST',
          body: JSON.stringify({ identifier: value('identifier') }),
        });
        setMessage(
          result.delivery === 'smtp'
            ? 'Nếu tài khoản có thể khôi phục, hướng dẫn sẽ được gửi tới email đã xác minh.'
            : 'Nếu tài khoản có thể khôi phục, hướng dẫn sẽ được ghi vào hộp thư giả trong môi trường phát triển.',
        );
      } else if (mode === 'resend') {
        const result = await apiRequest<{ delivery: 'smtp' | 'fake' }>(
          '/auth/email/verification/resend',
          {
            method: 'POST',
            body: JSON.stringify({ username: value('username') }),
          },
        );
        setMessage(
          result.delivery === 'smtp'
            ? 'Nếu tài khoản đang chờ xác minh, email sẽ được gửi tới địa chỉ đã đăng ký.'
            : 'Nếu tài khoản đang chờ xác minh, liên kết sẽ được ghi vào hộp thư giả trong môi trường phát triển.',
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
        setCurrentUser(updated);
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
      if (isAuthStateError(reason)) return;
      setError(reason instanceof Error ? reason.message : 'Đã xảy ra lỗi.');
    } finally {
      setBusy(false);
    }
  }

  async function saveProfileField(field: 'displayName' | 'username' | 'bio', value: string) {
    const updated = await apiRequest<UserProfile>('/users/me', {
      method: 'PATCH',
      body: JSON.stringify({ [field]: value }),
    });
    setUser(updated);
    setCurrentUser(updated);
    setMessage('Đã lưu thay đổi.');
  }

  const title: Record<Mode, string> = {
    login: 'Chào mừng trở lại',
    register: 'Tạo tài khoản FanVerse',
    forgot: 'Khôi phục mật khẩu',
    resend: 'Gửi lại email xác minh',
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
          <div key={user.id} className="mt-6 space-y-5">
            <EditableProfileField
              label="Tên hiển thị"
              value={user.displayName}
              onSave={(value) => saveProfileField('displayName', value)}
              onError={(reason) => setError(reason)}
              maxLength={80}
            />
            <EditableProfileField
              label="Username · dùng để đăng nhập"
              value={user.username}
              onSave={(value) => saveProfileField('username', value)}
              onError={(reason) => setError(reason)}
              maxLength={30}
              minLength={3}
              username
            />
            <section className="rounded-xl border border-slate-200 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold">Email</h3>
                  <p className="mt-1 text-sm text-slate-600">
                    {user.email ?? user.pendingEmail ?? 'Chưa thêm email'}
                  </p>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-bold ${user.emailVerifiedAt ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}
                >
                  {user.emailVerifiedAt ? 'Đã xác minh' : 'Chưa xác minh'}
                </span>
              </div>
              <Link
                className="mt-3 inline-block text-sm font-bold text-violet-700 underline"
                to="/account/email"
              >
                Quản lý email
              </Link>
              {!user.email && !user.pendingEmail && (
                <p role="alert" className="mt-3 rounded-lg bg-rose-50 p-3 text-sm text-rose-800">
                  Tài khoản chưa có email. Hãy thêm email và xác minh để có thể khôi phục mật khẩu.
                </p>
              )}
              {!user.emailVerifiedAt && (user.pendingEmail || user.email) && (
                <p role="alert" className="mt-3 rounded-lg bg-rose-50 p-3 text-sm text-rose-800">
                  Email chưa được xác minh. Hãy xác minh để đăng nhập bằng email và nhận hướng dẫn
                  khôi phục mật khẩu.
                </p>
              )}
            </section>
            <EditableProfileField
              label="Giới thiệu"
              value={user.bio ?? ''}
              onSave={(value) => saveProfileField('bio', value)}
              onError={(reason) => setError(reason)}
              maxLength={500}
              multiline
            />
            <p className="text-xs text-slate-500">Vai trò: {user.globalRole}</p>
            <button
              className="text-sm font-bold text-violet-700 underline"
              onClick={() => setMode('password')}
            >
              Đổi mật khẩu
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-6 space-y-4">
            {(mode === 'login' || mode === 'register' || mode === 'forgot') && (
              <Field
                label={
                  mode === 'forgot'
                    ? 'Email hoặc username'
                    : mode === 'login'
                      ? 'Email hoặc username'
                      : 'Username'
                }
                name={mode === 'register' ? 'username' : 'identifier'}
                required
                autoComplete="username"
              />
            )}
            {mode === 'forgot' && (
              <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800">
                Chỉ tài khoản có email đã xác minh mới nhận được liên kết khôi phục. Nếu chưa xác
                minh, hãy dùng “Chưa nhận email xác minh?”.
              </p>
            )}
            {mode === 'resend' && (
              <Field label="Username" name="username" required autoComplete="username" />
            )}
            {mode === 'register' && (
              <>
                <Field label="Tên hiển thị" name="displayName" required />
                <Field
                  label="Email · bắt buộc xác minh để đăng nhập"
                  name="email"
                  type="email"
                  required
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
            <Submit
              busy={busy}
              icon={
                mode === 'login'
                  ? faRightToBracket
                  : mode === 'register'
                    ? faUserPlus
                    : faPaperPlane
              }
            >
              {mode === 'login'
                ? 'Đăng nhập'
                : mode === 'register'
                  ? 'Tạo tài khoản'
                  : mode === 'forgot'
                    ? 'Gửi hướng dẫn'
                    : mode === 'resend'
                      ? 'Gửi lại email xác minh'
                      : mode === 'reset'
                        ? 'Đặt lại mật khẩu'
                        : 'Cập nhật mật khẩu'}
            </Submit>
          </form>
        )}
        <div className="mt-6 flex flex-wrap gap-x-4 gap-y-2 text-sm font-semibold text-violet-700">
          {mode !== 'login' && !user && (
            <button onClick={() => setMode('login')}>
              <FontAwesomeIcon icon={faRightToBracket} aria-hidden="true" className="mr-2" />
              Đăng nhập
            </button>
          )}
          {mode !== 'register' && !user && (
            <button onClick={() => setMode('register')}>
              <FontAwesomeIcon icon={faUserPlus} aria-hidden="true" className="mr-2" />
              Tạo tài khoản
            </button>
          )}
          {mode !== 'forgot' && mode === 'login' && (
            <button onClick={() => setMode('forgot')}>Quên mật khẩu?</button>
          )}
          {mode === 'forgot' && (
            <>
              <button onClick={() => setMode('reset')}>Đã có mã khôi phục</button>
              <button onClick={() => setMode('resend')}>Chưa nhận email xác minh?</button>
            </>
          )}
          {mode === 'login' && (
            <button onClick={() => setMode('resend')}>Chưa nhận email xác minh?</button>
          )}
          {mode === 'resend' && <button onClick={() => setMode('forgot')}>Quên mật khẩu?</button>}
        </div>
      </div>
    </section>
  );
}

function EditableProfileField(props: {
  label: string;
  value: string;
  onSave: (value: string) => Promise<void>;
  onError: (message: string) => void;
  minLength?: number;
  maxLength: number;
  multiline?: boolean;
  username?: boolean;
}) {
  const id = useId();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(props.value);
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    props.onError('');
    try {
      await props.onSave(draft.trim());
      setEditing(false);
    } catch (reason) {
      if (isAuthStateError(reason)) return;
      props.onError(reason instanceof Error ? reason.message : 'Không lưu được thay đổi.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-xl border border-slate-200 p-4">
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={id} className="text-sm font-semibold">
          {props.label}
        </label>
        {!editing && (
          <button
            type="button"
            aria-label={`Sửa ${props.label}`}
            className="text-sm font-bold text-violet-700 underline"
            onClick={() => setEditing(true)}
          >
            <FontAwesomeIcon icon={faPenToSquare} aria-hidden="true" className="mr-2" />
            Sửa
          </button>
        )}
      </div>
      {editing ? (
        <div className="mt-2 space-y-3">
          {props.multiline ? (
            <textarea
              id={id}
              value={draft}
              maxLength={props.maxLength}
              onChange={(event) => setDraft(event.currentTarget.value)}
              className="min-h-24 w-full rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100"
            />
          ) : (
            <input
              id={id}
              value={draft}
              minLength={props.minLength}
              maxLength={props.maxLength}
              pattern={props.username ? '[A-Za-z0-9_]{3,30}' : undefined}
              onChange={(event) => setDraft(event.currentTarget.value)}
              className="w-full rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100"
            />
          )}
          <div className="flex justify-end gap-3">
            <button
              type="button"
              className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100"
              onClick={() => {
                setDraft(props.value);
                setEditing(false);
              }}
            >
              <FontAwesomeIcon icon={faXmark} aria-hidden="true" className="mr-1" />
              Hủy
            </button>
            {draft.trim() !== props.value && (
              <button
                type="button"
                disabled={
                  saving || (props.minLength !== undefined && draft.trim().length < props.minLength)
                }
                className="rounded-lg bg-violet-700 px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
                onClick={() => void save()}
              >
                <FontAwesomeIcon icon={faFloppyDisk} aria-hidden="true" className="mr-2" />
                {saving ? 'Đang lưu…' : 'Lưu'}
              </button>
            )}
          </div>
        </div>
      ) : (
        <p className="mt-2 min-h-6 break-words text-sm text-slate-700">
          {props.value || 'Chưa thêm'}
        </p>
      )}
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
            <FontAwesomeIcon
              icon={passwordVisible ? faEyeSlash : faEye}
              aria-hidden="true"
              className="mr-1"
            />
            {passwordVisible ? 'Ẩn' : 'Hiện'}
          </button>
        )}
      </div>
    </div>
  );
}

function Submit({
  children,
  busy,
  icon,
}: {
  children: string;
  busy: boolean;
  icon: import('@fortawesome/fontawesome-svg-core').IconDefinition;
}) {
  return (
    <button
      type="submit"
      disabled={busy}
      className="w-full rounded-xl bg-violet-700 px-4 py-3 font-bold text-white shadow-lg shadow-violet-200 transition hover:bg-violet-800 disabled:opacity-50"
    >
      <FontAwesomeIcon icon={icon} aria-hidden="true" className="mr-2" />
      {busy ? 'Đang xử lý…' : children}
    </button>
  );
}
