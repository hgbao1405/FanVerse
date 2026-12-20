import {
  createBrowserRouter,
  isRouteErrorResponse,
  RouterProvider,
  useRevalidator,
  useRouteError,
} from 'react-router-dom';
import { getHealth } from './api/api-client';
import { RootLayout } from './layouts/root-layout';
import { FoundationPage } from './pages/foundation-page';
import { AuthPage } from './pages/auth-page';
import { EmailSettingsPage } from './pages/email-settings-page';
import { EmailVerificationPage } from './pages/email-verification-page';
import { RequireAuth } from './components/require-auth';

const router = createBrowserRouter([
  {
    path: '/',
    element: <RootLayout />,
    children: [
      {
        index: true,
        loader: ({ request }) => getHealth(request.signal),
        element: <FoundationPage />,
        errorElement: <FoundationErrorPage />,
      },
      { path: 'account', element: <AuthPage /> },
      {
        element: <RequireAuth />,
        children: [{ path: 'account/email', element: <EmailSettingsPage /> }],
      },
      { path: 'reset-password', element: <AuthPage /> },
      { path: 'verify-email', element: <EmailVerificationPage /> },
      { path: '*', element: <p className="text-slate-600">Không tìm thấy trang.</p> },
    ],
  },
]);

export function App() {
  return <RouterProvider router={router} />;
}

function FoundationErrorPage() {
  const error: unknown = useRouteError();
  const revalidator = useRevalidator();
  const detail = isRouteErrorResponse(error)
    ? String(error.data?.detail ?? error.statusText)
    : error instanceof Error
      ? error.message
      : 'Dịch vụ hiện chưa sẵn sàng.';
  const requestId =
    typeof error === 'object' && error !== null && 'requestId' in error
      ? String(error.requestId)
      : undefined;

  return (
    <section role="alert" className="mx-auto max-w-xl rounded-3xl bg-white p-8 shadow-xl">
      <h1 className="text-2xl font-bold">Không tải được trạng thái hệ thống</h1>
      <p className="mt-3 text-slate-600">{detail}</p>
      {requestId && <p className="mt-2 text-xs text-slate-500">Mã yêu cầu: {requestId}</p>}
      <button
        className="mt-6 rounded-lg bg-violet-700 px-4 py-2 font-semibold text-white disabled:opacity-50"
        disabled={revalidator.state !== 'idle'}
        onClick={() => revalidator.revalidate()}
        type="button"
      >
        Thử lại
      </button>
    </section>
  );
}
