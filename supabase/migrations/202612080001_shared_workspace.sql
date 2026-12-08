-- Shared business state is accessible only to the authenticated Next.js backend.
create table if not exists public.pxu_workspace (
  id smallint primary key check (id = 1),
  revision bigint not null default 0,
  data jsonb not null,
  receipts jsonb not null default '[]'::jsonb
);
alter table public.pxu_workspace enable row level security;
revoke all on public.pxu_workspace from public, anon, authenticated;
grant select, insert, update on public.pxu_workspace to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('pxu-evidence', 'pxu-evidence', false, 52428800,
  array['image/jpeg','image/png','image/webp','application/pdf','video/mp4','video/quicktime','video/webm'])
on conflict (id) do update set public = false,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Retire the open demo policies if the original schema was installed.
-- Match only the named policies shipped by this repository.
do $$
declare p record;
begin
  for p in select tablename, policyname from pg_policies
    where schemaname = 'public' and (tablename, policyname) in (
      ('projects','Cho phép đọc toàn bộ dữ liệu dự án'), ('projects','Cho phép cập nhật dự án'),
      ('contracts','Cho phép đọc hợp đồng'), ('contracts','Cho phép chỉnh sửa hợp đồng'),
      ('tasks','Cho phép đọc task'), ('tasks','Cho phép chỉnh sửa task'),
      ('task_incidents','Cho phép đọc sự cố'), ('task_incidents','Cho phép chỉnh sửa sự cố'),
      ('payment_milestones','Cho phép đọc đợt thanh toán'), ('payment_milestones','Cho phép chỉnh sửa đợt thanh toán'),
      ('audit_logs','Cho phép đọc audit log'), ('audit_logs','Cho phép thêm audit log'))
  loop
    execute format('drop policy %I on public.%I', p.policyname, p.tablename);
  end loop;
end $$;
