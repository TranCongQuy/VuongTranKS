'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, Building2, HardHat, LayoutDashboard, ShieldCheck } from 'lucide-react';
import { Avatar } from '@/components/ui/cards';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useConstructionStore } from '@/lib/store';
import type { Role, User } from '@/lib/types';

import { sharedWorkspace } from '@/lib/workspace-mode';
import { supabase } from '@/lib/supabase';
import { refreshWorkspace } from '@/lib/workspace-client';

const groups: { role: Role; title: string; icon: typeof HardHat }[] = [
  { role: 'admin', title: 'Chủ trì', icon: ShieldCheck },
  { role: 'assignee', title: 'Giám sát hiện trường', icon: HardHat },
  { role: 'leader', title: 'Lãnh đạo', icon: LayoutDashboard },
];

export default function LoginPage() {
  return sharedWorkspace ? <SharedLogin /> : <DemoLogin />;
}

function SharedLogin() {
  const router = useRouter();
  const authenticated = useConstructionStore(s => s.isAuthenticated);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  useEffect(() => { if (authenticated) router.replace('/'); }, [authenticated, router]);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError('');
    try {
      if (!supabase) throw new Error('Thiếu cấu hình Supabase.');
      const result = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (result.error) throw new Error(result.error.status === 400 ? 'Email hoặc mật khẩu chưa đúng.' : 'Không kết nối được dịch vụ đăng nhập.');
      await refreshWorkspace(true);
      router.replace('/');
    } catch (e) { setError(e instanceof Error ? e.message : 'Đăng nhập thất bại.'); }
    finally { setPending(false); }
  }
  return <main className="flex min-h-dvh items-center justify-center bg-cream p-4 dark:bg-night">
    <form onSubmit={submit} className="card w-full max-w-md space-y-5 p-6 sm:p-8">
      <p className="eyebrow">Đại học Phú Xuân</p><h1 className="text-2xl font-bold">Quản lý công trình PXU</h1>
      <label className="block"><span className="lbl">Email công việc</span><input className="input" type="email" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)} /></label>
      <label className="block"><span className="lbl">Mật khẩu</span><input className="input" type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} /></label>
      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
      <button disabled={pending} className="btn-primary w-full">{pending ? 'Đang đăng nhập…' : 'Đăng nhập'}</button>
    </form></main>;
}

function DemoLogin() {
  const router = useRouter();
  const users = useConstructionStore((state) => state.users);
  const loginAs = useConstructionStore((state) => state.loginAs);
  const simulate = useConstructionStore((state) => state.isTwoFactorSimulated);
  const [selected, setSelected] = useState<User | null>(null);
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');

  const enter = (user: User) => {
    if (!users.some((account) => account.id === user.id && account.isActive)) {
      setError('Tài khoản đã bị khóa.');
      return;
    }
    loginAs(user.id);
    router.replace('/');
  };

  const choose = (user: User) => {
    setError('');
    setOtp('');
    if (simulate && user.twoFactorEnabled) setSelected(user);
    else enter(user);
  };

  const verify = (event: FormEvent) => {
    event.preventDefault();
    if (!selected) return;
    if (otp !== '123456') {
      setError('Mã mô phỏng cần là 123456.');
      return;
    }
    enter(selected);
  };

  return (
    <main className="min-h-dvh bg-cream dark:bg-night">
      <div className="mx-auto grid min-h-dvh max-w-[1480px] lg:grid-cols-[minmax(0,0.86fr)_minmax(0,1.14fr)]">
        <section className="workspace-sidebar flex flex-col justify-center px-6 py-8 text-white sm:px-10 lg:px-14">
          <span className="grid h-12 w-12 place-items-center rounded-xl bg-sky-200 text-slate-950"><Building2 size={24} /></span>
          <p className="mt-5 text-sm font-semibold text-sky-200">Đại học Phú Xuân</p>
          <h1 className="mt-2 text-3xl font-extrabold leading-tight sm:text-4xl xl:text-5xl">Quản lý công trình PXU</h1>
          <p className="mt-4 max-w-sm text-sm leading-6 text-slate-200">Theo dõi gói thầu, giao việc và xem hồ sơ nghiệm thu trong cùng một không gian làm việc.</p>
        </section>
        <section className="flex items-center justify-center px-4 py-8 sm:px-10" aria-label="Đăng nhập">
          <div className="w-full max-w-lg">
            <StatusBadge tone="sky">Đăng nhập mô phỏng</StatusBadge>
            <h2 className="mt-3 text-2xl font-bold">{selected ? 'Xác thực mô phỏng' : 'Chọn tài khoản'}</h2>
            <p className="mt-2 text-sm leading-6 text-ink-soft dark:text-slate-300">{selected ? `Nhập mã 123456 để tiếp tục với ${selected.name}.` : 'Dữ liệu và phiên làm việc được lưu trên trình duyệt này.'}</p>
            {error && <p role="alert" className="mt-3 rounded-lg bg-rose-100 p-3 text-sm text-rose-900">{error}</p>}
            {selected ? (
              <form onSubmit={verify} className="card mt-5 space-y-4 p-5">
                <label className="block"><span className="lbl">Mã 6 chữ số</span>
                  <input className="input font-mono" inputMode="numeric" value={otp} maxLength={6} required pattern="[0-9]{6}" onChange={(event) => setOtp(event.target.value.replace(/\D/g, ''))} />
                </label>
                <div className="flex flex-wrap gap-2">
                  <button type="submit" className="btn-primary">Vào hệ thống <ArrowRight size={16} /></button>
                  <button type="button" className="btn-ghost" onClick={() => { setSelected(null); setError(''); }}><ArrowLeft size={16} /> Đổi tài khoản</button>
                </div>
              </form>
            ) : (
              <div className="mt-5 space-y-4">
                {groups.map(({ role, title, icon: Icon }) => {
                  const accounts = users.filter((user) => user.role === role);
                  if (!accounts.length) return null;
                  return <section key={role} className="card p-3">
                    <h3 className="flex items-center gap-2 px-2 py-1 text-xs font-semibold text-ink-soft dark:text-slate-300"><Icon size={15} />{title}</h3>
                    {accounts.map((user) =>
                      <button key={user.id} type="button" disabled={!user.isActive} onClick={() => choose(user)}
                        className="mt-1 flex min-h-14 w-full items-center gap-3 rounded-lg p-2 text-left enabled:hover:bg-cream-deep disabled:opacity-55 dark:enabled:hover:bg-slate-800">
                        <Avatar text={user.avatar} size="sm" />
                        <span className="min-w-0 flex-1"><span className="block text-sm font-bold">{user.name}</span><span className="block text-xs text-ink-soft dark:text-slate-300">{user.title}</span></span>
                        {user.isActive ? <ArrowRight size={16} className="shrink-0" /> : <StatusBadge tone="rose">Đã khóa</StatusBadge>}
                      </button>
                    )}
                  </section>;
                })}
              </div>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
