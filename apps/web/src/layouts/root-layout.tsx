import { Link, Outlet } from 'react-router-dom';

export function RootLayout() {
  return (
    <div className="min-h-screen bg-[#f7f5ff] text-[#211c36]">
      <header className="border-b border-violet-100 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link className="text-xl font-black tracking-tight text-violet-700" to="/">
            FanVerse
          </Link>
          <Link
            className="rounded-full bg-violet-700 px-4 py-2 text-sm font-bold text-white"
            to="/account"
          >
            Tài khoản
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-12">
        <Outlet />
      </main>
      <footer className="mx-auto max-w-6xl px-6 pb-8 text-sm text-slate-500">
        Cộng đồng fan · FanVerse
      </footer>
    </div>
  );
}
