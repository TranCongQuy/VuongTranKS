'use client';

import { useState } from 'react';
import Link from 'next/link';
import { History } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { PageHeader } from '@/components/ui/PageHeader';
import { Avatar, EmptyState } from '@/components/ui/cards';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useConstructionStore } from '@/lib/store';
import { formatDateTimeVN, normalizeSearch } from '@/lib/utils';

const pageSize = 25;

export default function AuditLogsPage() {
  const role = useConstructionStore((state) => state.currentUser.role);
  const logs = useConstructionStore((state) => state.auditLogs);
  const [query, setQuery] = useState('');
  const [actor, setActor] = useState('');
  const [action, setAction] = useState('');
  const [limit, setLimit] = useState(pageSize);

  if (role !== 'admin') return <AppShell><EmptyState title="Nhật ký dành cho chủ trì"><Link className="btn-ghost" href="/">Về tổng quan</Link></EmptyState></AppShell>;

  const people = new Map(logs.map((log) => [log.userId, log.userName]));
  const actions = [...new Set(logs.map((log) => log.action))].sort((a, b) => a.localeCompare(b, 'vi'));
  const search = normalizeSearch(query);
  const matching = logs.filter((log) =>
    (!actor || log.userId === actor) && (!action || log.action === action) &&
    normalizeSearch(`${log.userName} ${log.action} ${log.target} ${log.details}`).includes(search)
  ).sort((a, b) => b.timestamp.localeCompare(a.timestamp));

  return <AppShell>
    <PageHeader eyebrow="Quản trị" title="Nhật ký hoạt động" description="Đối chiếu giao việc, nghiệm thu, chỉnh sửa và cấp quyền trên trình duyệt này." />
    <div className="card grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3" onChange={() => setLimit(pageSize)}>
      <label><span className="lbl">Tìm trong nhật ký</span><input type="search" className="input" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Người, nội dung hoặc gói thầu" /></label>
      <label><span className="lbl">Người thao tác</span><select className="input" value={actor} onChange={(event) => setActor(event.target.value)}>
        <option value="">Tất cả</option>{Array.from(people, ([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
      <label><span className="lbl">Hành động</span><select className="input" value={action} onChange={(event) => setAction(event.target.value)}>
        <option value="">Tất cả</option>{actions.map((item) => <option key={item}>{item}</option>)}</select></label>
    </div>
    <section className="card mt-4" aria-label="Kết quả nhật ký">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3 dark:border-night-line sm:px-5">
        <h2 className="font-semibold">{matching.length} bản ghi</h2>
        {(actor || action || query) && <button type="button" className="btn-quiet" onClick={() => { setActor(''); setAction(''); setQuery(''); setLimit(pageSize); }}>Xóa bộ lọc</button>}
      </div>
      {matching.length === 0 ? <EmptyState title="Không có bản ghi phù hợp" icon={<History size={22} />} /> :
        <ol className="divide-y divide-line dark:divide-night-line">
          {matching.slice(0, limit).map((log) => <li key={log.id} className="grid gap-3 px-4 py-4 sm:grid-cols-[minmax(0,200px)_minmax(0,1fr)] sm:px-5">
            <div className="flex items-center gap-2">
              <Avatar text={log.userName.split(' ').slice(-2).map((part) => part[0]).join('')} size="sm" />
              <div className="min-w-0"><p className="break-words text-sm font-semibold">{log.userName}</p><time dateTime={log.timestamp} className="block text-xs text-ink-soft dark:text-slate-300">{formatDateTimeVN(log.timestamp)}</time></div>
            </div>
            <div className="min-w-0">
              <StatusBadge tone="sky">{log.action}</StatusBadge>
              <p className="mt-1 break-words text-sm font-semibold">{log.target}</p>
              <p className="break-words text-sm leading-6 text-ink-soft dark:text-slate-300">{log.details}</p>
            </div>
          </li>)}
        </ol>}
      {matching.length > limit && <div className="border-t border-line px-4 py-3 dark:border-night-line"><button className="btn-ghost" type="button" onClick={() => setLimit((value) => value + pageSize)}>Xem thêm bản ghi</button></div>}
    </section>
  </AppShell>;
}
