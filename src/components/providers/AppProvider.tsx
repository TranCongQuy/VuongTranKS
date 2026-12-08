'use client';

import React, { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Toaster } from 'sonner';
import { useConstructionStore } from '@/lib/store';
import { sharedWorkspace } from '@/lib/workspace-mode';
import { clearWorkspace, refreshWorkspace } from '@/lib/workspace-client';
import { supabase } from '@/lib/supabase';
import { CommandPalette } from '@/components/layout/CommandPalette';

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [syncError, setSyncError] = useState('');
  const [mounted, setMounted] = useState(false);
  const theme = useConstructionStore((s) => s.theme);
  const isAuthenticated = useConstructionStore((s) => s.isAuthenticated);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (sharedWorkspace) {
      let active = true;
      let sequence = 0;
      const load = async () => {
        const run = ++sequence;
        try {
          await refreshWorkspace();
          if (active && run === sequence) setSyncError('');
        } catch (err) {
          if (active && run === sequence) setSyncError(err instanceof Error ? err.message : 'Không đồng bộ được dữ liệu.');
        } finally { if (active) setMounted(true); }
      };
      void load();
      const interval = setInterval(() => { if (!document.hidden) void load(); }, 10000);
      window.addEventListener('focus', load);
      const subscription = supabase?.auth.onAuthStateChange((event) => {
        if (event === 'SIGNED_OUT') clearWorkspace();
        setTimeout(() => { if (active) void load(); }, 0);
      }).data.subscription;
      return () => { active = false; clearInterval(interval); window.removeEventListener('focus', load); subscription?.unsubscribe(); };
    }
    const timer = setTimeout(() => {
      setMounted(true);
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  const isLoginPage = pathname === '/login';
  const needsAuthRedirect = mounted && !isAuthenticated && !isLoginPage;

  useEffect(() => {
    if (needsAuthRedirect) {
      router.replace('/login');
    }
  }, [needsAuthRedirect, router]);

  if (syncError && !isAuthenticated) return <main className="mx-auto max-w-md p-6"><p role="alert">{syncError}</p>
    <button className="btn-primary mt-4" onClick={() => location.reload()}>Thử lại</button>
    <button className="btn-ghost ml-2" onClick={async () => { await supabase?.auth.signOut({ scope: 'local' }); setSyncError(''); router.replace('/login'); }}>Đổi tài khoản</button></main>;
  if (!mounted) {
    return (
      <div className="min-h-screen bg-cream flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm font-medium text-slate-600">Đang khởi tạo Quản lý Dự án PXU...</p>
        </div>
      </div>
    );
  }

  // Chưa đăng nhập và không ở trang login: hiện màn hình chờ tối giản
  // trong lúc chuyển hướng tới /login, tránh chớp nội dung bên trong.
  if (needsAuthRedirect) {
    return (
      <div className="min-h-screen bg-cream dark:bg-night flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">Quản lý Dự án PXU</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">Đang chuyển tới trang đăng nhập...</p>
        </div>
      </div>
    );
  }

  return (
    <>
      {syncError && <p role="status" className="bg-amber-100 px-4 py-2 text-sm text-amber-950">Chưa đồng bộ được dữ liệu mới. {syncError}</p>}
      {children}
      <CommandPalette />
      <Toaster
        position="top-right"
        richColors
        closeButton
        toastOptions={{
          className: 'font-sans text-sm',
          style: { borderRadius: '12px' },
        }}
      />
    </>
  );
}
