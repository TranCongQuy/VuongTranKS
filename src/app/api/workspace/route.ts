import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { applyCommand, commands, isOwnEvidence, mayReport, newWorkspace, openWorkspace, visibleWorkspace, workspaceData, type ReportArgs, type Workspace } from '@/lib/workspace-domain';
import type { Attachment } from '@/lib/types';
import { evidenceBucket } from '@/lib/supabase';

const command = z.object({ action: z.enum(commands), args: z.array(z.unknown()).max(5), revision: z.number().int(), requestId: z.uuid() });
const formats = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov', 'application/pdf': 'pdf' } as const;
type Receipt = { actor: string; id: string; result: unknown };
type Row = { data: Workspace; revision: number; receipts: Receipt[] };
class Failure extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}
function serverClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Failure(503, 'Thiếu cấu hình máy chủ Supabase.');
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
}
async function context(request: Request) {
  const token = request.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1];
  if (!token) throw new Failure(401, 'Vui lòng đăng nhập.');
  const db = serverClient();
  const { data, error } = await db.auth.getUser(token);
  if (error && (error.status ?? 500) >= 500) throw new Failure(503, 'Không kết nối được dịch vụ xác thực.');
  if (error || !data.user) throw new Failure(401, 'Phiên đăng nhập đã hết hạn.');
  const actor = data.user.app_metadata.pxu_user_id;
  if (typeof actor !== 'string' || !actor) throw new Failure(403, 'Tài khoản chưa được liên kết với hồ sơ PXU.');
  const table = db.from('pxu_workspace');
  const read = () => table.select('data,revision,receipts').eq('id', 1).maybeSingle<Row>();
  let row = await read();
  if (!row.error && !row.data) {
    const initial = newWorkspace();
    if (!initial.users.some(user => user.id === actor && user.role === 'admin')) throw new Failure(403, 'Chủ trì cần khởi tạo không gian trước.');
    const inserted = await table.insert({ id: 1, data: initial });
    if (inserted.error && inserted.error.code !== '23505') throw new Failure(503, 'Không khởi tạo được dữ liệu chung.');
    row = await read();
  }
  if (row.error || !row.data) throw new Failure(503, 'Không đọc được bảng pxu_workspace. Kiểm tra kết nối và migration.');
  if (!row.data.data.users.some(p => p.id === actor && p.isActive)) throw new Failure(403, 'Hồ sơ đã khóa hoặc không tồn tại.');
  return { db, table, actor, row: row.data, store: openWorkspace(row.data.data, actor) };
}
type Context = Awaited<ReturnType<typeof context>>;
const json = (value: unknown, status = 200) => Response.json(value, { status, headers: { 'Cache-Control': 'private, no-store' } });
async function snapshot(ctx: Context, revision: number, result?: unknown) {
  const state = visibleWorkspace(ctx.store.getState());
  const paths = [...new Set(state.attachments.flatMap(a => a.storagePath ? [a.storagePath] : []))];
  if (paths.length) {
    const { data, error } = await ctx.db.storage.from(evidenceBucket).createSignedUrls(paths, 900);
    if (error) throw new Failure(503, 'Không thể mở kho minh chứng.');
    const urls = new Map(data?.map(item => [item.path, item.signedUrl]));
    const sign = (file: Attachment) => file.storagePath ? { ...file, url: urls.get(file.storagePath) || '' } : file;
    state.attachments = state.attachments.map(sign);
    state.taskUpdates = state.taskUpdates.map(update => ({ ...update, attachments: update.attachments.map(sign) }));
  }
  return json({ state, revision, result });
}
function failed(error: unknown) {
  return error instanceof Failure ? json({ error: error.message }, error.status) :
    json({ error: 'Dịch vụ chưa phản hồi. Vui lòng thử lại.' }, 503);
}
export async function GET(request: Request) {
  try {
    const ctx = await context(request);
    if (new URL(request.url).searchParams.get('revision') === String(ctx.row.revision)) return json({ revision: ctx.row.revision });
    return await snapshot(ctx, ctx.row.revision);
  } catch (error) { return failed(error); }
}

export async function POST(request: Request) {
  try {
    const ctx = await context(request);
    const body = await request.json().catch(() => null);
    if (body?.action === 'prepareUpload') {
      if (!mayReport(ctx.store.getState(), body.taskId)) throw new Failure(403, 'Bạn không có quyền tải minh chứng cho việc này.');
      const ext = Object.hasOwn(formats, body.mime) && formats[body.mime as keyof typeof formats];
      if (!ext || !Number.isInteger(body.size) || body.size < 1 || body.size > 52428800) throw new Failure(400, 'Định dạng hoặc kích thước tệp không hợp lệ.');
      const id = crypto.randomUUID();
      const path = [ctx.actor, body.taskId, id + '.' + ext].join('/');
      const { data, error } = await ctx.db.storage.from(evidenceBucket).createSignedUploadUrl(path);
      if (error) throw new Failure(503, 'Không tạo được đường dẫn tải tệp.');
      return json({ id, path, token: data.token });
    }
    const parsed = command.safeParse(body);
    if (!parsed.success) throw new Failure(400, 'Yêu cầu không hợp lệ.');
    const { action, args, revision, requestId } = parsed.data;
    const receipt = ctx.row.receipts.find(item => item.actor === ctx.actor && item.id === requestId);
    if (receipt) return await snapshot(ctx, ctx.row.revision, receipt.result);
    if (revision !== ctx.row.revision) throw new Failure(409, 'Dữ liệu đã thay đổi. Xem lại và gửi lần nữa.');
    if (action === 'approveTask' || action === 'returnTask') {
      const reviewedAt = args[action === 'approveTask' ? 1 : 2];
      const task = ctx.store.getState().tasks.find(item => item.id === args[0]);
      if (!task || task.updatedAt !== reviewedAt) throw new Failure(409, 'Hồ sơ đã thay đổi. Đóng và mở lại báo cáo để xem bản mới.');
    }
    if (action === 'report') {
      const [taskId, report] = args as ReportArgs;
      if (!mayReport(ctx.store.getState(), taskId)) throw new Failure(403, 'Nhiệm vụ không còn nhận báo cáo.');
      const files = report?.attachments ?? [];
      if (!Array.isArray(files) || files.length > 20) throw new Failure(400, 'Tối đa 20 minh chứng mỗi báo cáo.');
      const normalized: Attachment[] = [];
      for (const file of files) {
        if (!file || !isOwnEvidence(file, ctx.actor, taskId) || normalized.some(a => a.id === file.id) ||
          ctx.row.data.attachments.some(a => a.id === file.id)) throw new Failure(400, 'Minh chứng không hợp lệ.');
        const { data, error } = await ctx.db.storage.from(evidenceBucket).info(file.storagePath!);
        if (error || !data?.size || data.size > 52428800) throw new Failure(400, 'Tệp chưa tải lên thành công.');
        const type = data.contentType?.startsWith('image/') ? 'image' : data.contentType?.startsWith('video/') ? 'video' : 'document';
        normalized.push({ id: file.id, storagePath: file.storagePath, url: '', type, name: String(file.name).slice(0,120),
          size: data.size, duration: type === 'video' && Number.isFinite(file.duration) ? file.duration : undefined, taskId, projectId: ctx.store.getState().tasks.find(t => t.id === taskId)!.projectId,
          uploadedBy: ctx.actor, createdAt: new Date().toISOString() });
      }
      report.attachments = normalized;
    }
    let result: unknown;
    try { result = applyCommand(ctx.store.getState(), action, args); }
    catch (error) { throw new Failure(400, error instanceof Error ? error.message : 'Thao tác không hợp lệ.'); }
    const next = revision + 1;
    const receipts = [{ actor: ctx.actor, id: requestId, result }, ...ctx.row.receipts].slice(0, 256);
    const saved = await ctx.table.update({ data: workspaceData(ctx.store.getState()), revision: next, receipts })
      .eq('id', 1).eq('revision', revision).select('revision').maybeSingle();
    if (saved.error) throw new Failure(503, 'Không lưu được dữ liệu chung.');
    if (!saved.data) throw new Failure(409, 'Một người khác vừa cập nhật. Vui lòng xem lại.');
    return await snapshot(ctx, next, result);
  } catch (error) { return failed(error); }
}
