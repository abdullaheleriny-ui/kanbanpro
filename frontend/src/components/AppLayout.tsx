import { useState, useEffect, useCallback, useRef } from 'react';
import { Outlet, Link, useLocation, useParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Layers, Search, Bell, Settings, ChevronLeft, ChevronRight,
  LayoutDashboard, BarChart3, Calendar, Kanban, Users, Zap,
  PanelLeftClose, Sparkles, LogOut, Plus, FolderKanban, Briefcase,
  ChevronDown, UserPlus, Building2, Inbox as InboxIcon, X
} from 'lucide-react';
import { useAuthStore, useUIStore, useWorkspaceStore } from '../store';
import { fetchAPI } from '../lib/api';
import { toast } from '../components/ToastContainer';

const COLORS = [
  '#6366f1', '#8b5cf6', '#ec4899', '#ef4444',
  '#f59e0b', '#10b981', '#06b6d4', '#3b82f6',
  '#a855f7', '#f97316', '#14b8a6', '#64748b',
];

interface SidebarBoard {
  id: string;
  title: string;
  background?: string;
  background_color?: string;
}

const Sidebar = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { sidebarCollapsed, toggleSidebarCollapse } = useUIStore();
  const { user, logout } = useAuthStore();
  const {
    workspaces, currentWorkspace, loading: wsLoading,
    loadWorkspaces, setCurrentWorkspace, createWorkspace
  } = useWorkspaceStore();
  const pathname = location.pathname;

  const [wsDropdownOpen, setWsDropdownOpen] = useState(false);
  const [boards, setBoards] = useState<SidebarBoard[]>([]);
  const [showCreateWsModal, setShowCreateWsModal] = useState(false);
  const [wsName, setWsName] = useState('');
  const [wsDescription, setWsDescription] = useState('');
  const [wsColor, setWsColor] = useState(COLORS[0]);
  const [creatingWs, setCreatingWs] = useState(false);

  const wsDropdownRef = useRef<HTMLDivElement>(null);

  const isActive = (path: string) => pathname === path || pathname.startsWith(path + '/');

  useEffect(() => { loadWorkspaces(); }, [loadWorkspaces]);

  const loadBoards = useCallback(async () => {
    if (!currentWorkspace) { setBoards([]); return; }
    try {
      const data = await fetchAPI(`/workspaces/${currentWorkspace.id}/boards`);
      setBoards(Array.isArray(data) ? data : data.boards || []);
    } catch {
      try {
        const data = await fetchAPI('/boards');
        setBoards(Array.isArray(data) ? data : data.boards || []);
      } catch (err) {
        console.error(err);
      }
    }
  }, [currentWorkspace?.id]);

  useEffect(() => { loadBoards(); }, [loadBoards]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (wsDropdownRef.current && !wsDropdownRef.current.contains(e.target as Node)) {
        setWsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const selectWorkspace = (wsId: string) => {
    setCurrentWorkspace(wsId);
    setWsDropdownOpen(false);
    navigate('/boards');
  };

  const handleCreateWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wsName.trim()) return;
    setCreatingWs(true);
    try {
      const newWs = await createWorkspace({ name: wsName.trim(), description: wsDescription || undefined, color: wsColor });
      setCurrentWorkspace(newWs.id);
      setShowCreateWsModal(false);
      setWsName('');
      setWsDescription('');
      setWsColor(COLORS[0]);
      toast('Workspace created');
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setCreatingWs(false);
    }
  };

  return (
    <motion.aside
      animate={{ width: sidebarCollapsed ? 68 : 260 }}
      transition={{ type: 'spring', stiffness: 300, damping: 30 }}
      className="h-full flex flex-col bg-surface-1 border-r border-white/[0.06] flex-shrink-0 relative z-30"
    >
      {/* Brand */}
      <div className="h-14 flex items-center justify-between px-4 border-b border-white/[0.06]">
        {!sidebarCollapsed && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex items-center gap-2.5"
          >
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-accent-blue to-accent-purple flex items-center justify-center shadow-glow">
              <Layers size={16} className="text-white" />
            </div>
            <span className="text-[15px] font-bold text-gradient">trelloWHO</span>
          </motion.div>
        )}
        {sidebarCollapsed && (
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-accent-blue to-accent-purple flex items-center justify-center mx-auto shadow-glow">
            <Layers size={16} className="text-white" />
          </div>
        )}
      </div>

      <div className="flex-1 py-3 px-3 space-y-1 overflow-y-auto">
        {/* Workspace Switcher */}
        {!sidebarCollapsed && (
          <div className="relative mb-2" ref={wsDropdownRef}>
            <button
              onClick={() => setWsDropdownOpen(!wsDropdownOpen)}
              className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-white/[0.03] border border-white/[0.06] hover:bg-white/[0.06] transition-all text-left"
            >
              <div
                className="w-5 h-5 rounded-md flex items-center justify-center flex-shrink-0"
                style={{ backgroundColor: currentWorkspace?.color || '#6366f1' }}
              >
                <Briefcase size={11} className="text-white" />
              </div>
              <span className="text-sm font-medium text-white/80 truncate flex-1">
                {currentWorkspace?.name || 'Select Workspace'}
              </span>
              <ChevronDown size={14} className={`text-white/30 transition-transform ${wsDropdownOpen ? 'rotate-180' : ''}`} />
            </button>

            <AnimatePresence>
              {wsDropdownOpen && (
                <motion.div
                  initial={{ opacity: 0, y: -4, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -4, scale: 0.98 }}
                  transition={{ duration: 0.12 }}
                  className="absolute left-0 right-0 top-full mt-1 glass-strong rounded-xl shadow-glass z-50 py-1.5 max-h-64 overflow-y-auto"
                >
                  {wsLoading && (
                    <div className="px-3 py-2 text-xs text-white/30">Loading...</div>
                  )}
                  {workspaces.map((ws) => (
                    <button
                      key={ws.id}
                      onClick={() => selectWorkspace(ws.id)}
                      className={`w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-white/[0.06] transition-all ${
                        currentWorkspace?.id === ws.id ? 'bg-accent-blue/10 text-white' : 'text-white/60'
                      }`}
                    >
                      <div
                        className="w-4 h-4 rounded flex-shrink-0"
                        style={{ backgroundColor: ws.color || '#6366f1' }}
                      />
                      <span className="text-sm truncate">{ws.name}</span>
                    </button>
                  ))}
                  <div className="border-t border-white/[0.06] mt-1.5 pt-1.5">
                    <button
                      onClick={() => { setWsDropdownOpen(false); setShowCreateWsModal(true); }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-left text-accent-blue/80 hover:bg-white/[0.06] transition-all"
                    >
                      <Plus size={14} />
                      <span className="text-sm">Create Workspace</span>
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        {sidebarCollapsed && currentWorkspace && (
          <div className="flex justify-center mb-2">
            <button
              onClick={() => toggleSidebarCollapse()}
              className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-white/[0.06] transition-all"
              style={{ backgroundColor: (currentWorkspace.color || '#6366f1') + '30' }}
              title={currentWorkspace.name}
            >
              <Briefcase size={14} className="text-white" />
            </button>
          </div>
        )}

        {/* Divider */}
        {!sidebarCollapsed && <div className="border-t border-white/[0.04] my-1" />}

        {/* Nav Items */}
        {!sidebarCollapsed && currentWorkspace && (
          <Link
            to="/boards"
            className={`flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-all duration-150 group ${
              isActive('/boards') && !isActive('/boards/')
                ? 'bg-accent-blue/10 text-white'
                : 'text-white/50 hover:text-white/80 hover:bg-white/[0.04]'
            }`}
          >
            <span className={`flex-shrink-0 ${isActive('/boards') && !isActive('/boards/') ? 'text-accent-blue' : 'text-white/40 group-hover:text-white/60'}`}>
              <FolderKanban size={18} />
            </span>
            <span>Boards</span>
          </Link>
        )}

        {!sidebarCollapsed && !currentWorkspace && (
          <Link
            to="/boards"
            className={`flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-all duration-150 group ${
              isActive('/boards')
                ? 'bg-accent-blue/10 text-white'
                : 'text-white/50 hover:text-white/80 hover:bg-white/[0.04]'
            }`}
          >
            <span className={`flex-shrink-0 ${isActive('/boards') ? 'text-accent-blue' : 'text-white/40 group-hover:text-white/60'}`}>
              <FolderKanban size={18} />
            </span>
            <span>Boards</span>
          </Link>
        )}

        {/* Board List */}
        {!sidebarCollapsed && boards.length > 0 && (
          <>
            <div className="border-t border-white/[0.04] my-2" />
            <p className="text-[10px] font-semibold uppercase tracking-widest text-white/25 px-3 mb-1">Your Boards</p>
            <div className="space-y-0.5">
              {boards.slice(0, 10).map((board) => (
                <Link
                  key={board.id}
                  to={`/boards/${board.id}`}
                  className={`flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-sm transition-all duration-150 group ${
                    isActive(`/boards/${board.id}`)
                      ? 'bg-white/[0.06] text-white'
                      : 'text-white/40 hover:text-white/70 hover:bg-white/[0.03]'
                  }`}
                >
                  <div
                    className="w-4 h-4 rounded flex-shrink-0"
                    style={{ backgroundColor: board.background_color || board.background || '#6366f1' }}
                  />
                  <span className="truncate">{board.title}</span>
                </Link>
              ))}
            </div>
          </>
        )}

        {/* Members & Settings links */}
        {!sidebarCollapsed && currentWorkspace && (
          <>
            <div className="border-t border-white/[0.04] my-2" />
            <Link
              to={`/workspaces/${currentWorkspace.id}/members`}
              className={`flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-all duration-150 group ${
                isActive(`/workspaces/${currentWorkspace.id}/members`)
                  ? 'bg-accent-blue/10 text-white'
                  : 'text-white/50 hover:text-white/80 hover:bg-white/[0.04]'
              }`}
            >
              <span className={`flex-shrink-0 ${isActive(`/workspaces/${currentWorkspace.id}/members`) ? 'text-accent-blue' : 'text-white/40 group-hover:text-white/60'}`}>
                <Users size={18} />
              </span>
              <span>Members</span>
            </Link>
            <Link
              to={`/workspaces/${currentWorkspace.id}/settings`}
              className={`flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-all duration-150 group ${
                isActive(`/workspaces/${currentWorkspace.id}/settings`)
                  ? 'bg-accent-blue/10 text-white'
                  : 'text-white/50 hover:text-white/80 hover:bg-white/[0.04]'
              }`}
            >
              <span className={`flex-shrink-0 ${isActive(`/workspaces/${currentWorkspace.id}/settings`) ? 'text-accent-blue' : 'text-white/40 group-hover:text-white/60'}`}>
                <Settings size={18} />
              </span>
              <span>Workspace Settings</span>
            </Link>
          </>
        )}
      </div>

      {/* Bottom section */}
      <div className="p-3 border-t border-white/[0.06] space-y-1">
        {!sidebarCollapsed && (
          <button
            onClick={() => setShowCreateWsModal(true)}
            className="flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium text-accent-blue/60 hover:text-accent-blue hover:bg-accent-blue/5 transition-all w-full"
          >
            <Plus size={18} />
            <span>New Workspace</span>
          </button>
        )}
        <button
          onClick={logout}
          className="flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium text-white/40 hover:text-red-400 hover:bg-red-500/5 transition-all w-full"
        >
          <LogOut size={18} />
          {!sidebarCollapsed && <span>Log out</span>}
        </button>
      </div>

      {/* Collapse button */}
      <button
        onClick={toggleSidebarCollapse}
        className="absolute -right-3 top-20 w-6 h-6 rounded-full bg-surface-2 border border-white/[0.1] flex items-center justify-center text-white/40 hover:text-white/80 hover:bg-surface-3 transition-all z-40"
      >
        {sidebarCollapsed ? <ChevronRight size={12} /> : <ChevronLeft size={12} />}
      </button>

      {/* Create Workspace Modal */}
      <AnimatePresence>
        {showCreateWsModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            onClick={() => setShowCreateWsModal(false)}
          >
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ type: 'spring', stiffness: 400, damping: 30 }}
              className="relative w-full max-w-md glass-strong rounded-2xl shadow-glass p-6"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="text-lg font-bold text-white">Create New Workspace</h2>
                  <p className="text-xs text-white/40 mt-0.5">Set up a new workspace for your team</p>
                </div>
                <button onClick={() => setShowCreateWsModal(false)} className="p-1.5 rounded-lg text-white/30 hover:text-white/70 hover:bg-white/5 transition">
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleCreateWorkspace} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-white/40 mb-1.5 uppercase tracking-wider">Workspace Name</label>
                  <input
                    type="text"
                    value={wsName}
                    onChange={(e) => setWsName(e.target.value)}
                    placeholder="e.g. Marketing Team"
                    className="input-field"
                    required
                    autoFocus
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-white/40 mb-1.5 uppercase tracking-wider">Description</label>
                  <textarea
                    value={wsDescription}
                    onChange={(e) => setWsDescription(e.target.value)}
                    placeholder="What is this workspace about?"
                    rows={3}
                    className="input-field resize-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-white/40 mb-2 uppercase tracking-wider">Color</label>
                  <div className="grid grid-cols-6 gap-2">
                    {COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setWsColor(c)}
                        className={`w-10 h-10 rounded-xl transition-all duration-150 ${wsColor === c ? 'ring-2 ring-white/80 ring-offset-2 ring-offset-surface-2 scale-110' : 'hover:scale-105 opacity-60 hover:opacity-100'}`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>
                <div className="flex justify-end gap-3 pt-2">
                  <button type="button" onClick={() => setShowCreateWsModal(false)} className="btn-ghost">Cancel</button>
                  <button type="submit" disabled={creatingWs || !wsName.trim()} className="btn-primary disabled:opacity-50 disabled:cursor-not-allowed">
                    {creatingWs ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : 'Create Workspace'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.aside>
  );
};

const TopBar = () => {
  const { user } = useAuthStore();
  return (
    <div className="h-14 flex items-center justify-between px-4 bg-surface-1/80 backdrop-blur-xl border-b border-white/[0.06]">
      <div className="flex items-center gap-3 flex-1 max-w-md">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/20" />
          <input
            type="text"
            placeholder="Search boards, cards..."
            className="w-full pl-9 pr-4 py-2 bg-white/[0.04] border border-white/[0.06] rounded-xl text-sm text-white placeholder-white/25 outline-none focus:border-accent-blue/30 focus:bg-white/[0.06] transition-all"
          />
          <kbd className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-white/20 bg-white/[0.06] px-1.5 py-0.5 rounded-md border border-white/[0.08]">
            /
          </kbd>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <button className="p-2 rounded-xl text-white/40 hover:text-white/70 hover:bg-white/[0.04] transition-all relative">
          <Bell size={18} />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-accent-blue rounded-full" />
        </button>
        <div className="w-px h-6 bg-white/[0.06] mx-1" />
        <div className="flex items-center gap-2.5 px-2 py-1.5 rounded-xl hover:bg-white/[0.04] transition-all cursor-pointer">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-accent-purple to-accent-pink flex items-center justify-center text-[11px] font-bold text-white">
            {user?.name?.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) || '?'}
          </div>
          {!user?.name ? null : (
            <span className="text-sm text-white/70">{user.name}</span>
          )}
        </div>
      </div>
    </div>
  );
};

export default function AppLayout() {
  const { token, loadFromStorage } = useAuthStore();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    loadFromStorage();
    setMounted(true);
  }, []);

  if (!mounted || !token) return null;

  return (
    <div className="h-screen flex overflow-hidden bg-surface-0">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <TopBar />
        <main className="flex-1 overflow-hidden">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
