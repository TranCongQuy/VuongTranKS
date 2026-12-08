'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Building2, ClipboardCheck, Clock3, HardHat, Plus, ShieldAlert, TrendingUp, Wallet } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { TaskApprovalModal } from '@/components/tasks/TaskApprovalModal';
import { TaskUpdateModal } from '@/components/tasks/TaskUpdateModal';
import { PageHeader } from '@/components/ui/PageHeader';
import { EmptyState, ProgressBar, SectionCard, StatCard } from '@/components/ui/cards';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { getProjectContractValue, selectAllAlerts, selectOverallProgress, selectProjectAcceptedProgress, selectProjectProgress, selectWeightedTimeProgress } from '@/lib/selectors';
import { useConstructionStore } from '@/lib/store';
import { TASK_STATUS_CONFIG, type Task } from '@/lib/types';
import { formatCurrencyVN, formatDateVN, getRelativeDueLabel } from '@/lib/utils';

type Queue = 'review' | 'overdue' | 'active';
type TaskAction = { taskId: string; mode: 'review' | 'update' };

function taskLink(task: Task) {
  return `/projects/${task.projectId}?tab=tasks&taskId=${task.id}`;
}

function QueueButton({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" aria-pressed={selected} onClick={onClick} className={selected ? 'btn-primary' : 'btn-ghost'}>{children}</button>;
}

export default function DashboardPage() {
  const currentUser = useConstructionStore((s) => s.currentUser);
  const projects = useConstructionStore((s) => s.projects);
  const tasks = useConstructionStore((s) => s.tasks);
  const users = useConstructionStore((s) => s.users);
  const getVisibleProjects = useConstructionStore((s) => s.getVisibleProjects);
  const [selection, setSelection] = useState<{ userId: string; queue: Queue }>();
  const [taskAction, setTaskAction] = useState<TaskAction | null>(null);

  const isAdmin = currentUser.role === 'admin';
  const isLeader = currentUser.role === 'leader';
  const visible = getVisibleProjects();
  const projectById = new Map(visible.map((project) => [project.id, project]));
  const people = new Map(users.map((user) => [user.id, user.name]));
  const slice = { projects, tasks };
  const today = new Date();
  const progress = selectOverallProgress(slice, visible);
  const plan = selectWeightedTimeProgress(slice, visible, today);
  const visibleTasks = tasks.filter((task) => !task.isDeleted && projectById.has(task.projectId));
  const responsible = isAdmin ? visibleTasks : visibleTasks.filter((task) => task.assigneeId === currentUser.id);
  const review = responsible.filter((task) => task.status === 'submitted');
  const open = responsible.filter((task) => task.status !== 'approved' && task.status !== 'submitted');
  const overdue = open.filter((task) => getRelativeDueLabel(task.dueDate).isOverdue);
  const queue = selection?.userId === currentUser.id ? selection.queue : isAdmin && review.length > 0 ? 'review' : overdue.length > 0 ? 'overdue' : 'active';
  const setQueue = (next: Queue) => setSelection({ userId: currentUser.id, queue: next });
  const queueTasks = [...(queue === 'review' ? review : queue === 'overdue' ? overdue : open)]
    .sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999'));
  const alerts = selectAllAlerts(slice, visible, today);
  const urgent = alerts.filter((alert) => alert.severity === 'critical' || alert.severity === 'high');
  const alertCounts = new Map<string, number>();
  for (const alert of urgent) alertCounts.set(alert.projectId, (alertCounts.get(alert.projectId) ?? 0) + 1);
  const prioritized = [...visible].sort((a, b) => (alertCounts.get(b.id) ?? 0) - (alertCounts.get(a.id) ?? 0) || a.endDate.localeCompare(b.endDate));
  const totalValue = visible.reduce((sum, project) => sum + getProjectContractValue(project), 0);
  const paid = visible.reduce((sum, project) => sum + (project.paymentMilestones ?? []).filter((item) => item.status === 'paid').reduce((value, item) => value + item.amount, 0), 0);
  const trend = Array.from({ length: 4 }, (_, index) => {
    const month = new Date(today.getFullYear(), today.getMonth() - 3 + index, 1);
    const end = index === 3 ? today : new Date(month.getFullYear(), month.getMonth() + 1, 0, 23, 59, 59);
    const weighted = visible.reduce((sum, project) => {
      const weight = totalValue > 0 ? getProjectContractValue(project) : 1;
      return sum + weight * selectProjectAcceptedProgress(slice, project.id, end);
    }, 0);
    return {
      label: `Tháng ${month.getMonth() + 1}/${month.getFullYear()}`,
      accepted: Math.round(weighted / (totalValue || visible.length || 1)),
      planned: selectWeightedTimeProgress(slice, visible, end),
    };
  });
  const latestDirective = visible.filter((project) => project.directive).sort((a, b) => (b.directive?.createdAt ?? '').localeCompare(a.directive?.createdAt ?? ''))[0];
  const activeTask = responsible.find((task) => task.id === taskAction?.taskId);
  const closeTask = () => setTaskAction(null);

  return (
    <AppShell>
      <PageHeader eyebrow={`Điều hành công trình · ${formatDateVN(today)}`}
        title={isAdmin ? 'Trung tâm điều hành' : isLeader ? 'Theo dõi công trình' : 'Bàn làm việc hiện trường'}
        description={`${currentUser.name} · ${visible.length} gói thầu trong phạm vi của bạn`}>
        {isAdmin ? <Link href="/tasks/new" className="btn-primary"><Plus size={17} /> Giao việc</Link>
          : isLeader ? <Link href="/reports" className="btn-primary"><ClipboardCheck size={17} /> Mở báo cáo</Link>
            : <Link href="/my-tasks" className="btn-primary"><HardHat size={17} /> Việc của tôi</Link>}
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard label="Gói thầu" value={visible.length} sub={`${visible.filter((project) => project.status === 'active').length} đang triển khai`} icon={<Building2 size={18} />} tone="indigo" />
        <StatCard label="Tiến độ tổng" value={`${progress}%`} sub={`Mốc theo thời gian: ${plan}%`} icon={<TrendingUp size={18} />} />
        {isLeader ? <>
          <StatCard label="Giá trị quản lý" value={formatCurrencyVN(totalValue)} icon={<Wallet size={18} />} tone="indigo" valueClassName="text-lg sm:text-xl" />
          <StatCard label="Đã thanh toán" value={formatCurrencyVN(paid)} icon={<Wallet size={18} />} valueClassName="text-lg sm:text-xl" />
        </> : <>
          <StatCard label="Cần xử lý quá hạn" value={overdue.length} sub="Mở danh sách quá hạn" icon={<Clock3 size={18} />} tone="rose" onClick={() => setQueue('overdue')} />
          <StatCard label="Chờ nghiệm thu" value={review.length} sub={isAdmin ? 'Mở hàng đợi nghiệm thu' : 'Báo cáo bạn đã gửi'} icon={<ClipboardCheck size={18} />} tone="gold" onClick={() => setQueue('review')} />
        </>}
      </div>

      <div className="mt-5 grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        {!isLeader && (
          <SectionCard title={isAdmin ? 'Hàng đợi xử lý' : 'Việc cần làm'} subtitle="Sắp theo hạn gần nhất" pad={false}>
            <div className="flex flex-wrap gap-2 border-b border-line px-4 pb-3 dark:border-night-line sm:px-5" aria-label="Lọc hàng đợi">
              <QueueButton selected={queue === 'review'} onClick={() => setQueue('review')}>Chờ duyệt · {review.length}</QueueButton>
              <QueueButton selected={queue === 'overdue'} onClick={() => setQueue('overdue')}>Quá hạn · {overdue.length}</QueueButton>
              <QueueButton selected={queue === 'active'} onClick={() => setQueue('active')}>Đang mở · {open.length}</QueueButton>
            </div>
            {queueTasks.length === 0 ? <EmptyState icon={<ClipboardCheck size={22} />} title="Không có nhiệm vụ trong nhóm này" /> : (
              <ul className="divide-y divide-line dark:divide-night-line">
                {queueTasks.slice(0, 6).map((task) => (
                  <li key={task.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
                    <div className="min-w-0 grow basis-52">
                      <Link href={taskLink(task)} className="font-semibold leading-6 text-ink hover:underline dark:text-white">{task.title}</Link>
                      <p className="text-xs leading-5 text-ink-soft dark:text-slate-300">{projectById.get(task.projectId)?.code} · {isAdmin ? `${people.get(task.assigneeId) ?? 'Chưa rõ người phụ trách'} · ` : ''}{formatDateVN(task.dueDate)} · {TASK_STATUS_CONFIG[task.status].label}</p>
                    </div>
                    {queue === 'review' && isAdmin && <button type="button" className="btn-ghost" onClick={() => setTaskAction({ taskId: task.id, mode: 'review' })}>Xem để duyệt</button>}
                    {queue !== 'review' && !isAdmin && <button type="button" className="btn-ghost" onClick={() => setTaskAction({ taskId: task.id, mode: 'update' })}>Báo cáo</button>}
                    {(queue === 'review' ? !isAdmin : isAdmin) && <Link href={taskLink(task)} className="btn-quiet">Mở việc <ArrowRight size={15} /></Link>}
                  </li>
                ))}
              </ul>
            )}
            {queueTasks.length > 6 && <div className="border-t border-line px-4 py-2 dark:border-night-line"><Link className="btn-quiet" href={isAdmin ? '/work-queue' : '/my-tasks'}>Mở danh sách nhiệm vụ <ArrowRight size={15} /></Link></div>}
          </SectionCard>
        )}

        {isLeader && <SectionCard title="Tiến độ theo gói" subtitle="Các gói có cảnh báo nghiêm trọng được xếp trước">
          {prioritized.length === 0 && <EmptyState title="Chưa có gói thầu trong phạm vi theo dõi" />}
          <ul className="divide-y divide-line dark:divide-night-line">
            {prioritized.map((project) => {
              const value = selectProjectProgress(slice, project.id);
              return <li key={project.id} className="py-3">
                <Link className="flex items-start justify-between gap-3 font-semibold hover:underline" href={`/projects/${project.id}`}><span>{project.code} · {project.name}</span><span className="font-tabular">{value}%</span></Link>
                <ProgressBar value={value} className="mt-2" />
              </li>;
            })}
          </ul>
        </SectionCard>}

        <div className="min-w-0 space-y-5">
          <SectionCard title="Cảnh báo công trình" subtitle={`${urgent.length} mức cao hoặc khẩn cấp`}>
            {alerts.length === 0 ? <EmptyState icon={<ShieldAlert size={22} />} title="Hiện chưa có cảnh báo" /> :
              <ul className="space-y-2">
                {alerts.slice(0, 5).map((alert) => (
                  <li key={alert.id}><Link href={alert.href} className="block rounded-lg border border-line p-3 text-sm leading-5 hover:bg-cream-deep dark:border-night-line dark:hover:bg-slate-800">
                    <StatusBadge tone={alert.severity === 'critical' || alert.severity === 'high' ? 'rose' : 'gold'}>{alert.projectCode}</StatusBadge>
                    <span className="mt-1 block">{alert.text}</span>
                  </Link></li>
                ))}
              </ul>}
          </SectionCard>
          {latestDirective?.directive && <SectionCard title="Chỉ đạo mới nhất" subtitle={latestDirective.directive.authorName}>
            <p className="text-sm leading-6">{latestDirective.directive.content}</p>
            <Link className="btn-quiet mt-2" href={`/projects/${latestDirective.id}`}>Mở {latestDirective.code} <ArrowRight size={15} /></Link>
          </SectionCard>}
        </div>
      </div>

      {!isLeader && <div className="mt-5">
        <SectionCard title="Gói thầu cần theo dõi" action={<Link href="/projects" className="btn-ghost">Danh mục gói thầu <ArrowRight size={16} /></Link>}>
          {prioritized.length === 0 ? <EmptyState title="Chưa có gói thầu" /> : <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {prioritized.slice(0, 6).map((project) => {
              const value = selectProjectProgress(slice, project.id);
              return <li key={project.id}>
                <Link href={`/projects/${project.id}`} className="block h-full rounded-xl border border-line p-4 hover:bg-cream dark:border-night-line dark:hover:bg-slate-800">
                  <div className="flex justify-between gap-2 text-xs"><span className="font-semibold text-ink-soft dark:text-slate-300">{project.code}</span><span className="font-semibold font-tabular">{value}%</span></div>
                  <p className="mb-2 mt-1 text-sm font-semibold leading-5">{project.name}</p>
                  <ProgressBar value={value} />
                </Link>
              </li>;
            })}
          </ul>}
        </SectionCard>
      </div>}

      {visible.length > 0 && <div className="mt-5">
        <SectionCard title="Tiến độ nghiệm thu" subtitle="So với mốc theo thời gian trong 4 tháng gần nhất">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {trend.map(({ label, accepted, planned }) => <div key={label} className="rounded-lg border border-line p-3 dark:border-night-line">
              <p className="mb-2 text-sm font-semibold">{label}</p>
              <dl className="space-y-2.5 text-xs">
                <div><div className="flex justify-between gap-2"><dt>Đã nghiệm thu</dt><dd>{accepted}%</dd></div><ProgressBar value={accepted} className="mt-1" /></div>
                <div><div className="flex justify-between gap-2"><dt>Mốc thời gian</dt><dd>{planned}%</dd></div><ProgressBar value={planned} tone="navy" className="mt-1" /></div>
              </dl>
            </div>)}
          </div>
        </SectionCard>
      </div>}

      {isAdmin && activeTask?.status === 'submitted' && taskAction?.mode === 'review' && <TaskApprovalModal key={activeTask.id} task={activeTask} onClose={closeTask} />}
      {!isAdmin && !isLeader && activeTask && taskAction?.mode === 'update' && <TaskUpdateModal key={activeTask.id} task={activeTask} onClose={closeTask} />}
    </AppShell>
  );
}
