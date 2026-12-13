import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthPage } from './auth-page';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('AuthPage password visibility', () => {
  it('shows and hides the password without submitting the form', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ detail: 'Sign in required.' }), { status: 401 }),
    );
    render(<AuthPage />);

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

  it('submits the registration password under the API password field', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      if (String(input).endsWith('/auth/csrf')) {
        return new Response(JSON.stringify({ detail: 'Sign in required.' }), { status: 401 });
      }
      return new Response(
        JSON.stringify({
          user: {
            id: 'user-1',
            displayName: 'Gia Bảo',
            email: 'gia@example.test',
            username: null,
            avatarUrl: null,
            bio: null,
            globalRole: 'FAN',
            status: 'ACTIVE',
          },
          csrfToken: 'csrf-token-value',
        }),
        { status: 201, headers: { 'Content-Type': 'application/json' } },
      );
    });
    render(<AuthPage />);

    fireEvent.click(screen.getByRole('button', { name: 'Tạo tài khoản' }));
    fireEvent.change(screen.getByLabelText('Tên đăng nhập hoặc email'), {
      target: { value: 'gia@example.test' },
    });
    fireEvent.change(screen.getByLabelText('Tên hiển thị'), { target: { value: 'Gia Bảo' } });
    fireEvent.change(screen.getByLabelText('Mật khẩu'), { target: { value: 'baovc1405' } });
    fireEvent.click(screen.getByRole('button', { name: 'Tạo tài khoản' }));

    await waitFor(() => {
      const registrationCall = fetchMock.mock.calls.find(([url]) =>
        String(url).endsWith('/auth/register'),
      );
      expect(registrationCall).toBeDefined();
      expect(JSON.parse(String(registrationCall?.[1]?.body))).toMatchObject({
        loginIdentifier: 'gia@example.test',
        password: 'baovc1405',
      });
    });
  });

  it('opens the profile when an existing session is restored', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      if (String(input).endsWith('/auth/csrf')) {
        return new Response(JSON.stringify({ csrfToken: 'csrf-token' }), { status: 200 });
      }
      return new Response(
        JSON.stringify({
          id: 'user-1',
          displayName: 'Gia Bảo',
          email: 'gia@example.test',
          username: null,
          avatarUrl: null,
          bio: null,
          globalRole: 'FAN',
          status: 'ACTIVE',
        }),
        { status: 200 },
      );
    });

    render(<AuthPage />);

    expect(await screen.findByRole('heading', { name: 'Hồ sơ của bạn' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Đăng xuất' })).toBeInTheDocument();
  });

  it('requires matching new passwords before making the change-password request', async () => {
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
            username: null,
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
    render(<AuthPage />);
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

  it('sends profile fields under their matching API keys and does not submit email', async () => {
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
          username: 'newname',
          avatarUrl: null,
          bio: 'Updated bio',
          globalRole: 'FAN',
          status: 'ACTIVE',
        }),
        { status: 200 },
      );
    });
    render(<AuthPage />);

    fireEvent.change(await screen.findByLabelText('Tên hiển thị'), {
      target: { value: 'New Display Name' },
    });
    fireEvent.change(screen.getByLabelText('Tên người dùng'), {
      target: { value: 'newname' },
    });
    fireEvent.change(screen.getByLabelText('Giới thiệu'), {
      target: { value: 'Updated bio' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu hồ sơ' }));

    await waitFor(() => {
      const patch = fetchMock.mock.calls.find(
        ([url, init]) => String(url).endsWith('/users/me') && init?.method === 'PATCH',
      );
      expect(patch).toBeDefined();
      expect(JSON.parse(String(patch?.[1]?.body))).toEqual({
        displayName: 'New Display Name',
        username: 'newname',
        bio: 'Updated bio',
      });
    });
  });
});
