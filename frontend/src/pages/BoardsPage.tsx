import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { fetchAPI } from '../lib/api';
import { toast } from '../components/ToastContainer';
import { useWorkspaceStore } from '../store';
import { Plus, Search, LayoutGrid, Users, Sparkles, X, UserPlus, Copy, RefreshCw, Link as LinkIcon } from 'lucide-react';

interface Board {
  id: string;
  title: string;
  description: string;
  background_color?: string;
  background?: string;
  member_count?: number;
}

const COLORS = [
  '#6366f1', '#8b5cf6', '#ec4899', '#ef4444',
  '#f59e0b', '#10b981', '#06b6d4', '#3b82f6',
  '#a855f7', '#f97316', '#14b8a6', '#64748b',
];

const container = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.05 } },
};

const item = {
  hidden: { opacity: 0, y: 16, scale: 0.97 },
  show: { opacity: 1, y: 0, scale: 1, transition: { type: 'spring' as const, stiffness: 300, damping: 25 } },
};

export default function BoardsPage() {
  const [boards, setBoards] = useState<Board[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState(COLORS[0]);
  const [creating, setCreating] = useState(false);
  const [search, setSearch] = useState('');
  const navigate = useNavigate();
  const { currentWorkspace, createBoard, addMember, getInviteLink } = useWorkspaceStore();

  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('member');
  const [inviting, setInviting] = useState(false);
  const [inviteLink, setInviteLink] = useState('');
  const [loadingInviteLink, setLoadingInviteLink] = useState(false);

  const loadBoards = useCallback(async () => {
    try {
      setLoading(true);
      if (currentWorkspace) {
        try {
          const data = await fetchAPI(`/workspaces/${currentWorkspace.id}/boards`);
          setBoards(Array.isArray(data) ? data : data.boards || []);
          return;
        } catch {
          // fallback to all boards
        }
      }
      const data = await fetchAPI('/boards');
      setBoards(Array.isArray(data) ? data : data.boards || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [currentWorkspace?.id]);

  useEffect(() => { loadBoards(); }, [loadBoards]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const boardTitle = title.trim();
    setCreating(true);
    try {
      let id = '';
      if (currentWorkspace) {
        const data = await createBoard(currentWorkspace.id, { title: boardTitle, description, background: color });
        id = data.board?.id || data.id || '';
      } else {
        const data = await fetchAPI('/boards', {
          method: 'POST',
          body: JSON.stringify({ title: boardTitle, description, background: color }),
        });
        id = data.board?.id || data.id || '';
      }
      setBoards((prev) => [...prev, { id, title: boardTitle, description, background: color }]);
      setShowModal(false);
      setTitle('');
      setDescription('');
      setColor(COLORS[0]);
      toast('Board created successfully');
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setCreating(false);
    }
  };

  const buildJoinUrl = (raw: string) => {
    if (!raw) return '';
    try {
      const url = new URL(raw, window.location.origin);
      const t = url.searchParams.get('token');
      if (t) return `${window.location.origin}/join/${t}`;
      const m = url.pathname.match(/\/join\/([^/]+)$/);
      if (m) return `${window.location.origin}/join/${m[1]}`;
    } catch {}
    const idx = raw.indexOf('/join/');
    if (idx !== -1) {
      const tok = raw.slice(idx + 6).split(/[?#]/)[0];
      if (tok) return `${window.location.origin}/join/${tok}`;
    }
    return `${window.location.origin}/join/${raw}`;
  };

  const loadInviteLink = async () => {
    if (!currentWorkspace) return;
    try {
      const data = await fetchAPI(`/workspaces/${currentWorkspace.id}/invite-link`);
      const link = data.link || data.invite_link || data.inviteUrl || data.token || '';
      setInviteLink(link);
    } catch {
      setInviteLink('');
    }
  };

  const openInviteModal = () => {
    setShowInviteModal(true);
    setInviteEmail('');
    setInviteRole('member');
    loadInviteLink();
  };

  const handleInviteMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim() || !currentWorkspace) return;
    setInviting(true);
    try {
      await addMember(currentWorkspace.id, inviteEmail.trim(), inviteRole);
      setInviteEmail('');
      toast('Member invited');
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setInviting(false);
    }
  };

  const handleGenerateLink = async () => {
    if (!currentWorkspace) return;
    setLoadingInviteLink(true);
    try {
      const link = await getInviteLink(currentWorkspace.id);
      setInviteLink(link);
      toast('Invite link generated');
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setLoadingInviteLink(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text).then(() => toast('Copied to clipboard'));
  };

  const filtered = boards.filter((b) =>
    (b.title || '').toLowerCase().includes(search.toLowerCase()) ||
    (b.description || '').toLowerCase().includes(search.toLowerCase())
  );

  const headerTitle = currentWorkspace ? currentWorkspace.name : 'My Boards';
  const subtitle = currentWorkspace
    ? `${boards.length} board${boards.length !== 1 ? 's' : ''} in ${currentWorkspace.name}`
    : `${boards.length} board${boards.length !== 1 ? 's' : ''} in your workspace`;

  return (
    <div className="h-full overflow-y-auto">
      <div className="p-6 lg:p-8 max-w-7xl mx-auto">
        <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-2xl font-bold text-white">{headerTitle}</h1>
            <p className="text-sm text-white/40 mt-1">{subtitle}</p>
          </div>
          <div className="flex items-center gap-3 self-start">
            {currentWorkspace && (
              <button onClick={openInviteModal} className="flex items-center gap-2 px-4 py-2 bg-white/[0.04] border border-white/[0.08] rounded-xl text-sm font-medium text-white/70 hover:text-white hover:bg-white/[0.08] transition-all">
                <UserPlus size={16} /> Invite Members
              </button>
            )}
            <button onClick={() => setShowModal(true)} className="btn-primary flex items-center gap-2">
              <Plus size={16} /> New Board
            </button>
          </div>
        </motion.div>

        {boards.length > 0 && (
          <div className="relative max-w-sm mb-6">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/20" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter boards..."
              className="w-full pl-9 pr-4 py-2 bg-white/[0.04] border border-white/[0.06] rounded-xl text-sm text-white placeholder-white/25 outline-none focus:border-accent-blue/30 transition-all"
            />
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="skeleton h-44 rounded-2xl" />
            ))}
          </div>
        ) : filtered.length === 0 && boards.length === 0 ? (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="text-center py-24">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-accent-blue/20 to-accent-purple/20 flex items-center justify-center mx-auto mb-5">
              <LayoutGrid size={28} className="text-accent-blue/60" />
            </div>
            <h2 className="text-xl text-white/80 font-semibold mb-2">No boards yet</h2>
            <p className="text-white/40 mb-6 max-w-sm mx-auto">Create your first board to start organizing tasks and collaborating with your team.</p>
            <button onClick={() => setShowModal(true)} className="btn-primary inline-flex items-center gap-2">
              <Plus size={16} /> Create Board
            </button>
          </motion.div>
        ) : (
          <motion.div variants={container} initial="hidden" animate="show" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filtered.map((board) => (
              <motion.button
                key={board.id}
                variants={item}
                whileHover={{ y: -4, transition: { type: 'spring', stiffness: 400, damping: 25 } }}
                whileTap={{ scale: 0.98 }}
                onClick={() => navigate(`/boards/${board.id}`)}
                className="group relative h-44 rounded-2xl overflow-hidden text-left"
              >
                <div className="absolute inset-0 transition-all duration-300" style={{ background: `linear-gradient(135deg, ${board.background_color || board.background || '#6366f1'}, ${board.background_color || board.background || '#8b5cf6'}88)` }} />
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-all duration-300" />
                <div className="relative h-full p-5 flex flex-col justify-between">
                  <div>
                    <h3 className="text-white font-semibold text-lg truncate drop-shadow">{board.title}</h3>
                    {board.description && (
                      <p className="text-white/70 text-sm mt-1.5 line-clamp-2 drop-shadow">{board.description}</p>
                    )}
                  </div>
                  <div className="flex items-center justify-between">
                    {board.member_count !== undefined ? (
                      <div className="flex items-center gap-1.5 text-white/70 text-xs">
                        <Users size={12} />
                        {board.member_count}
                      </div>
                    ) : <div />}
                    <div className="w-7 h-7 rounded-lg bg-white/10 backdrop-blur flex items-center justify-center text-white/60 group-hover:bg-white/20 group-hover:text-white transition-all">
                      <Sparkles size={14} />
                    </div>
                  </div>
                </div>
              </motion.button>
            ))}
          </motion.div>
        )}

        {filtered.length === 0 && boards.length > 0 && (
          <div className="text-center py-16 text-white/30">
            No boards match your search.
          </div>
        )}
      </div>

      <AnimatePresence>
        {showModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            onClick={() => setShowModal(false)}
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
                  <h2 className="text-lg font-bold text-white">Create New Board</h2>
                  <p className="text-xs text-white/40 mt-0.5">Set up a new project board</p>
                </div>
                <button onClick={() => setShowModal(false)} className="p-1.5 rounded-lg text-white/30 hover:text-white/70 hover:bg-white/5 transition">
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleCreate} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-white/40 mb-1.5 uppercase tracking-wider">Board Title</label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Marketing Sprint"
                    className="input-field"
                    required
                    autoFocus
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-white/40 mb-1.5 uppercase tracking-wider">Description</label>
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="What is this board about?"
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
                        onClick={() => setColor(c)}
                        className={`w-10 h-10 rounded-xl transition-all duration-150 ${color === c ? 'ring-2 ring-white/80 ring-offset-2 ring-offset-surface-2 scale-110' : 'hover:scale-105 opacity-60 hover:opacity-100'}`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>
                <div className="flex justify-end gap-3 pt-2">
                  <button type="button" onClick={() => setShowModal(false)} className="btn-ghost">Cancel</button>
                  <button type="submit" disabled={creating || !title.trim()} className="btn-primary disabled:opacity-50 disabled:cursor-not-allowed">
                    {creating ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : 'Create Board'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showInviteModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            onClick={() => setShowInviteModal(false)}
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
                  <h2 className="text-lg font-bold text-white">Invite Members</h2>
                  <p className="text-xs text-white/40 mt-0.5">Add people to your workspace</p>
                </div>
                <button onClick={() => setShowInviteModal(false)} className="p-1.5 rounded-lg text-white/30 hover:text-white/70 hover:bg-white/5 transition">
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleInviteMember} className="space-y-3 mb-5">
                <div>
                  <label className="block text-xs font-medium text-white/40 mb-1.5 uppercase tracking-wider">Email Address</label>
                  <input
                    type="email"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    placeholder="colleague@company.com"
                    className="input-field"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-white/40 mb-1.5 uppercase tracking-wider">Role</label>
                  <select
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value)}
                    className="input-field w-full appearance-none [color-scheme:dark]"
                  >
                    <option value="member">Member</option>
                    <option value="admin">Admin</option>
                    <option value="viewer">Viewer</option>
                  </select>
                </div>
                <button type="submit" disabled={inviting || !inviteEmail.trim()} className="btn-primary w-full disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2">
                  {inviting ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <><UserPlus size={14} /> Send Invite</>}
                </button>
              </form>

              <div className="border-t border-white/[0.06] pt-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <LinkIcon size={14} className="text-white/30" />
                    <span className="text-xs font-medium text-white/40 uppercase tracking-wider">Invite Link</span>
                  </div>
                  <button
                    onClick={handleGenerateLink}
                    disabled={loadingInviteLink}
                    className="text-xs text-accent-blue/70 hover:text-accent-blue flex items-center gap-1 transition"
                  >
                    <RefreshCw size={12} className={loadingInviteLink ? 'animate-spin' : ''} />
                    {inviteLink ? 'Regenerate' : 'Generate'}
                  </button>
                </div>
                {inviteLink ? (
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={buildJoinUrl(inviteLink)}
                      readOnly
                      className="input-field flex-1 text-white/50 text-xs"
                    />
                    <button
                      onClick={() => copyToClipboard(buildJoinUrl(inviteLink))}
                      className="p-2.5 rounded-xl bg-white/[0.04] border border-white/[0.08] text-white/50 hover:text-white hover:bg-white/[0.08] transition-all flex-shrink-0"
                      title="Copy link"
                    >
                      <Copy size={16} />
                    </button>
                  </div>
                ) : (
                  <p className="text-xs text-white/25 text-center py-3">No invite link yet. Click generate to create one.</p>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
