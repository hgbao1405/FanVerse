import { useLoaderData, useRevalidator } from 'react-router-dom';
import { Link } from 'react-router-dom';
import type { HealthResponse } from '../api/api-client';

export function FoundationPage() {
  const health = useLoaderData() as HealthResponse;
  const revalidator = useRevalidator();

  return (
    <section className="grid gap-10 md:grid-cols-[1.2fr_0.8fr] md:items-center">
      <div>
        <p className="mb-3 text-sm font-bold uppercase tracking-[0.2em] text-violet-600">
          Nơi fandom kết nối
        </p>
        <h1 className="max-w-2xl text-4xl font-black leading-tight tracking-tight md:text-6xl">
          Chào mừng đến với FanVerse
        </h1>
        <p className="mt-5 max-w-xl text-lg leading-8 text-slate-600">
          Nền tảng ứng dụng đã sẵn sàng để phát triển. Các khu vực sản phẩm sẽ được xây dựng theo
          từng phase đã thống nhất.
        </p>
        <Link
          to="/account"
          className="mt-7 inline-flex rounded-xl bg-violet-700 px-5 py-3 font-bold text-white shadow-lg shadow-violet-200"
        >
          Tạo tài khoản / Đăng nhập
        </Link>
      </div>

      <aside className="rounded-3xl border border-violet-100 bg-white p-7 shadow-xl shadow-violet-100/60">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold">Trạng thái hệ thống</h2>
            <p className="mt-1 text-sm text-slate-500">Kết nối API và MongoDB</p>
          </div>
          <span
            aria-label={`status-${revalidator.state === 'idle' ? 'ready' : 'loading'}`}
            className={`mt-1 size-3 rounded-full ${revalidator.state === 'idle' ? 'bg-emerald-500' : 'animate-pulse bg-amber-400'}`}
          />
        </div>

        {revalidator.state !== 'idle' && (
          <p role="status" className="mt-7 text-slate-600">
            Đang kiểm tra kết nối…
          </p>
        )}
        {revalidator.state === 'idle' && (
          <ul className="mt-7 space-y-3 text-sm">
            <li className="flex justify-between rounded-xl bg-emerald-50 px-4 py-3">
              <span>Backend API</span>
              <strong className="text-emerald-700">Hoạt động</strong>
            </li>
            <li className="flex justify-between rounded-xl bg-emerald-50 px-4 py-3">
              <span>MongoDB</span>
              <strong className="text-emerald-700">
                {health.checks.mongodb === 'ok' ? 'Đã kết nối' : 'Không khả dụng'}
              </strong>
            </li>
          </ul>
        )}
        <button
          className="mt-5 rounded-lg bg-violet-700 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-800 disabled:opacity-50"
          disabled={revalidator.state !== 'idle'}
          onClick={() => revalidator.revalidate()}
          type="button"
        >
          Làm mới trạng thái
        </button>
      </aside>
    </section>
  );
}
