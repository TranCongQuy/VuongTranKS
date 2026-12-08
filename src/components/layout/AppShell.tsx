'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { AppSidebar } from './AppSidebar';
import { AppHeader } from './AppHeader';
import { BottomNav } from './BottomNav';

export function AppShell({ children }: { children: ReactNode }) {
  const drawer = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 64rem)');
    const closeDrawer = () => { if (desktop.matches) drawer.current?.close(); };
    desktop.addEventListener('change', closeDrawer);
    return () => desktop.removeEventListener('change', closeDrawer);
  }, []);

  return (
    <div className="flex h-dvh overflow-hidden bg-cream text-ink dark:bg-night dark:text-slate-100 print:block print:h-auto print:overflow-visible">
      <a className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[80] btn-primary no-print" href="#workspace-main">Đến nội dung chính</a>
      <div className="hidden shrink-0 lg:block no-print"><AppSidebar /></div>
      <dialog ref={drawer} aria-label="Điều hướng" className="workspace-drawer left-0 top-0 m-0 h-dvh max-h-none max-w-none bg-transparent p-0 backdrop:bg-slate-950/65 lg:hidden no-print"
        onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
        <AppSidebar onClose={() => drawer.current?.close()} />
      </dialog>
      <div className="flex min-w-0 flex-1 flex-col print:block">
        <div className="no-print"><AppHeader onOpenMobileMenu={() => drawer.current?.showModal()} /></div>
        <main id="workspace-main" tabIndex={-1} className="min-h-0 flex-1 overflow-auto px-4 pt-5 pb-[calc(5.25rem+env(safe-area-inset-bottom))] sm:px-6 lg:px-8 lg:pb-8 print:overflow-visible print:p-0">
          <div className="mx-auto max-w-[1440px] print:max-w-none">{children}</div>
        </main>
      </div>
      <BottomNav />
    </div>
  );
}
