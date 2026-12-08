import test from 'node:test';
import assert from 'node:assert/strict';
import { GET, POST } from '../src/app/api/workspace/route';
import { selectProjectAcceptedProgress } from '../src/lib/selectors';
import type { visibleWorkspace, Workspace } from '../src/lib/workspace-domain';

type View = ReturnType<typeof visibleWorkspace>;
type Reply = { state: View; revision: number; result: string; id: string; path: string; token: string; error: string };
const admin = 'usr-admin', engineer = 'usr-assignee', leader = 'usr-leader-1', other = 'usr-leader-2';

test('assignment, evidence, return, resubmission and acceptance across independent sessions', async t => {
  // Exercise the actual API handlers and Supabase JS client. Only the external service is simulated.
  const previousUrl = process.env.NEXT_PUBLIC_SUPABASE_URL, previousKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'http://127.0.0.1:54321';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'local-fixture-service-key';
  t.after(() => {
    if (previousUrl) process.env.NEXT_PUBLIC_SUPABASE_URL = previousUrl; else delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    if (previousKey) process.env.SUPABASE_SERVICE_ROLE_KEY = previousKey; else delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  });
  let row: { revision: number; data: Workspace; receipts: unknown[] } | undefined;
  const stored = new Set<string>();
  t.mock.method(globalThis, 'fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
    const req = new Request(input, init);
    const url = new URL(req.url);
    assert.equal(url.origin, 'http://127.0.0.1:54321');
    const path = url.pathname;
    if (path === '/auth/v1/user') {
      const id = req.headers.get('authorization')?.replace('Bearer ', '');
      return Response.json({ id: 'auth-' + id, app_metadata: { pxu_user_id: id }, aud: 'authenticated' });
    }
    if (path === '/rest/v1/pxu_workspace') {
      if (req.method === 'POST') { row = { revision: 0, receipts: [], ...await req.json() }; return new Response(null, { status: 201 }); }
      if (req.method === 'PATCH') {
        const delta = await req.json();
        if (!row || url.searchParams.get('revision') !== 'eq.' + row.revision) return Response.json([]);
        row = { ...row, ...delta }; return Response.json([{ revision: row!.revision }]);
      }
      return Response.json(row ? [row] : []);
    }
    if (path.includes('/object/upload/sign/')) return Response.json({ url: path + '?token=upload-test' });
    if (path.includes('/object/info/')) {
      const file = path.split('/pxu-evidence/')[1];
      return stored.has(file) ? Response.json({ size: 4500, content_type: 'image/jpeg' }) :
        Response.json({ message: 'missing' }, { status: 404 });
    }
    if (path.endsWith('/object/sign/pxu-evidence')) {
      const { paths } = await req.json();
      return Response.json(paths.map((p: string) => ({ path: p, signedURL: '/object/sign/' + p + '?token=read-test' })));
    }
    throw new Error('Unexpected service path ' + path);
  });

  async function request(user: string, body?: object) {
    const req = new Request('http://localhost/api/workspace', { method: body ? 'POST' : 'GET',
      headers: user ? { authorization: 'Bearer ' + user } : {}, body: body && JSON.stringify(body) });
    const response = await (body ? POST : GET)(req);
    return { status: response.status, json: await response.json() as Reply };
  }
  let version = 0;
  async function act(user: string, action: string, args: unknown[], status = 200) {
    if (action === 'approveTask' || action === 'returnTask') args = [...args, row?.data.tasks.find(task => task.id === args[0])?.updatedAt];
    const res = await request(user, { action, args, revision: version, requestId: crypto.randomUUID() });
    assert.equal(res.status, status, action + ' ' + JSON.stringify(res.json.error ?? ''));
    if (res.status === 200) version = res.json.revision;
    return res.json;
  }
  assert.equal((await request('')).status, 401);
  assert.equal((await request('unmapped')).status, 403);
  const start = await request(admin);
  assert.equal(start.status, 200);
  const project = start.json.state.projects[0];
  await act(admin, 'updateProject', [project.id, { memberIds: [engineer], leaderIds: [leader] }]);
  const assignment = { projectId: project.id, assigneeId: engineer, title: 'Kiểm tra cửa tầng 1', description: 'Ảnh sau sửa',
    priority: 'high', startDate: '2026-12-08', dueDate: '2026-12-10' };
  await act(leader, 'addTask', [assignment], 400);
  const assigned = await act(admin, 'addTask', [assignment]);
  const id = assigned.result;
  const field = (await request(engineer)).json.state;
  assert.ok(field.notifications.some(n => n.link?.includes(id)));
  assert.equal(field.tasks.find(task => task.id === id)?.status, 'todo');
  await act(admin, 'approveTask', [id], 400);
  await act(admin, 'moveTaskStatus', [id, 'approved'], 400);
  await act(engineer, 'moveTaskStatus', [id, 'submitted'], 400);
  await act(leader, 'report', [id, { progress: 100, note: 'test' }], 403);
  await act(engineer, 'report', [id, { progress: 30, note: 'Đã đo cửa' }]);
  const prep = await request(engineer, { action: 'prepareUpload', taskId: id, mime: 'image/jpeg', size: 4500 });
  assert.equal(prep.status, 200);
  const file = { id: prep.json.id, storagePath: prep.json.path, name: 'cua.jpg' };
  assert.equal((await request(leader, { action: 'prepareUpload', taskId: id, mime: 'image/jpeg', size: 4500 })).status, 403);
  const report = { note: 'Đã lắp xong', progress: 100, attachments: [file] };
  await act(engineer, 'report', [id, report], 400);
  stored.add(file.storagePath);
  const submitted = await act(engineer, 'report', [id, report]);
  assert.equal(submitted.state.tasks.find(task => task.id === id)?.status, 'submitted');
  const review = (await request(admin)).json.state;
  assert.match(review.attachments[0].url, /read-test/);
  assert.equal(selectProjectAcceptedProgress(review, project.id, new Date()), 0);
  await act(admin, 'returnTask', [id, 'Bổ sung kết quả đo']);
  const returned = (await request(engineer)).json.state.tasks.find(task => task.id === id);
  assert.equal(returned?.returnReason, 'Bổ sung kết quả đo');
  await act(admin, 'approveTask', [id], 400);
  await act(engineer, 'report', [id, { progress: 100, note: 'Đã bổ sung kết quả đo' }]);
  const requestId = crypto.randomUUID();
  assert.equal((await request(admin, { action: 'approveTask', args: [id, 'old-report'], revision: version, requestId: crypto.randomUUID() })).status, 409);
  const body = { action: 'approveTask', args: [id, row?.data.tasks.find(task => task.id === id)?.updatedAt], revision: version, requestId };
  const [one, two] = await Promise.all([request(admin, body), request(admin, { ...body, requestId: crypto.randomUUID() })]);
  assert.deepEqual([one.status, two.status].sort(), [200, 409]);
  const winner = one.status === 200 ? one : two;
  version = winner.json.revision;
  if (one.status === 200) assert.equal((await request(admin, body)).json.revision, version);
  const accepted = (await request(leader)).json.state;
  assert.equal(accepted.tasks.find(task => task.id === id)?.approvedBy, admin);
  assert.equal(accepted.attachments[0].type, 'image');
  assert.equal(selectProjectAcceptedProgress(accepted, project.id, new Date()), 100);
  assert.equal(accepted.auditLogs.length, 0);
  const unassigned = (await request(other)).json.state;
  assert.ok(!unassigned.tasks.some(task => task.id === id));
  assert.ok(!unassigned.attachments.some(a => a.id === file.id));
  await act(engineer, 'report', [id, { progress: 40, note: 'Báo cáo trễ' }], 403);
  await act(admin, 'approveTask', [id], 400);
  const final = (await request(admin)).json.state;
  assert.equal(final.auditLogs.filter(log => log.action === 'Duyệt nghiệm thu').length, 1);
  assert.equal(final.taskUpdates.filter(u => u.taskId === id).length, 3);
});
