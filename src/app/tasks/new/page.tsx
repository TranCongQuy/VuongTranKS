'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { AppShell } from '@/components/layout/AppShell';
import { PageHeader } from '@/components/ui/PageHeader';
import { EmptyState, SectionCard } from '@/components/ui/cards';
import { workspaceCommand } from '@/lib/workspace-client';
import { useConstructionStore } from '@/lib/store';
import type { TaskPriority } from '@/lib/types';
import { formatDateVN } from '@/lib/utils';

function localDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export default function NewTaskPage() {
  const router = useRouter();
  const params = useSearchParams();
  const role = useConstructionStore((state) => state.currentUser.role);
  const projects = useConstructionStore((state) => state.projects);
  const users = useConstructionStore((state) => state.users);
  const addTask = workspaceCommand('addTask');
  const [projectId, setProjectId] = useState(params.get('projectId') ?? '');
  const [assigneeId, setAssigneeId] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [startDate, setStartDate] = useState(() => localDate(new Date()));
  const [dueDate, setDueDate] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  if (role !== 'admin') return <AppShell><EmptyState title="Chỉ chủ trì có thể giao việc"><Link href="/" className="btn-ghost">Về tổng quan</Link></EmptyState></AppShell>;

  const available = projects.filter((project) => !project.isDeleted);
  const project = available.find((item) => item.id === projectId);
  const members = users.filter((user) => user.role === 'assignee' && user.isActive && project?.memberIds.includes(user.id));
  const assignee = members.find((user) => user.id === assigneeId);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!project || !assignee || !title.trim() || !startDate || !dueDate) {
      setError('Chọn gói thầu, người phụ trách và điền tên nhiệm vụ cùng thời hạn.');
      return;
    }
    if (dueDate < startDate) {
      setError('Hạn hoàn thành phải từ ngày bắt đầu trở đi.');
      return;
    }
    if (saving) return;
    setSaving(true);
    const id = await addTask({ projectId: project.id, assigneeId: assignee.id, title, description, priority, startDate, dueDate, status: 'todo', progress: 0 });
    setSaving(false);
    if (!id) return;
    toast.success(`Đã giao việc cho ${assignee.name}`);
    router.push(`/projects/${project.id}?tab=tasks&taskId=${id}`);
  }

  return <AppShell>
    <PageHeader eyebrow="Quản lý công việc" title="Giao nhiệm vụ" description="Chọn đúng gói thầu và người phụ trách trước khi giao.">
      <Link href={project ? `/projects/${project.id}?tab=tasks` : '/work-queue'} className="btn-ghost"><ArrowLeft size={16} /> Quay lại</Link>
    </PageHeader>
    <form className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_300px]" onSubmit={submit} onChange={() => { if (error) setError(''); }}>
      <div className="space-y-5">
        <SectionCard title="Gói thầu và nội dung">
          <div className="grid gap-4">
            <label><span className="lbl">Gói thầu</span><select className="input" aria-label="Gói thầu" required value={project?.id ?? ''} onChange={(event) => { setProjectId(event.target.value); setAssigneeId(''); }}>
              <option value="">Chọn gói thầu</option>{available.map((item) => <option key={item.id} value={item.id}>{item.code} · {item.name}</option>)}
            </select></label>
            <label><span className="lbl">Tên nhiệm vụ</span><input className="input" required value={title} onChange={(event) => setTitle(event.target.value)} maxLength={200} placeholder="Ví dụ: Kiểm tra khối lượng cửa tầng 1" /></label>
            <label><span className="lbl">Yêu cầu và minh chứng cần nộp</span><textarea className="input resize-y" rows={4} value={description} onChange={(event) => setDescription(event.target.value)} maxLength={2000} /></label>
          </div>
        </SectionCard>
        <SectionCard title="Người phụ trách và thời hạn">
          <div className="grid gap-4 sm:grid-cols-2">
            <label><span className="lbl">Người phụ trách</span><select className="input" aria-label="Người phụ trách" required value={assignee?.id ?? ''} disabled={!members.length} onChange={(event) => setAssigneeId(event.target.value)}>
              <option value="">Chọn người phụ trách</option>{members.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select></label>
            <label><span className="lbl">Mức ưu tiên</span><select className="input" value={priority} onChange={(event) => setPriority(event.target.value as TaskPriority)}>
              <option value="low">Thấp</option><option value="medium">Bình thường</option><option value="high">Cao</option><option value="urgent">Khẩn cấp</option>
            </select></label>
            {project && !members.length && <p className="text-sm text-amber-800 dark:text-amber-300 sm:col-span-2">Chưa có giám sát đang hoạt động trong gói này. <Link href={`/projects/${project.id}#project-members`} className="underline">Mở gói thầu để thêm thành viên</Link>.</p>}
            <label><span className="lbl">Bắt đầu</span><input className="input" type="date" required value={startDate} onChange={(event) => setStartDate(event.target.value)} /></label>
            <label><span className="lbl">Hạn hoàn thành</span><input className="input" type="date" required min={startDate || undefined} value={dueDate} onChange={(event) => setDueDate(event.target.value)} /></label>
          </div>
        </SectionCard>
      </div>
      <aside className="xl:sticky xl:top-4 xl:self-start">
        <SectionCard title="Xem lại trước khi giao">
          <dl className="space-y-3 text-sm">
            <div><dt className="lbl">Gói thầu</dt><dd>{project?.name ?? 'Chưa chọn'}</dd></div>
            <div><dt className="lbl">Người nhận</dt><dd>{assignee?.name ?? 'Chưa chọn'}</dd></div>
            <div><dt className="lbl">Hạn hoàn thành</dt><dd>{formatDateVN(dueDate)}</dd></div>
          </dl>
          {error && <p role="alert" className="mt-3 text-sm text-rose-700 dark:text-rose-300">{error}</p>}
          <button type="submit" disabled={saving || !project || !members.length} className="btn-primary mt-5 w-full"><Plus size={17} /> Giao nhiệm vụ</button>
        </SectionCard>
      </aside>
    </form>
  </AppShell>;
}
