'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowRight, ClipboardList, Plus, Search } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { TaskDetailModal } from '@/components/tasks/TaskDetailModal';
import { TaskUpdateModal } from '@/components/tasks/TaskUpdateModal';
import { PageHeader } from '@/components/ui/PageHeader';
import { EmptyState, ProgressBar, SectionCard } from '@/components/ui/cards';
import { StatusBadge, type BadgeTone } from '@/components/ui/StatusBadge';
import { useConstructionStore } from '@/lib/store';
import { TASK_STATUS_CONFIG, type TaskStatus } from '@/lib/types';
import { formatDateVN, getRelativeDueLabel, normalizeSearch } from '@/lib/utils';

const statusTones: Record<TaskStatus, BadgeTone> = { todo: 'slate', in_progress: 'sky', submitted: 'violet', approved: 'pine', returned: 'rose' };
type Filter = 'open' | 'late' | 'soon' | 'review' | 'approved' | 'all';

export default function MyTasksPage() {
  const user = useConstructionStore((state) => state.currentUser);
  const tasks = useConstructionStore((state) => state.tasks);
  const projects = useConstructionStore((state) => state.projects);
  const params = useSearchParams();
  const linkedTaskId = params.get('taskId');
  const [dismissedLink, setDismissedLink] = useState<string | null>(null);
  const [taskId, setTaskId] = useState('');
  const [updateId, setUpdateId] = useState('');
  const router = useRouter();
  const raw = params.get('view');
  const filter: Filter = raw === 'late' || raw === 'soon' || raw === 'review' || raw === 'approved' || raw === 'all' ? raw : 'open';
  const setFilter = (next: Filter) => router.replace('/my-tasks?view=' + next, { scroll: false });
  const [query, setQuery] = useState('');

  if (user.role === 'leader') return <AppShell><EmptyState title="Công việc cá nhân dành cho người thực hiện"><Link href="/projects" className="btn-ghost">Xem gói thầu</Link></EmptyState></AppShell>;

  const visibleProjects = new Map(projects.filter((project) => !project.isDeleted && (user.role === 'admin' || project.memberIds.includes(user.id))).map((project) => [project.id, project]));
  const assigned = tasks.filter((task) => !task.isDeleted && task.assigneeId === user.id && visibleProjects.has(task.projectId));
  const open = assigned.filter((task) => task.status !== 'approved' && task.status !== 'submitted');
  const groups = {
    open,
    late: open.filter((task) => getRelativeDueLabel(task.dueDate).isOverdue),
    soon: open.filter((task) => getRelativeDueLabel(task.dueDate).isNearDue),
    review: assigned.filter((task) => task.status === 'submitted'),
    approved: assigned.filter((task) => task.status === 'approved'),
    all: assigned,
  };
  const filters: { id: Filter; label: string }[] = [
    { id: 'open', label: 'Đang mở' },
    { id: 'late', label: 'Quá hạn' },
    { id: 'soon', label: 'Sắp đến hạn' },
    { id: 'review', label: 'Chờ duyệt' },
    { id: 'approved', label: 'Đã nghiệm thu' },
    { id: 'all', label: 'Tất cả' },
  ];
  const term = normalizeSearch(query);
  const rows = groups[filter].filter((task) => normalizeSearch(`${task.title} ${visibleProjects.get(task.projectId)?.code ?? ''}`).includes(term))
    .sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999'));
  const selected = assigned.find((task) => task.id === (taskId || (linkedTaskId !== dismissedLink ? linkedTaskId : null)));
  const updating = open.find((task) => task.id === updateId);

  function closeDetails() {
    setTaskId('');
    setDismissedLink(linkedTaskId);
  }

  return <AppShell>
    <PageHeader eyebrow="Công việc cá nhân" title="Việc của tôi" description={`${user.name} · ${assigned.length} nhiệm vụ được giao`}>
      {user.role === 'admin' && <Link href="/tasks/new" className="btn-primary"><Plus size={17} /> Giao việc</Link>}
    </PageHeader>
    <SectionCard title={`${rows.length} nhiệm vụ`} pad={false}>
      <div className="flex flex-wrap gap-2 px-4 pb-3 sm:px-5">
        {filters.map(({ id, label }) => <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)} className={filter === id ? 'btn-primary' : 'btn-ghost'}>{label} · {groups[id].length}</button>)}
      </div>
      <div className="border-y border-line px-4 py-3 dark:border-night-line sm:px-5">
        <label className="relative block max-w-lg"><Search size={17} className="pointer-events-none absolute left-3 top-3 text-ink-soft dark:text-slate-300" />
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} className="input !pl-9" aria-label="Tìm nhiệm vụ" placeholder="Tên nhiệm vụ hoặc mã gói thầu" />
        </label>
      </div>
      {rows.length === 0 ? <EmptyState title="Không có nhiệm vụ phù hợp" icon={<ClipboardList size={22} />} /> :
        <ul className="divide-y divide-line dark:divide-night-line">
          {rows.map((task) => {
            const canUpdate = task.status !== 'approved' && task.status !== 'submitted';
            const due = getRelativeDueLabel(task.dueDate);
            return <li key={task.id} className="flex flex-wrap items-start gap-4 px-4 py-4 sm:px-5">
              <div className="min-w-0 grow basis-64">
                <div className="flex flex-wrap items-center gap-2">
                  <Link href={`/projects/${task.projectId}`} className="text-xs font-semibold hover:underline">{visibleProjects.get(task.projectId)?.code}</Link>
                  <StatusBadge tone={statusTones[task.status]}>{TASK_STATUS_CONFIG[task.status].label}</StatusBadge>
                  {canUpdate && due.isOverdue && <StatusBadge tone="rose">{due.label}</StatusBadge>}
                </div>
                <button type="button" className="mt-2 text-left text-sm font-bold hover:underline" onClick={() => setTaskId(task.id)}>{task.title}</button>
                <p className="mt-1 text-xs text-ink-soft dark:text-slate-300">Hạn {formatDateVN(task.dueDate)}</p>
                {task.status === 'returned' && task.returnReason && <p className="mt-2 rounded-lg bg-rose-50 p-2 text-sm text-rose-800 dark:bg-rose-950/60 dark:text-rose-200">{task.returnReason}</p>}
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <div className="w-16 text-right text-xs font-semibold font-tabular">{task.progress}%<ProgressBar value={task.progress} className="mt-1" /></div>
                {canUpdate ? <button type="button" className="btn-ghost" onClick={() => setUpdateId(task.id)}>Báo cáo <ArrowRight size={15} /></button>
                  : <button type="button" className="btn-ghost" onClick={() => setTaskId(task.id)}>Xem chi tiết</button>}
              </div>
            </li>;
          })}
        </ul>}
    </SectionCard>
    {selected && !updating && <TaskDetailModal key={selected.id} task={selected} onClose={closeDetails}
      onOpenUpdate={(task) => { closeDetails(); setUpdateId(task.id); }} />}
    {updating && <TaskUpdateModal key={updating.id} task={updating} onClose={() => setUpdateId('')} />}
  </AppShell>;
}
