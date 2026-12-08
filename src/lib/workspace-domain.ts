import { createStore } from 'zustand/vanilla';
import { createConstructionState, type ConstructionStoreState as State } from './store';
import type { Attachment, User } from './types';

export const commands = [
  'addProject', 'updateProject', 'deleteProject', 'toggleLeaderAccess', 'addLeaderDirective',
  'evaluateProject', 'updateProjectWorkflowStep', 'toggleProjectChecklistTask', 'updateUserStatus',
  'addUser', 'updateUser', 'addTask', 'deleteTask', 'report', 'approveTask', 'returnTask', 'moveTaskStatus',
  'toggleSubtask', 'updateIncidentStatus', 'addPaymentMilestone', 'markMilestonePaid',
  'sendMessage', 'markNotificationAsRead', 'markAllNotificationsAsRead',
] as const;
export type Command = typeof commands[number];
export type ReportArgs = [...Parameters<State['updateTaskProgress']>, Parameters<State['addIncident']>[1]?];
export type Args<K extends Command> = K extends 'report' ? ReportArgs : K extends keyof State ?
  State[K] extends (...args: infer A) => unknown ? A : never : never;
const keys = ['users', 'projects', 'tasks', 'attachments', 'taskUpdates', 'notifications', 'messages', 'auditLogs'] as const;
export type Workspace = Pick<State, typeof keys[number]>;
export function workspaceData(state: State): Workspace {
  return Object.fromEntries(keys.map(key => [key, state[key]])) as Workspace;
}

export function openWorkspace(data: Workspace, userId: string) {
  const currentUser = data.users.find(person => person.id === userId && person.isActive);
  if (!currentUser) throw new Error('Tài khoản chưa được cấp quyền hoặc đã khóa.');
  const store = createStore(createConstructionState);
  store.setState({ ...data, currentUser, isAuthenticated: true });
  return store;
}

export function newWorkspace(): Workspace {
  const { users, projects } = createStore(createConstructionState).getState();
  return { users, projects, tasks: [], attachments: [], taskUpdates: [], notifications: [], messages: [], auditLogs: [] };
}

function directPeer(users: User[], userId: string, channel: string) {
  return users.find(person => person.id !== userId && channel === 'direct-' + [userId, person.id].sort().join('-'));
}

export function visibleWorkspace(state: State) {
  const user = state.currentUser;
  const projects = state.getVisibleProjects();
  const projectIds = new Set(projects.map(p => p.id));
  const tasks = state.tasks.filter(t => !t.isDeleted && projectIds.has(t.projectId));
  const taskIds = new Set(tasks.map(t => t.id));
  const people = new Set([user.id, ...projects.flatMap(p => [p.managerId, ...p.memberIds, ...p.leaderIds])]);
  const users = state.users.filter(p => user.role === 'admin' || people.has(p.id) || p.role === 'admin');
  return {
    currentUser: user, users, projects, tasks,
    taskUpdates: state.taskUpdates.filter(u => taskIds.has(u.taskId)),
    attachments: state.attachments.filter(a => a.projectId && projectIds.has(a.projectId)),
    notifications: state.notifications.filter(n => {
      if (n.userId !== user.id) return false;
      const project = n.link?.match(/^\/projects\/([^?#/]+)/);
      if (project) return projectIds.has(project[1]);
      const task = n.link?.match(/[?&]taskId=([^&#]+)/);
      return !task || taskIds.has(task[1]);
    }),
    messages: state.messages.filter(m => projectIds.has(m.projectId) || directPeer(users, user.id, m.projectId)),
    auditLogs: user.role === 'admin' ? state.auditLogs : [],
  };
}

export function mayReport(state: State, taskId: string) {
  const task = state.tasks.find(t => t.id === taskId && !t.isDeleted);
  return Boolean(task && task.assigneeId === state.currentUser.id && state.currentUser.role === 'assignee' &&
    state.canUserAccessProject(state.currentUser.id, task.projectId) && !['submitted', 'approved'].includes(task.status));
}

export function applyCommand(state: State, action: Command, args: unknown[]) {
  const actor = state.currentUser;
  const id = String(args[0] ?? '');
  const admin = actor.role === 'admin';
  const projectAccess = state.canUserAccessProject(actor.id, id);
  const denied = () => { throw new Error('Thao tác không hợp lệ với tài khoản hoặc trạng thái hiện tại.'); };
  switch (action) {
    case 'report': {
      if (!mayReport(state, id)) return denied();
      const [, report, incident] = args as ReportArgs;
      if (!report || typeof report.note !== 'string') return denied();
      state.updateTaskProgress(id, report);
      if (incident) state.addIncident(id, { ...incident, status: 'open', reportedBy: actor.name });
      return true;
    }
    case 'moveTaskStatus':
      if (!mayReport(state, id)) return denied();
      break;
    case 'toggleSubtask':
      if (!admin && !mayReport(state, id)) return denied();
      break;
    case 'deleteTask':
      if (!admin || state.tasks.find(t => t.id === id)?.status === 'approved') return denied();
      break;
    case 'updateIncidentStatus': {
      const task = state.tasks.find(t => t.id === id && !t.isDeleted);
      if (!task || (!admin && (actor.role !== 'assignee' || task.assigneeId !== actor.id || !state.canUserAccessProject(actor.id, task.projectId)))) return denied();
      break;
    }
    case 'toggleProjectChecklistTask':
      if (!projectAccess || actor.role === 'leader') return denied();
      break;
    case 'evaluateProject':
    case 'addLeaderDirective':
      if (!projectAccess || (!admin && actor.role !== 'leader')) return denied();
      break;
    case 'sendMessage': {
      const peer = directPeer(state.users, actor.id, id);
      if (!projectAccess && !(peer?.isActive && (admin || peer.role === 'admin'))) return denied();
      break;
    }
    case 'markNotificationAsRead':
      if (!state.notifications.some(n => n.id === id && n.userId === actor.id)) return denied();
      break;
    case 'markAllNotificationsAsRead':
      break;
    default:
      if (!admin) return denied();
  }
  // Only actions in the explicit list can reach the store.
  if (!commands.includes(action)) return denied();
  const run = state[action] as (...values: unknown[]) => unknown;
  const result = run(...args);
  if (result === false) return denied();
  return result ?? true;
}

export function isOwnEvidence(file: Attachment, userId: string, taskId: string) {
  const path = file.storagePath?.split('/');
  return path?.length === 3 && path[0] === userId && path[1] === taskId &&
    /^[0-9a-f-]{36}\.(jpg|png|webp|mp4|webm|mov|pdf)$/.test(path[2]) && file.id === path[2].split('.')[0];
}
