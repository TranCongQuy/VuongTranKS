'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { ClipboardCheck, Plus } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { TaskApprovalModal } from '@/components/tasks/TaskApprovalModal';
import { PageHeader } from '@/components/ui/PageHeader';
import { EmptyState, SectionCard } from '@/components/ui/cards';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useConstructionStore } from '@/lib/store';
import { TASK_STATUS_CONFIG } from '@/lib/types';
import { formatDateVN, getRelativeDueLabel, normalizeSearch } from '@/lib/utils';

export default function WorkQueuePage() {
  const role = useConstructionStore((state) => state.currentUser.role);
  const tasks = useConstructionStore((state) => state.tasks);
  const users = useConstructionStore((state) => state.users);
  const allProjects = useConstructionStore((state) => state.projects);
  const router = useRouter();
  const raw = useSearchParams().get('view');
  const view = raw === 'late' || raw === 'all' ? raw : 'review';
  const setView = (next: string) => router.replace('/work-queue?view=' + next, { scroll: false });
  const [projectId, setProjectId] = useState('');
  const [query, setQuery] = useState('');
  const [taskId, setTaskId] = useState('');
  if (role !== 'admin') return <AppShell><EmptyState title="Hàng đợi xử lý dành cho chủ trì"><Link href="/" className="btn-ghost">Về tổng quan</Link></EmptyState></AppShell>;

  const projects = new Map(allProjects.filter((project) => !project.isDeleted).map((project) => [project.id, project]));
  const people = new Map(users.map((person) => [person.id, person.name]));
  const open = tasks.filter((task) => !task.isDeleted && task.status !== 'approved' && projects.has(task.projectId));
  const review = open.filter((task) => task.status === 'submitted');
  const overdue = open.filter((task) => task.status !== 'submitted' && getRelativeDueLabel(task.dueDate).isOverdue);
  const search = normalizeSearch(query);
  const rows = (view === 'review' ? review : view === 'late' ? overdue : open).filter((task) =>
    (!projectId || task.projectId === projectId) && normalizeSearch(`${task.title} ${people.get(task.assigneeId) ?? ''} ${projects.get(task.projectId)?.code ?? ''}`).includes(search)
  ).sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999'));
  const selected = review.find((task) => task.id === taskId);

  return <AppShell>
    <PageHeader eyebrow="Quản lý công việc" title="Hàng đợi xử lý" description="Duyệt báo cáo và theo dõi nhiệm vụ đang mở trên các gói thầu">
      <Link href="/tasks/new" className="btn-primary"><Plus size={17} /> Giao việc</Link>
    </PageHeader>
    <SectionCard title={`${rows.length} nhiệm vụ`} pad={false}>
      <div className="flex flex-wrap gap-2 px-4 pb-4 sm:px-5">
        {[{ id: 'review', label: 'Chờ duyệt', count: review.length }, { id: 'late', label: 'Quá hạn', count: overdue.length }, { id: 'all', label: 'Đang mở', count: open.length }].map((item) =>
          <button key={item.id} type="button" aria-pressed={view === item.id} onClick={() => setView(item.id)} className={view === item.id ? 'btn-primary' : 'btn-ghost'}>{item.label} · {item.count}</button>)}
      </div>
      <div className="grid gap-3 border-y border-line px-4 py-3 dark:border-night-line sm:grid-cols-2 sm:px-5">
        <label><span className="lbl">Tìm nhiệm vụ</span><input className="input" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tên nhiệm vụ, người phụ trách, mã gói" /></label>
        <label><span className="lbl">Gói thầu</span><select className="input" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
          <option value="">Tất cả gói thầu</option>{Array.from(projects.values(), (item) => <option key={item.id} value={item.id}>{item.code} · {item.name}</option>)}
        </select></label>
      </div>
      {rows.length === 0 ? <EmptyState icon={<ClipboardCheck size={22} />} title="Không có nhiệm vụ phù hợp" /> :
        <ul className="divide-y divide-line dark:divide-night-line">{rows.map((item) => <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-5">
          <div className="min-w-0 grow basis-56">
            <p className="text-sm font-semibold">{item.title}</p>
            <p className="mt-1 text-xs leading-5 text-ink-soft dark:text-slate-300">{projects.get(item.projectId)?.code} · {people.get(item.assigneeId) ?? 'Chưa rõ người phụ trách'} · Hạn {formatDateVN(item.dueDate)}</p>
          </div>
          <StatusBadge tone={item.status === 'submitted' ? 'sky' : 'slate'}>{TASK_STATUS_CONFIG[item.status].label}</StatusBadge>
          {item.status === 'submitted' ? <button type="button" onClick={() => setTaskId(item.id)} className="btn-primary">Xem để duyệt</button>
            : <Link href={`/projects/${item.projectId}?tab=tasks&taskId=${item.id}`} className="btn-ghost">Mở việc</Link>}
        </li>)}</ul>}
    </SectionCard>
    {selected && <TaskApprovalModal key={selected.id} task={selected} onClose={() => setTaskId('')} />}
  </AppShell>;
}
