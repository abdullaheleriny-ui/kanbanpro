import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { fetchAPI } from '../lib/api';
import { toast } from '../components/ToastContainer';
import { useWorkspaceStore } from '../store';
import { format, parseISO } from 'date-fns';
import { Plus, Search, LayoutGrid, Users, X, UserPlus, Copy, RefreshCw, Link as LinkIcon, Calendar } from 'lucide-react';

interface Board {
  id: string;
  title: string;
  description: string;
  background_color?: string;
  background?: string;
  member_count?: number;
  updated_at?: string;
}

const COLORS = [
  '#7C3AED', '#6D28D9', '#8B5CF6', '#06B6D4',
  '#10B981', '#F59E0B', '#EF4444', '#EC4899',
  '#F97316', '#14B8A6', '#6366F1', '#64748B',
];

const container = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.04 } },
};

const item = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: { duration: 0.2, ease: 'easeOut' as const } },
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
        } catch {}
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

  return (
    <div className="h-full overflow-y-auto bg-bg-primary">
      <div className="p-6 lg:p-8 max-w-7xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
          className="flex flex-col gap-6 mb-8"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h1 className="text-3xl font-bold text-gradient">Your Boards</h1>
              <p className="text-text-secondary mt-1.5 text-sm">
                Workspace: <span className="text-accent-violet font-semibold">{currentWorkspace?.name || 'Personal'}</span>
                <span className="text-text-muted ml-3">{boards.length} board{boards.length !== 1 ? 's' : ''}</span>
              </p>
            </div>
            <div className="flex items-center gap-3 self-start">
              {currentWorkspace && (
                <button onClick={openInviteModal} className="btn-secondary flex items-center gap-2">
                  <UserPlus size={16} /> Invite
                </button>
              )}
              <button onClick={() => setShowModal(true)} className="btn-primary flex items-center gap-2">
                <Plus size={16} /> New Board
              </button>
            </div>
          </div>

          {boards.length > 0 && (
            <div className="relative max-w-sm">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search boards..."
                className="input-field pl-9"
              />
            </div>
          )}
        </motion.div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="skeleton h-52 rounded-2xl" />
            ))}
          </div>
        ) : filtered.length === 0 && boards.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="text-center py-24"
          >
            <div className="w-16 h-16 rounded-2xl bg-bg-tertiary border border-border-subtle flex items-center justify-center mx-auto mb-5">
              <LayoutGrid size={28} className="text-accent-violet" />
            </div>
            <h2 className="text-xl font-bold text-text-bright mb-2">No boards yet</h2>
            <p className="text-text-secondary mb-6 max-w-sm mx-auto">Create your first board to start organizing tasks and collaborating with your team.</p>
            <button onClick={() => setShowModal(true)} className="btn-primary inline-flex items-center gap-2">
              <Plus size={16} /> Create Board
            </button>
          </motion.div>
        ) : (
          <motion.div
            variants={container}
            initial="hidden"
            animate="show"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5"
          >
            {filtered.map((board) => {
              const bgColor = board.background_color || board.background || '#7C3AED';
              return (
                <motion.button
                  key={board.id}
                  variants={item}
                  whileHover={{ y: -4, transition: { duration: 0.2, ease: 'easeOut' } }}
                  whileTap={{ scale: 0.98 }}
                  transition={{ duration: 0.2, ease: 'easeOut' }}
                  onClick={() => navigate(`/boards/${board.id}`)}
                  className="group relative text-left card-hover rounded-2xl overflow-hidden"
                >
                  <div className="h-2 w-full" style={{ background: `linear-gradient(90deg, ${bgColor}, ${bgColor}88)` }} />
                  <div className="p-5">
                    <h3 className="text-text-bright font-bold text-base truncate">{board.title}</h3>
                    {board.description ? (
                      <p className="text-text-muted text-sm mt-1 line-clamp-2">{board.description}</p>
                    ) : (
                      <p className="text-text-muted text-sm mt-1 italic">No description</p>
                    )}
                    <div className="flex items-center justify-between mt-4 pt-3 border-t border-border-subtle">
                      <div className="flex items-center gap-2">
                        {board.member_count !== undefined && board.member_count > 0 && (
                          <>
                            <div className="flex -space-x-1.5">
                              {Array.from({ length: Math.min(board.member_count, 4) }).map((_, i) => (
                                <div
                                  key={i}
                                  className="w-6 h-6 rounded-full bg-gradient-to-br from-accent-violet to-accent-cyan ring-2 ring-bg-tertiary"
                                  style={{ opacity: 1 - i * 0.15 }}
                                />
                              ))}
                            </div>
                            <span className="text-text-muted text-xs">{board.member_count}</span>
                          </>
                        )}
                      </div>
                      {board.updated_at && (
                        <div className="flex items-center gap-1 text-text-muted text-xs">
                          <Calendar size={11} />
                          {format(parseISO(board.updated_at), 'MMM d')}
                        </div>
                      )}
                    </div>
                  </div>
                </motion.button>
              );
            })}

            <motion.button
              variants={item}
              whileHover={{ y: -2, transition: { duration: 0.2 } }}
              onClick={() => setShowModal(true)}
              className="group rounded-2xl border-2 border-dashed border-border-subtle hover:border-border-default bg-transparent hover:bg-bg-tertiary/50 transition-all duration-200 flex flex-col items-center justify-center min-h-[200px] gap-3 cursor-pointer"
            >
              <div className="w-12 h-12 rounded-xl bg-bg-elevated flex items-center justify-center group-hover:bg-bg-hover transition-colors duration-200">
                <Plus size={24} className="text-text-muted group-hover:text-accent-violet transition-colors duration-200" />
              </div>
              <span className="text-text-muted group-hover:text-text-secondary font-medium text-sm transition-colors duration-200">Create new board</span>
            </motion.button>
          </motion.div>
        )}

        {filtered.length === 0 && boards.length > 0 && (
          <div className="text-center py-16 text-text-muted">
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
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            onClick={() => setShowModal(false)}
          >
            <div className="absolute inset-0 bg-black/70" />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="relative w-full max-w-md bg-bg-elevated rounded-2xl border border-border-subtle shadow-panel p-6"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="text-lg font-bold text-text-bright">Create New Board</h2>
                  <p className="text-xs text-text-muted mt-0.5">Set up a new project board</p>
                </div>
                <button onClick={() => setShowModal(false)} className="p-2 rounded-lg text-text-muted hover:text-text-bright hover:bg-bg-hover transition-colors">
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleCreate} className="space-y-5">
                <div>
                  <label className="section-label">Board Title</label>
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
                  <label className="section-label">Description</label>
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="What is this board about?"
                    rows={3}
                    className="input-field resize-none"
                  />
                </div>
                <div>
                  <label className="section-label">Color</label>
                  <div className="flex flex-wrap gap-2.5 mt-1.5">
                    {COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setColor(c)}
                        className={`w-9 h-9 rounded-xl transition-all duration-200 ${
                          color === c
                            ? 'ring-2 ring-accent-violet ring-offset-2 ring-offset-bg-elevated scale-110'
                            : 'opacity-40 hover:opacity-70'
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>
                <div className="flex justify-end gap-3 pt-1">
                  <button type="button" onClick={() => setShowModal(false)} className="btn-ghost">Cancel</button>
                  <button type="submit" disabled={creating || !title.trim()} className="btn-primary disabled:opacity-40 disabled:cursor-not-allowed">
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
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            onClick={() => setShowInviteModal(false)}
          >
            <div className="absolute inset-0 bg-black/70" />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="relative w-full max-w-md bg-bg-elevated rounded-2xl border border-border-subtle shadow-panel p-6"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="text-lg font-bold text-text-bright">Invite Members</h2>
                  <p className="text-xs text-text-muted mt-0.5">Add people to your workspace</p>
                </div>
                <button onClick={() => setShowInviteModal(false)} className="p-2 rounded-lg text-text-muted hover:text-text-bright hover:bg-bg-hover transition-colors">
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleInviteMember} className="space-y-4 mb-6">
                <div>
                  <label className="section-label">Email Address</label>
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
                  <label className="section-label">Role</label>
                  <div className="flex gap-2 mt-1.5">
                    {[
                      { value: 'admin', label: 'Admin' },
                      { value: 'member', label: 'Member' },
                      { value: 'viewer', label: 'Client' },
                    ].map((role) => (
                      <button
                        key={role.value}
                        type="button"
                        onClick={() => setInviteRole(role.value)}
                        className={`flex-1 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ${
                          inviteRole === role.value
                            ? 'bg-accent-violet/15 text-accent-violet border border-accent-violet/30'
                            : 'bg-bg-tertiary text-text-secondary border border-border-subtle hover:border-border-default hover:text-text-primary'
                        }`}
                      >
                        {role.label}
                      </button>
                    ))}
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={inviting || !inviteEmail.trim()}
                  className="btn-primary w-full disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {inviting ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <><UserPlus size={14} /> Send Invite</>}
                </button>
              </form>

              <div className="divider" />

              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <LinkIcon size={14} className="text-text-muted" />
                    <span className="section-label mb-0">Invite Link</span>
                  </div>
                  <button
                    onClick={handleGenerateLink}
                    disabled={loadingInviteLink}
                    className="text-xs text-accent-violet hover:text-accent-violet-light flex items-center gap-1 transition-colors"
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
                      className="input-field flex-1 text-text-secondary text-xs"
                    />
                    <button
                      onClick={() => copyToClipboard(buildJoinUrl(inviteLink))}
                      className="p-2.5 rounded-xl bg-bg-tertiary border border-border-subtle text-text-secondary hover:text-text-bright hover:border-border-default transition-colors flex-shrink-0"
                      title="Copy link"
                    >
                      <Copy size={16} />
                    </button>
                  </div>
                ) : (
                  <p className="text-xs text-text-muted text-center py-3">No invite link yet. Click generate to create one.</p>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
