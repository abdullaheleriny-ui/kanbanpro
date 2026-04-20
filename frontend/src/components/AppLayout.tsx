import { useState, useEffect, useCallback, useRef } from 'react';
import { Outlet, Link, useLocation, useParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search, Home, LayoutGrid, ClipboardCheck, ChevronDown,
  ChevronLeft, ChevronRight, Plus, Bell, Settings, LogOut,
  Layers, FolderKanban, Briefcase, X, Users, Menu
} from 'lucide-react';
import { useAuthStore, useUIStore, useWorkspaceStore } from '../store';
import { fetchAPI } from '../lib/api';
import { toast } from '../components/ToastContainer';

const COLORS = [
  '#7C3AED', '#06B6D4', '#10B981', '#F59E0B',
  '#EF4444', '#EC4899', '#8B5CF6', '#F97316',
  '#14B8A6', '#64748B', '#6366F1', '#A855F7',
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
  const [isClient, setIsClient] = useState(false);
  const wsDropdownRef = useRef<HTMLButtonElement>(null);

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
    (async () => {
      try {
        const data = await fetchAPI('/portal/boards');
        setIsClient(Array.isArray(data) && data.length > 0);
      } catch {
        setIsClient(false);
      }
    })();
  }, []);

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

  const userInitials = user?.name?.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) || '?';
  const wsInitials = currentWorkspace?.name?.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) || '?';
  const sidebarWidth = sidebarCollapsed ? 60 : 260;

  return (
    <motion.aside
      animate={{ width: sidebarWidth }}
      transition={{ duration: 0.2 }}
      className="h-full flex flex-col bg-secondary flex-shrink-0 relative z-30 overflow-hidden border-r border-subtle"
      style={{ borderTop: '3px solid #7C3AED' }}
    >
      {!sidebarCollapsed ? (
        <div className="px-4 py-4 flex-shrink-0">
          <button
            onClick={() => setWsDropdownOpen(!wsDropdownOpen)}
            className="w-full flex items-center gap-3 p-2 rounded-xl bg-elevated hover:bg-hover transition-colors text-left group"
            ref={wsDropdownRef}
          >
            <div className="w-10 h-10 rounded-xl bg-gradient-brand flex items-center justify-center flex-shrink-0 shadow-glow">
              <span className="text-sm font-bold text-white">{wsInitials}</span>
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-semibold text-bright truncate">{currentWorkspace?.name || 'FlowSync'}</div>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-accent-violet/20 text-accent-violet-light font-medium">Admin</span>
              </div>
            </div>
            <ChevronDown size={14} className={`text-muted transition-transform duration-0.2 ${wsDropdownOpen ? 'rotate-180' : ''}`} />
          </button>

          <AnimatePresence>
            {wsDropdownOpen && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.2 }}
                className="absolute left-4 right-4 top-[88px] bg-elevated border border-default rounded-xl shadow-dropdown z-50 py-2 max-h-64 overflow-y-auto"
              >
                {wsLoading && (
                  <div className="px-4 py-2 text-xs text-muted">Loading...</div>
                )}
                {workspaces.map((ws) => (
                  <button
                    key={ws.id}
                    onClick={() => selectWorkspace(ws.id)}
                    className={`w-full flex items-center gap-2.5 px-4 py-2 text-left hover:bg-hover transition-colors ${
                      currentWorkspace?.id === ws.id ? 'bg-accent-violet/10 text-bright' : 'text-primary'
                    }`}
                  >
                    <div
                      className="w-4 h-4 rounded-lg flex-shrink-0"
                      style={{ backgroundColor: ws.color || '#7C3AED' }}
                    />
                    <span className="text-sm truncate">{ws.name}</span>
                  </button>
                ))}
                <div className="divider mx-2" />
                <button
                  onClick={() => { setWsDropdownOpen(false); setShowCreateWsModal(true); }}
                  className="w-full flex items-center gap-2.5 px-4 py-2 text-left text-accent-violet-light hover:bg-hover transition-colors"
                >
                  <Plus size={14} />
                  <span className="text-sm">Create Workspace</span>
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      ) : (
        <div className="flex justify-center py-3">
          <button
            onClick={() => toggleSidebarCollapse()}
            className="w-10 h-10 rounded-xl bg-gradient-brand flex items-center justify-center shadow-glow"
            title={currentWorkspace?.name || 'FlowSync'}
          >
            <span className="text-xs font-bold text-white">{wsInitials}</span>
          </button>
        </div>
      )}

      <div className="flex-1 py-2 px-2 space-y-0.5 overflow-y-auto overflow-x-hidden">
        {!sidebarCollapsed && (
          <>
            <p className="section-label px-3 mt-1">Main</p>
            <Link
              to="/boards"
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors group ${
                isActive('/boards') && pathname === '/boards'
                  ? 'bg-accent-violet/10 text-bright border-l-2 border-accent-violet'
                  : 'text-secondary hover:text-bright hover:bg-elevated'
              }`}
            >
              <Home size={14} className={isActive('/boards') && pathname === '/boards' ? 'text-accent-violet' : 'text-muted group-hover:text-secondary'} />
              <span>Home</span>
            </Link>
            <Link
              to="/boards"
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors group ${
                isActive('/boards') && pathname !== '/boards'
                  ? 'bg-accent-violet/10 text-bright border-l-2 border-accent-violet'
                  : 'text-secondary hover:text-bright hover:bg-elevated'
              }`}
            >
              <LayoutGrid size={14} className={isActive('/boards') && pathname !== '/boards' ? 'text-accent-violet' : 'text-muted group-hover:text-secondary'} />
              <span>Dashboard</span>
            </Link>
          </>
        )}

        {sidebarCollapsed && (
          <>
            <Link to="/boards" className="flex items-center justify-center py-2" title="Home">
              <Home size={14} className={pathname === '/boards' ? 'text-accent-violet' : 'text-muted hover:text-secondary'} />
            </Link>
            <Link to="/boards" className="flex items-center justify-center py-2" title="Dashboard">
              <LayoutGrid size={14} className={pathname !== '/boards' && isActive('/boards') ? 'text-accent-violet' : 'text-muted hover:text-secondary'} />
            </Link>
          </>
        )}

        {!sidebarCollapsed && currentWorkspace && (
          <>
            <p className="section-label px-3 mt-3">Workspace</p>
            <Link
              to="/boards"
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors group ${
                isActive('/boards') && pathname !== '/boards'
                  ? 'bg-accent-violet/10 text-bright border-l-2 border-accent-violet'
                  : 'text-secondary hover:text-bright hover:bg-elevated'
              }`}
            >
              <FolderKanban size={14} className={isActive('/boards') && pathname !== '/boards' ? 'text-accent-violet' : 'text-muted group-hover:text-secondary'} />
              <span>Boards</span>
              {boards.length > 0 && <span className="ml-auto text-xs text-muted bg-tertiary px-1.5 py-0.5 rounded-md">{boards.length}</span>}
            </Link>

            {boards.length > 0 && (
              <div className="pl-5 space-y-px">
                {boards.slice(0, 8).map((board) => (
                  <Link
                    key={board.id}
                    to={`/boards/${board.id}`}
                    className={`flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs transition-colors ${
                      isActive(`/boards/${board.id}`)
                        ? 'text-bright bg-accent-violet/10'
                        : 'text-muted hover:text-primary hover:bg-elevated'
                    }`}
                  >
                    <div
                      className="w-3 h-3 rounded flex-shrink-0"
                      style={{ backgroundColor: board.background_color || board.background || '#7C3AED' }}
                    />
                    <span className="truncate">{board.title}</span>
                  </Link>
                ))}
                <button
                  onClick={() => navigate('/boards')}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs text-accent-violet/60 hover:text-accent-violet hover:bg-elevated transition-colors w-full"
                >
                  <Plus size={12} />
                  <span>New Board</span>
                </button>
              </div>
            )}

            <Link
              to={`/workspaces/${currentWorkspace.id}/members`}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors group ${
                isActive(`/workspaces/${currentWorkspace.id}/members`)
                  ? 'bg-accent-violet/10 text-bright border-l-2 border-accent-violet'
                  : 'text-secondary hover:text-bright hover:bg-elevated'
              }`}
            >
              <Users size={14} className={isActive(`/workspaces/${currentWorkspace.id}/members`) ? 'text-accent-violet' : 'text-muted group-hover:text-secondary'} />
              <span>Members</span>
            </Link>
          </>
        )}

        {sidebarCollapsed && currentWorkspace && (
          <>
            <Link to="/boards" className="flex items-center justify-center py-2" title="Boards">
              <FolderKanban size={14} className="text-muted hover:text-secondary" />
            </Link>
            <Link to={`/workspaces/${currentWorkspace.id}/members`} className="flex items-center justify-center py-2" title="Members">
              <Users size={14} className={isActive(`/workspaces/${currentWorkspace.id}/members`) ? 'text-accent-violet' : 'text-muted hover:text-secondary'} />
            </Link>
          </>
        )}

        {!sidebarCollapsed && isClient && (
          <>
            <p className="section-label px-3 mt-3">Client</p>
            <Link
              to="/portal"
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors group ${
                isActive('/portal')
                  ? 'bg-accent-violet/10 text-bright border-l-2 border-accent-violet'
                  : 'text-secondary hover:text-bright hover:bg-elevated'
              }`}
            >
              <ClipboardCheck size={14} className={isActive('/portal') ? 'text-accent-violet' : 'text-muted group-hover:text-secondary'} />
              <span>Portal</span>
            </Link>
          </>
        )}

        {sidebarCollapsed && isClient && (
          <Link to="/portal" className="flex items-center justify-center py-2" title="Client Portal">
            <ClipboardCheck size={14} className={isActive('/portal') ? 'text-accent-violet' : 'text-muted hover:text-secondary'} />
          </Link>
        )}

        {!sidebarCollapsed && currentWorkspace && (
          <>
            <p className="section-label px-3 mt-3">Admin</p>
            <Link
              to={`/workspaces/${currentWorkspace.id}/settings`}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors group ${
                isActive(`/workspaces/${currentWorkspace.id}/settings`)
                  ? 'bg-accent-violet/10 text-bright border-l-2 border-accent-violet'
                  : 'text-secondary hover:text-bright hover:bg-elevated'
              }`}
            >
              <Settings size={14} className={isActive(`/workspaces/${currentWorkspace.id}/settings`) ? 'text-accent-violet' : 'text-muted group-hover:text-secondary'} />
              <span>Settings</span>
            </Link>
          </>
        )}

        {sidebarCollapsed && currentWorkspace && (
          <Link to={`/workspaces/${currentWorkspace.id}/settings`} className="flex items-center justify-center py-2" title="Settings">
            <Settings size={14} className={isActive(`/workspaces/${currentWorkspace.id}/settings`) ? 'text-accent-violet' : 'text-muted hover:text-secondary'} />
          </Link>
        )}
      </div>

      <div className="px-3 py-3 border-t border-subtle flex-shrink-0">
        {!sidebarCollapsed ? (
          <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-elevated transition-colors">
            <div className="w-9 h-9 rounded-xl bg-gradient-warm flex items-center justify-center flex-shrink-0">
              <span className="text-xs font-bold text-white">{userInitials}</span>
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium text-bright truncate">{user?.name || 'User'}</div>
              <div className="text-[11px] text-muted truncate">{user?.email || ''}</div>
            </div>
            <button
              onClick={logout}
              className="p-1.5 rounded-lg text-muted hover:text-accent-red hover:bg-accent-red/10 transition-colors"
              title="Log out"
            >
              <LogOut size={14} />
            </button>
            <button
              onClick={toggleSidebarCollapse}
              className="p-1.5 rounded-lg text-muted hover:text-primary hover:bg-hover transition-colors"
              title="Collapse sidebar"
            >
              <ChevronLeft size={14} />
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-gradient-warm flex items-center justify-center">
              <span className="text-xs font-bold text-white">{userInitials}</span>
            </div>
            <button
              onClick={toggleSidebarCollapse}
              className="p-1 rounded-lg text-muted hover:text-primary hover:bg-hover transition-colors"
              title="Expand sidebar"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        )}
      </div>

      <AnimatePresence>
        {showCreateWsModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            onClick={() => setShowCreateWsModal(false)}
          >
            <div className="absolute inset-0 bg-black/60" />
            <motion.div
              initial={{ opacity: 0, scale: 0.97, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 8 }}
              transition={{ duration: 0.2 }}
              className="relative w-full max-w-md bg-tertiary border border-default rounded-xl shadow-panel p-6"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-5">
                <h2 className="text-base font-semibold text-bright">Create New Workspace</h2>
                <button onClick={() => setShowCreateWsModal(false)} className="p-1.5 rounded-lg text-muted hover:text-primary hover:bg-elevated transition-colors">
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleCreateWorkspace} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-secondary mb-1.5">Workspace Name</label>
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
                  <label className="block text-xs font-medium text-secondary mb-1.5">Description</label>
                  <textarea
                    value={wsDescription}
                    onChange={(e) => setWsDescription(e.target.value)}
                    placeholder="What is this workspace about?"
                    rows={3}
                    className="input-field resize-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-secondary mb-2">Color</label>
                  <div className="grid grid-cols-6 gap-2">
                    {COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setWsColor(c)}
                        className={`w-8 h-8 rounded-lg transition-all duration-0.2 ${wsColor === c ? 'ring-2 ring-accent-violet ring-offset-2 ring-offset-tertiary' : 'hover:scale-105 opacity-50 hover:opacity-100'}`}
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
  const { sidebarCollapsed, toggleSidebarCollapse } = useUIStore();
  const location = useLocation();

  const getPageTitle = () => {
    const path = location.pathname;
    if (path === '/boards') return 'Boards';
    if (path.startsWith('/boards/') && path.endsWith('/settings')) return 'Board Settings';
    if (path.startsWith('/boards/')) return 'Board';
    if (path.startsWith('/portal/')) return 'Portal';
    if (path === '/portal') return 'Client Portal';
    if (path.includes('/settings')) return 'Workspace Settings';
    if (path.includes('/members')) return 'Members';
    return 'FlowSync';
  };

  return (
    <div className="h-14 flex items-center justify-between px-5 bg-secondary border-b border-subtle flex-shrink-0">
      <div className="flex items-center gap-3">
        <button
          onClick={toggleSidebarCollapse}
          className="p-1.5 rounded-lg text-muted hover:text-primary hover:bg-elevated transition-colors"
        >
          <Menu size={18} />
        </button>
        <div className="flex items-center gap-2 text-sm">
          <span className="text-muted">FlowSync</span>
          <span className="text-muted">/</span>
          <span className="font-medium text-bright">{getPageTitle()}</span>
        </div>
      </div>
      <div className="flex items-center gap-3">
        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input
            type="text"
            placeholder="Search..."
            className="input-field w-56 pl-9 py-1.5 text-sm"
          />
        </div>
        <button className="p-2 rounded-xl text-muted hover:text-primary hover:bg-elevated transition-colors relative">
          <Bell size={16} />
        </button>
        <div className="w-px h-6 bg-border-subtle" />
        <div className="w-8 h-8 rounded-xl bg-gradient-warm flex items-center justify-center text-xs font-bold text-white cursor-pointer">
          {user?.name?.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) || '?'}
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
    <div className="h-screen flex overflow-hidden bg-primary">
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
