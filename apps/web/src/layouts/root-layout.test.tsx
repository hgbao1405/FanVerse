import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  apiRequest,
  AuthStateError,
  clearAuthState,
  setCsrfToken,
  setCurrentUser,
} from '../api/auth-api';
import { RequireAuth } from '../components/require-auth';
import { AuthPage } from '../pages/auth-page';
import { EmailSettingsPage } from '../pages/email-settings-page';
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

function router(initialEntry = '/account') {
  return createMemoryRouter(
    [
      {
        path: '/',
        element: <RootLayout />,
        children: [
          { path: 'account', element: <AuthPage /> },
          {
            element: <RequireAuth />,
            children: [{ path: 'account/email', element: <EmailSettingsPage /> }],
          },
        ],
      },
    ],
    { initialEntries: [initialEntry] },
  );
}

afterEach(() => {
  cleanup();
  clearAuthState({ reason: 'logout', blockUntilLogin: false, broadcast: false });
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('RootLayout multi-tab authentication', () => {
  it('logs out locally immediately, broadcasts without a self-popup, and reports server failure', async () => {
    setCurrentUser(signedInUser);
    setCsrfToken('test-csrf');
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      if (String(input).endsWith('/auth/logout')) {
        return new Response(JSON.stringify({ message: 'Unauthorized' }), { status: 401 });
      }
      return new Response(JSON.stringify(signedInUser), { status: 200 });
    });
    render(<RouterProvider router={router()} />);

    expect(await screen.findByRole('heading', { name: 'Hồ sơ của bạn' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Mở menu tài khoản' }));
    fireEvent.click(screen.getByRole('button', { name: /Đăng xuất/ }));

    expect(await screen.findByRole('heading', { name: 'Chào mừng trở lại' })).toBeInTheDocument();
    expect(screen.queryByText('Tài khoản của bạn đã đăng xuất khỏi máy.')).not.toBeInTheDocument();
    expect(await screen.findByRole('alertdialog')).toHaveTextContent(
      'máy chủ chưa xác nhận thu hồi phiên',
    );
    expect(
      fetchMock.mock.calls.some(
        ([url, init]) => String(url).endsWith('/auth/logout') && init?.method === 'POST',
      ),
    ).toBe(true);
  });

  it('clears private profile state and shows one remote-logout popup for a BroadcastChannel message', async () => {
    class FakeBroadcastChannel extends EventTarget {
      static instance: FakeBroadcastChannel | undefined;
      constructor(readonly name: string) {
        super();
        FakeBroadcastChannel.instance = this;
      }
      postMessage() {}
      close() {}
    }
    vi.stubGlobal('BroadcastChannel', FakeBroadcastChannel);
    setCurrentUser(signedInUser);
    setCsrfToken('test-csrf');
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(JSON.stringify(signedInUser), { status: 200 }));
    render(<RouterProvider router={router('/account/email')} />);

    expect(await screen.findByRole('heading', { name: 'Quản lý email' })).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveValue('gia@example.test');
    const message = {
      channel: 'fanverse-auth',
      type: 'session-ended',
      reason: 'logout',
      eventId: 'remote-event-1',
      senderId: 'other-tab',
    };
    act(() => {
      FakeBroadcastChannel.instance?.dispatchEvent(new MessageEvent('message', { data: message }));
      FakeBroadcastChannel.instance?.dispatchEvent(new MessageEvent('message', { data: message }));
    });

    expect(await screen.findByRole('alertdialog')).toHaveTextContent(
      'Tài khoản của bạn đã đăng xuất khỏi máy.',
    );
    expect(await screen.findByRole('heading', { name: 'Chào mừng trở lại' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Email')).not.toBeInTheDocument();
    expect(screen.queryByText('gia@example.test')).not.toBeInTheDocument();
    expect(screen.getAllByRole('alertdialog')).toHaveLength(1);
    expect(screen.getAllByRole('link', { name: 'Đăng nhập' })).toHaveLength(2);
    const networkRequestCount = fetchMock.mock.calls.length;
    const blockedRequest = await apiRequest('/users/me').catch((reason: unknown) => reason);
    expect(blockedRequest).toBeInstanceOf(AuthStateError);
    expect(fetchMock).toHaveBeenCalledTimes(networkRequestCount);
  });

  it('uses the storage event fallback when BroadcastChannel is unavailable', async () => {
    vi.stubGlobal('BroadcastChannel', undefined);
    setCurrentUser(signedInUser);
    setCsrfToken('test-csrf');
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify(signedInUser), { status: 200 }),
    );
    render(<RouterProvider router={router()} />);
    expect(await screen.findByRole('heading', { name: 'Hồ sơ của bạn' })).toBeInTheDocument();

    const message = JSON.stringify({
      channel: 'fanverse-auth',
      type: 'session-ended',
      reason: 'logout',
      eventId: 'storage-event-1',
      senderId: 'other-tab',
    });
    act(() => {
      window.dispatchEvent(
        new StorageEvent('storage', {
          key: 'fanverse.auth.signed-out',
          newValue: message,
        }),
      );
    });

    expect(await screen.findByRole('alertdialog')).toHaveTextContent(
      'Tài khoản của bạn đã đăng xuất khỏi máy.',
    );
    expect(await screen.findByRole('heading', { name: 'Chào mừng trở lại' })).toBeInTheDocument();
  });

  it('shows the unauthenticated message when opening a protected route without a session', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      if (String(input).endsWith('/auth/csrf')) {
        return new Response(JSON.stringify({ message: 'Unauthorized' }), { status: 401 });
      }
      return new Response('{}', { status: 200 });
    });
    render(<RouterProvider router={router('/account/email')} />);

    expect(await screen.findByRole('alertdialog')).toHaveTextContent(
      'Bạn chưa đăng nhập. Vui lòng đăng nhập để tiếp tục.',
    );
    expect(screen.queryByLabelText('Email')).not.toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Đăng nhập' })).toHaveLength(2);
  });

  it('clears state and shows the session-expired message on an authenticated 401', async () => {
    setCurrentUser(signedInUser);
    setCsrfToken('test-csrf');
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      if (String(input).endsWith('/users/me')) {
        return new Response(JSON.stringify({ message: 'Unauthorized' }), { status: 401 });
      }
      return new Response(JSON.stringify(signedInUser), { status: 200 });
    });
    render(<RouterProvider router={router()} />);
    expect(await screen.findByRole('heading', { name: 'Hồ sơ của bạn' })).toBeInTheDocument();

    act(() => window.dispatchEvent(new Event('focus')));

    expect(await screen.findByRole('alertdialog')).toHaveTextContent(
      'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
    );
    expect(screen.queryByText('gia_user')).not.toBeInTheDocument();
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
  });
});
