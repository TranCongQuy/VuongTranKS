'use client';

import { toast } from 'sonner';
import { useConstructionStore } from './store';
import { supabase } from './supabase';
import { sharedWorkspace } from './workspace-mode';
import { applyCommand, type Args, type Command, type visibleWorkspace } from './workspace-domain';

let revision = -1;
let identity = '';
let renewed = 0;
type Snapshot = { state?: ReturnType<typeof visibleWorkspace>; revision: number; result?: string | boolean };
export function clearWorkspace() {
  identity = '';
  revision = -1;
  renewed = 0;
  useConstructionStore.setState({ isAuthenticated: false, users: [], projects: [], tasks: [], taskUpdates: [],
    messages: [], notifications: [], attachments: [], auditLogs: [] });
}
class RequestError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}
export async function workspaceRequest<T>(body?: object, query = ''): Promise<T> {
  const session = (await supabase?.auth.getSession())?.data.session;
  if (!session) throw new RequestError(401, 'Vui lòng đăng nhập.');
  const res = await fetch('/api/workspace' + query, { method: body ? 'POST' : 'GET', cache: 'no-store',
    headers: { Authorization: 'Bearer ' + session.access_token, 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body) });
  const data = await res.json();
  if (!res.ok) throw new RequestError(res.status, data.error || 'Không kết nối được máy chủ.');
  return data;
}
function receive(snap: Snapshot, subject: string) {
  if (!subject || subject !== identity || !snap.state || snap.revision < revision) return;
  revision = snap.revision;
  renewed = Date.now();
  useConstructionStore.setState({ ...snap.state, isAuthenticated: true });
}
export async function refreshWorkspace(force = false) {
  const session = (await supabase?.auth.getSession())?.data.session;
  if (!session) { clearWorkspace(); return; }
  if (identity !== session.user.id) { clearWorkspace(); identity = session.user.id; }
  const subject = identity;
  const query = !force && Date.now() - renewed < 600000 ? '?revision=' + revision : '';
  try { receive(await workspaceRequest<Snapshot>(undefined, query), subject); }
  catch (err) {
    if (err instanceof RequestError && [401, 403].includes(err.status) && identity === subject) clearWorkspace();
    throw err;
  }
}

// Resolve only after the server has committed. Returning undefined leaves the form open.
export function workspaceCommand<K extends Command>(action: K) {
  return async (...args: Args<K>): Promise<string | true | undefined> => {
    try {
      if (!sharedWorkspace) return applyCommand(useConstructionStore.getState(), action, args) as string | true;
      const subject = identity;
      if (!subject || revision < 0) throw new Error('Phiên làm việc chưa sẵn sàng.');
      const body = { action, args, revision, requestId: crypto.randomUUID() };
      let snap: Snapshot;
      try { snap = await workspaceRequest<Snapshot>(body); }
      catch (err) {
        if (err instanceof RequestError && err.status < 500) throw err;
        snap = await workspaceRequest<Snapshot>(body);
      }
      receive(snap, subject);
      return snap.result as string | true;
    } catch (err) {
      if (err instanceof RequestError && [401, 403, 409].includes(err.status)) await refreshWorkspace(true).catch(() => {});
      toast.error(err instanceof Error ? err.message : 'Không lưu được thay đổi.');
      return undefined;
    }
  };
}
