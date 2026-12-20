import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { setCurrentUser } from '../api/auth-api';
import { AuthPage } from './auth-page';

afterEach(() => {
  cleanup();
  setCurrentUser(null);
  vi.restoreAllMocks();
});

const signedInUser = {
  id: 'user-1',
  displayName: 'Gia Bảo',
  email: 'gia@example.test',
  emailVerifiedAt: '2026-12-15T00:00:00.000Z',
  pendingEmail: null,
  username: 'gia_user',
  avatarUrl: null,
  bio: null,
  globalRole: 'FAN' as const,
  status: 'ACTIVE' as const,
};

describe('AuthPage password visibility', () => {
  it('shows and hides the password without submitting the form', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ detail: 'Sign in required.' }), { status: 401 }),
    );
    render(
      <MemoryRouter>
        <AuthPage />
      </MemoryRouter>,
    );

    const password = screen.getByLabelText('Mật khẩu');
    expect(password).toHaveAttribute('type', 'password');

    fireEvent.click(screen.getByRole('button', { name: 'Hiện mật khẩu: Mật khẩu' }));
    expect(password).toHaveAttribute('type', 'text');
    expect(screen.getByRole('button', { name: 'Ẩn mật khẩu: Mật khẩu' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Ẩn mật khẩu: Mật khẩu' }));
    expect(password).toHaveAttribute('type', 'password');
  });

  it('labels login as email or username and submits the generic identifier', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      if (String(input).endsWith('/auth/login')) {
        return new Response(JSON.stringify({ detail: 'Unauthorized.' }), { status: 401 });
      }
      return new Response(JSON.stringify({ detail: 'Sign in required.' }), { status: 401 });
    });
    render(
      <MemoryRouter>
        <AuthPage />
      </MemoryRouter>,
    );

    fireEvent.change(await screen.findByLabelText('Email hoặc username'), {
      target: { value: 'fan@example.test' },
    });
    fireEvent.change(screen.getByLabelText('Mật khẩu'), { target: { value: 'Password8' } });
    fireEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }));

    await waitFor(() => {
      const loginCall = fetchMock.mock.calls.find(([url]) => String(url).endsWith('/auth/login'));
      expect(JSON.parse(String(loginCall?.[1]?.body))).toEqual({
        identifier: 'fan@example.test',
        password: 'Password8',
      });
    });
  });

  it('requires an email and registers without creating a login session', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
      return new Response(
        JSON.stringify({ delivery: 'smtp', message: 'Verify your email.', user: {} }),
        { status: 202, headers: { 'Content-Type': 'application/json' } },
      );
    });
    render(
      <MemoryRouter>
        <AuthPage />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Tạo tài khoản' }));
    fireEvent.change(screen.getByLabelText('Username'), {
      target: { value: 'gia_user' },
    });
    fireEvent.change(screen.getByLabelText('Tên hiển thị'), { target: { value: 'Gia Bảo' } });
    const email = screen.getByLabelText('Email · bắt buộc xác minh để đăng nhập');
    expect(email).toBeRequired();
    fireEvent.change(email, { target: { value: 'gia@example.test' } });
    fireEvent.change(screen.getByLabelText('Mật khẩu'), { target: { value: 'baovc1405' } });
    fireEvent.click(screen.getByRole('button', { name: 'Tạo tài khoản' }));

    await waitFor(() => {
      const registrationCall = fetchMock.mock.calls.find(([url]) =>
        String(url).endsWith('/auth/register'),
      );
      expect(registrationCall).toBeDefined();
      expect(JSON.parse(String(registrationCall?.[1]?.body))).toMatchObject({
        username: 'gia_user',
        email: 'gia@example.test',
        password: 'baovc1405',
      });
      expect(fetchMock.mock.calls.some(([url]) => String(url).endsWith('/auth/login'))).toBe(false);
    });
  });

  it('renders the profile from the authenticated in-memory user', async () => {
    setCurrentUser(signedInUser);

    render(
      <MemoryRouter>
        <AuthPage />
      </MemoryRouter>,
    );

    expect(await screen.findByRole('heading', { name: 'Hồ sơ của bạn' })).toBeInTheDocument();
  });

  it('clears the profile and returns to login when authentication is cleared', async () => {
    setCurrentUser(signedInUser);
    render(
      <MemoryRouter>
        <AuthPage />
      </MemoryRouter>,
    );
    expect(await screen.findByText('gia_user')).toBeInTheDocument();

    act(() => setCurrentUser(null));

    expect(await screen.findByRole('heading', { name: 'Chào mừng trở lại' })).toBeInTheDocument();
    expect(screen.queryByText('gia_user')).not.toBeInTheDocument();
  });

  it('replaces the previous account profile after signing in as a different user', async () => {
    setCurrentUser(signedInUser);
    render(
      <MemoryRouter>
        <AuthPage />
      </MemoryRouter>,
    );
    expect(await screen.findByText('gia_user')).toBeInTheDocument();

    act(() =>
      setCurrentUser({
        ...signedInUser,
        id: 'user-2',
        displayName: 'Second User',
        username: 'second_user',
        email: 'second@example.test',
      }),
    );

    expect(await screen.findByText('second_user')).toBeInTheDocument();
    expect(screen.getByText('Second User')).toBeInTheDocument();
    expect(screen.queryByText('gia_user')).not.toBeInTheDocument();
    expect(screen.queryByText('gia@example.test')).not.toBeInTheDocument();
  });

  it('requires matching new passwords before making the change-password request', async () => {
    setCurrentUser(signedInUser);
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      if (String(input).endsWith('/auth/csrf')) {
        return new Response(JSON.stringify({ csrfToken: 'csrf-token' }), { status: 200 });
      }
      if (String(input).endsWith('/users/me')) {
        return new Response(
          JSON.stringify({
            id: 'user-1',
            displayName: 'Gia Bảo',
            email: 'gia@example.test',
            emailVerifiedAt: '2026-12-15T00:00:00.000Z',
            pendingEmail: null,
            username: 'gia_user',
            avatarUrl: null,
            bio: null,
            globalRole: 'FAN',
            status: 'ACTIVE',
          }),
          { status: 200 },
        );
      }
      return new Response('{}', { status: 200 });
    });
    render(
      <MemoryRouter>
        <AuthPage />
      </MemoryRouter>,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Đổi mật khẩu' }));
    fireEvent.change(screen.getByLabelText('Mật khẩu hiện tại'), {
      target: { value: 'CurrentPassword1' },
    });
    fireEvent.change(screen.getByLabelText('Mật khẩu mới'), { target: { value: 'NewPassword1' } });
    fireEvent.change(screen.getByLabelText('Xác nhận mật khẩu mới'), {
      target: { value: 'DifferentPassword1' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Cập nhật mật khẩu' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Mật khẩu xác nhận không khớp.');
    expect(
      fetchMock.mock.calls.some(
        ([url, init]) => String(url).endsWith('/users/me/password') && init?.method === 'PUT',
      ),
    ).toBe(false);
  });

  it('edits and saves a profile field independently without sending email', async () => {
    setCurrentUser({ ...signedInUser, displayName: 'Old Name', username: 'oldname' });
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      if (String(input).endsWith('/auth/csrf')) {
        return new Response(JSON.stringify({ csrfToken: 'csrf-token' }), { status: 200 });
      }
      if (String(input).endsWith('/users/me') && !init?.method) {
        return new Response(
          JSON.stringify({
            id: 'user-1',
            displayName: 'Old Name',
            email: 'gia@example.test',
            emailVerifiedAt: '2026-12-15T00:00:00.000Z',
            pendingEmail: null,
            username: 'oldname',
            avatarUrl: null,
            bio: null,
            globalRole: 'FAN',
            status: 'ACTIVE',
          }),
          { status: 200 },
        );
      }
      return new Response(
        JSON.stringify({
          id: 'user-1',
          displayName: 'New Display Name',
          email: 'gia@example.test',
          emailVerifiedAt: '2026-12-15T00:00:00.000Z',
          pendingEmail: null,
          username: 'newname',
          avatarUrl: null,
          bio: 'Updated bio',
          globalRole: 'FAN',
          status: 'ACTIVE',
        }),
        { status: 200 },
      );
    });
    render(
      <MemoryRouter>
        <AuthPage />
      </MemoryRouter>,
    );

    fireEvent.click(await screen.findByRole('button', { name: 'Sửa Tên hiển thị' }));
    fireEvent.change(await screen.findByLabelText('Tên hiển thị'), {
      target: { value: 'New Display Name' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    await waitFor(() => {
      const patch = fetchMock.mock.calls.find(
        ([url, init]) => String(url).endsWith('/users/me') && init?.method === 'PATCH',
      );
      expect(patch).toBeDefined();
      expect(JSON.parse(String(patch?.[1]?.body))).toEqual({
        displayName: 'New Display Name',
      });
      expect(JSON.parse(String(patch?.[1]?.body))).not.toHaveProperty('email');
    });
  });
});
