'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Building2, ClipboardCheck, FileText, LayoutDashboard, ListTodo, MessageSquare } from 'lucide-react';
import { useConstructionStore } from '@/lib/store';

export function BottomNav() {
  const pathname = usePathname();
  const role = useConstructionStore((s) => s.currentUser.role);
  const workLink = role === 'admin' ? { href: '/work-queue', label: 'Xử lý', icon: ClipboardCheck }
    : role === 'leader' ? { href: '/reports', label: 'Báo cáo', icon: FileText }
      : { href: '/my-tasks', label: 'Việc của tôi', icon: ListTodo };
  const items = [
    { href: '/', label: 'Tổng quan', icon: LayoutDashboard },
    { href: '/projects', label: 'Gói thầu', icon: Building2 },
    workLink,
    { href: '/messages', label: 'Trao đổi', icon: MessageSquare },
  ];

  return (
    <nav aria-label="Điều hướng nhanh" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-line bg-white px-2 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] dark:border-night-line dark:bg-night-card lg:hidden no-print">
      {items.map(({ href, label, icon: Icon }) => {
        const active = href === '/' ? pathname === href : pathname === href || pathname.startsWith(href + '/');
        return <Link key={href} href={href} aria-current={active ? 'page' : undefined}
          className={`mx-1 flex min-h-12 flex-col items-center justify-center gap-1 rounded-lg px-1 py-1 text-center text-[11px] font-semibold ${active ? 'bg-sky-100 text-sky-950 dark:bg-sky-900/50 dark:text-sky-100' : 'text-ink-soft dark:text-slate-300'}`}>
          <Icon size={18} aria-hidden="true" />{label}
        </Link>;
      })}
    </nav>
  );
}
