'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Building2, ClipboardCheck, FileText, FolderKanban, History, LayoutDashboard, ListTodo, MessageSquare, Plus, Settings, Users, X } from 'lucide-react';
import { sharedWorkspace } from '@/lib/workspace-mode';
import { useConstructionStore } from '@/lib/store';
import type { Role } from '@/lib/types';

const roleLabels: Record<Role, string> = { admin: 'Chủ trì', assignee: 'Giám sát hiện trường', leader: 'Lãnh đạo' };

export function AppSidebar({ onClose }: { onClose?: () => void }) {
  const pathname = usePathname();
  const user = useConstructionStore((s) => s.currentUser);
  const tasks = useConstructionStore((s) => s.tasks);
  const notifications = useConstructionStore((s) => s.notifications);
  const isAdmin = user.role === 'admin';
  const isLeader = user.role === 'leader';
  const pending = tasks.filter((task) => !task.isDeleted && task.status === 'submitted').length;
  const unread = notifications.filter((item) => item.userId === user.id && item.type === 'chat_message' && !item.read).length;
  const groups = [
    { label: 'Điều hành', items: [
      { href: '/', label: 'Tổng quan', icon: LayoutDashboard, show: true },
      { href: '/projects', label: 'Gói thầu', icon: FolderKanban, show: true },
      { href: '/work-queue', label: 'Hàng đợi xử lý', icon: ClipboardCheck, show: isAdmin, count: pending },
      { href: '/my-tasks', label: 'Việc của tôi', icon: ListTodo, show: !isLeader },
      { href: '/tasks/new', label: 'Giao việc', icon: Plus, show: isAdmin },
      { href: '/reports', label: 'Báo cáo', icon: FileText, show: user.role !== 'assignee' },
      { href: '/messages', label: 'Trao đổi', icon: MessageSquare, show: true, count: unread },
    ] },
    { label: 'Quản trị', items: [
      { href: '/users', label: 'Thành viên', icon: Users, show: isAdmin },
      { href: '/audit-logs', label: 'Nhật ký hoạt động', icon: History, show: isAdmin },
      { href: '/settings', label: 'Cài đặt', icon: Settings, show: true },
    ] },
  ];

  return (
    <aside className="workspace-sidebar flex h-full w-[244px] max-w-[85vw] shrink-0 flex-col text-white">
      <div className="flex items-center gap-2 px-4 py-5">
        <Link href="/" onClick={onClose} className="flex min-w-0 flex-1 items-center gap-2.5">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-sky-200 text-slate-950"><Building2 size={21} aria-hidden="true" /></span>
          <span className="min-w-0"><strong className="block text-sm">Công trình PXU</strong><span className="block text-xs text-slate-300">Đại học Phú Xuân</span></span>
        </Link>
        {onClose && <button type="button" className="grid h-9 w-9 shrink-0 place-items-center rounded-lg hover:bg-white/10" onClick={onClose} aria-label="Đóng điều hướng"><X size={18} /></button>}
      </div>
      <nav aria-label="Điều hướng chính" className="min-h-0 flex-1 space-y-6 overflow-y-auto px-3 pb-4">
        {groups.map((group) => <div key={group.label}>
          <h2 className="px-2 pb-2 text-xs font-semibold text-slate-400">{group.label}</h2>
          <ul className="space-y-1">
            {group.items.filter((item) => item.show).map(({ href, label, icon: Icon, count }) => {
              const active = href === '/' ? pathname === href : pathname === href || pathname.startsWith(href + '/');
              return <li key={href}>
                <Link href={href} onClick={onClose} aria-current={active ? 'page' : undefined}
                  className={`flex min-h-10 items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors ${active ? 'bg-sky-200 font-bold text-slate-950' : 'text-slate-200 hover:bg-white/10 hover:text-white'}`}>
                  <Icon size={18} className="shrink-0" aria-hidden="true" /><span>{label}</span>
                  {Boolean(count) && <span className={`ml-auto rounded-md px-1.5 py-0.5 text-xs font-semibold ${active ? 'bg-slate-950/10' : 'bg-white/10'}`}>{count}</span>}
                </Link>
              </li>;
            })}
          </ul>
        </div>)}
      </nav>
      <div className="border-t border-white/10 px-4 py-4">
        <div className="truncate text-sm font-semibold">{user.name}</div>
        <div className="mt-1 text-xs text-slate-300">{roleLabels[user.role]} · {sharedWorkspace ? 'Dữ liệu dùng chung' : 'Dữ liệu trình duyệt'}</div>
      </div>
    </aside>
  );
}
