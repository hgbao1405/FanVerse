import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { setCurrentUser } from '../api/auth-api';
import { AuthPage } from '../pages/auth-page';
import { RootLayout } from './root-layout';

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

afterEach(() => {
  cleanup();
  setCurrentUser(null);
  vi.restoreAllMocks();
});

describe('RootLayout logout', () => {
  it('opens login immediately and hides unauthorized logout responses', async () => {
    setCurrentUser(signedInUser);
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      if (String(input).endsWith('/auth/csrf')) {
        return new Response(JSON.stringify({ csrfToken: 'test-csrf' }), { status: 200 });
      }
      if (String(input).endsWith('/auth/logout')) {
        return new Response(JSON.stringify({ message: 'Unauthorized' }), { status: 401 });
      }
      if (String(input).endsWith('/users/me')) {
        return new Response(JSON.stringify(signedInUser), { status: 200 });
      }
      return new Response(null, { status: 204 });
    });
    const router = createMemoryRouter(
      [
        {
          path: '/',
          element: <RootLayout />,
          children: [{ path: 'account', element: <AuthPage /> }],
        },
      ],
      { initialEntries: ['/account'] },
    );
    render(<RouterProvider router={router} />);

    expect(await screen.findByRole('heading', { name: 'Hồ sơ của bạn' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Mở menu tài khoản' }));
    fireEvent.click(screen.getByRole('button', { name: /Đăng xuất/ }));

    expect(await screen.findByRole('heading', { name: 'Chào mừng trở lại' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    await waitFor(() => {
      expect(fetchMock.mock.calls.some(([url]) => String(url).endsWith('/auth/logout'))).toBe(true);
    });
  });
});
