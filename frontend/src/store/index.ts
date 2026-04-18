import { create } from 'zustand';
import { fetchAPI } from '../lib/api';

interface User { id: string; email: string; name: string; avatar?: string; bio?: string; }

interface BoardSummary {
  id: string;
  title: string;
  description?: string;
  background?: string;
  lists?: any[];
  labels?: any[];
  members?: any[];
}

interface AuthState {
  user: User | null;
  token: string | null;
  setAuth: (user: User, token: string) => void;
  logout: () => void;
  loadFromStorage: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: null,
  setAuth: (user, token) => {
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(user));
    set({ user, token });
  },
  logout: () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    set({ user: null, token: null });
  },
  loadFromStorage: () => {
    const token = localStorage.getItem('token');
    const userStr = localStorage.getItem('user');
    if (token && userStr) {
      try { set({ user: JSON.parse(userStr), token }); } catch { /* ignore */ }
    }
  },
}));

interface UIState {
  sidebarOpen: boolean;
  sidebarCollapsed: boolean;
  toggleSidebar: () => void;
  toggleSidebarCollapse: () => void;
}

export const useUIStore = create<UIState>((set) => ({
  sidebarOpen: true,
  sidebarCollapsed: false,
  toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
  toggleSidebarCollapse: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
}));

export interface Workspace {
  id: string;
  name: string;
  description: string;
  color: string;
  icon: string;
  ownerId: string;
  role: string;
  createdAt: string;
  memberCount?: number;
  boardCount?: number;
}

export interface WorkspaceMember {
  id: string;
  userId: string;
  role: string;
  joinedAt: string;
  name: string;
  email: string;
  avatar: string | null;
}

interface WorkspaceState {
  workspaces: Workspace[];
  currentWorkspaceId: string | null;
  currentWorkspace: Workspace | null;
  members: WorkspaceMember[];
  loading: boolean;

  loadWorkspaces: () => Promise<void>;
  setCurrentWorkspace: (id: string) => void;
  createWorkspace: (data: { name: string; description?: string; color?: string }) => Promise<Workspace>;
  updateWorkspace: (id: string, data: Partial<Workspace>) => Promise<void>;
  deleteWorkspace: (id: string) => Promise<void>;
  loadMembers: (workspaceId: string) => Promise<void>;
  addMember: (workspaceId: string, email: string, role: string) => Promise<void>;
  removeMember: (workspaceId: string, userId: string) => Promise<void>;
  updateMemberRole: (workspaceId: string, userId: string, role: string) => Promise<void>;
  getInviteLink: (workspaceId: string) => Promise<string>;
  joinWorkspace: (token: string) => Promise<Workspace>;
  createBoard: (workspaceId: string, data: { title: string; description?: string; background?: string }) => Promise<any>;
}

const savedWorkspaceId = typeof window !== 'undefined' ? localStorage.getItem('currentWorkspaceId') : null;

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  workspaces: [],
  currentWorkspaceId: savedWorkspaceId,
  currentWorkspace: null,
  members: [],
  loading: false,

  loadWorkspaces: async () => {
    set({ loading: true });
    try {
      const data = await fetchAPI('/workspaces');
      const workspaces = Array.isArray(data) ? data : [];
      set({ workspaces, loading: false });

      const currentId = get().currentWorkspaceId;
      if (!currentId && workspaces.length > 0) {
        get().setCurrentWorkspace(workspaces[0].id);
      } else if (currentId) {
        const current = workspaces.find((w: Workspace) => w.id === currentId);
        if (current) set({ currentWorkspace: current });
        else if (workspaces.length > 0) get().setCurrentWorkspace(workspaces[0].id);
      }
    } catch (err) {
      console.error(err);
      set({ loading: false });
    }
  },

  setCurrentWorkspace: (id: string) => {
    const workspaces = get().workspaces;
    const current = workspaces.find((w) => w.id === id) || null;
    set({ currentWorkspaceId: id, currentWorkspace: current });
    localStorage.setItem('currentWorkspaceId', id);
  },

  createWorkspace: async (data) => {
    const result = await fetchAPI('/workspaces', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    const workspace = result.workspace || result;
    set((state) => ({ workspaces: [workspace, ...state.workspaces] }));
    get().setCurrentWorkspace(workspace.id);
    return workspace;
  },

  updateWorkspace: async (id, data) => {
    await fetchAPI(`/workspaces/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
    await get().loadWorkspaces();
  },

  deleteWorkspace: async (id) => {
    await fetchAPI(`/workspaces/${id}`, { method: 'DELETE' });
    const workspaces = get().workspaces.filter((w) => w.id !== id);
    set({ workspaces });
    if (get().currentWorkspaceId === id) {
      if (workspaces.length > 0) get().setCurrentWorkspace(workspaces[0].id);
      else set({ currentWorkspaceId: null, currentWorkspace: null });
    }
  },

  loadMembers: async (workspaceId) => {
    try {
      const data = await fetchAPI(`/workspaces/${workspaceId}/members`);
      set({ members: Array.isArray(data) ? data : [] });
    } catch (err) {
      console.error(err);
    }
  },

  addMember: async (workspaceId, email, role) => {
    await fetchAPI(`/workspaces/${workspaceId}/members`, {
      method: 'POST',
      body: JSON.stringify({ email, role }),
    });
    await get().loadMembers(workspaceId);
  },

  removeMember: async (workspaceId, userId) => {
    await fetchAPI(`/workspaces/${workspaceId}/members/${userId}`, { method: 'DELETE' });
    await get().loadMembers(workspaceId);
  },

  updateMemberRole: async (workspaceId, userId, role) => {
    await fetchAPI(`/workspaces/${workspaceId}/members/${userId}`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    });
    await get().loadMembers(workspaceId);
  },

  getInviteLink: async (workspaceId) => {
    const data = await fetchAPI(`/workspaces/${workspaceId}/invite-link`, { method: 'POST' });
    return data.inviteUrl || data.token || '';
  },

  joinWorkspace: async (token) => {
    const data = await fetchAPI(`/workspaces/join`, {
      method: 'POST',
      body: JSON.stringify({ token }),
    });
    const workspace = data.workspace || data;
    await get().loadWorkspaces();
    return workspace;
  },

  createBoard: async (workspaceId, data) => {
    const result = await fetchAPI(`/workspaces/${workspaceId}/boards`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
    return result;
  },
}));

export type { BoardSummary, User };
