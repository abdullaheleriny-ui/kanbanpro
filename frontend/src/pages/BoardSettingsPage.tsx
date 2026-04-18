import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { fetchAPI } from '../lib/api';
import { toast } from '../components/ToastContainer';
import { ArrowLeft, Settings, Users, Tag, Plus, Trash2, UserMinus } from 'lucide-react';

interface Board {
  id: string; title: string; description: string; background: string; visibility: string;
}
interface Member { id: string; name: string; email: string; avatar?: string; role?: string; }
interface Label { id: string; name: string; color: string; }

const COLORS = [
  '#6366f1', '#8b5cf6', '#ec4899', '#ef4444',
  '#f59e0b', '#10b981', '#06b6d4', '#3b82f6',
  '#a855f7', '#f97316', '#14b8a6', '#64748b',
];

type Tab = 'general' | 'members' | 'labels';

const TABS: { key: Tab; label: string; icon: any }[] = [
  { key: 'general', label: 'General', icon: Settings },
  { key: 'members', label: 'Members', icon: Users },
  { key: 'labels', label: 'Labels', icon: Tag },
];

export default function BoardSettingsPage() {
  const { boardId } = useParams<{ boardId: string }>();
  const navigate = useNavigate();

  const [board, setBoard] = useState<Board | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [labels, setLabels] = useState<Label[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>('general');
  const [saving, setSaving] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [bgColor, setBgColor] = useState(COLORS[0]);
  const [visibility, setVisibility] = useState('private');
  const [deleting, setDeleting] = useState(false);

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviting, setInviting] = useState(false);

  const [labelName, setLabelName] = useState('');
  const [labelColor, setLabelColor] = useState(COLORS[0]);
  const [creatingLabel, setCreatingLabel] = useState(false);

  const loadBoard = useCallback(async () => {
    try {
      setLoading(true);
      const data = await fetchAPI(`/boards/${boardId}`);
      const b = data.board || data;
      setBoard(b);
      setTitle(b.title);
      setDescription(b.description || '');
      setBgColor(b.background || b.background_color || COLORS[0]);
      setVisibility(b.visibility || 'private');
      setMembers(b.members || []);
      setLabels(b.labels || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [boardId]);

  useEffect(() => { loadBoard(); }, [loadBoard]);

  const saveGeneral = async () => {
    if (!board) return;
    setSaving(true);
    try {
      await fetchAPI(`/boards/${boardId}`, {
        method: 'PATCH',
        body: JSON.stringify({ title, description, background: bgColor, visibility }),
      });
      setBoard({ ...board, title, description, background: bgColor, visibility });
      toast('Board updated');
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const deleteBoard = async () => {
    if (!confirm('Are you sure you want to delete this board? This cannot be undone.')) return;
    setDeleting(true);
    try {
      await fetchAPI(`/boards/${boardId}`, { method: 'DELETE' });
      toast('Board deleted');
      navigate('/boards');
    } catch (err: any) {
      toast(err.message, 'error');
      setDeleting(false);
    }
  };

  const inviteMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    setInviting(true);
    try {
      const data = await fetchAPI(`/boards/${boardId}/members`, {
        method: 'POST',
        body: JSON.stringify({ email: inviteEmail.trim() }),
      });
      const newMember = data.member || data;
      setMembers((prev) => [...prev, newMember]);
      setInviteEmail('');
      toast('Member invited');
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setInviting(false);
    }
  };

  const removeMember = async (memberId: string) => {
    try {
      await fetchAPI(`/boards/${boardId}/members/${memberId}`, { method: 'DELETE' });
      setMembers((prev) => prev.filter((m) => m.id !== memberId));
      toast('Member removed');
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const createLabel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!labelName.trim()) return;
    setCreatingLabel(true);
    try {
      const data = await fetchAPI(`/boards/${boardId}/labels`, {
        method: 'POST',
        body: JSON.stringify({ name: labelName.trim(), color: labelColor }),
      });
      const newLabel = data.label || data;
      setLabels((prev) => [...prev, newLabel]);
      setLabelName('');
      setLabelColor(COLORS[0]);
      toast('Label created');
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setCreatingLabel(false);
    }
  };

  const deleteLabel = async (labelId: string) => {
    try {
      await fetchAPI(`/boards/${boardId}/labels/${labelId}`, { method: 'DELETE' });
      setLabels((prev) => prev.filter((l) => l.id !== labelId));
      toast('Label deleted');
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="w-8 h-8 border-2 border-accent-blue/30 border-t-accent-blue rounded-full animate-spin" />
      </div>
    );
  }

  if (!board) {
    return <div className="flex items-center justify-center h-full text-white/40">Board not found</div>;
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-3xl mx-auto p-6 lg:p-8">
        <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className="flex items-center gap-3 mb-6">
          <button
            onClick={() => navigate(`/boards/${boardId}`)}
            className="p-1.5 rounded-lg text-white/30 hover:text-white/60 hover:bg-white/[0.04] transition"
          >
            <ArrowLeft size={16} />
          </button>
          <h1 className="text-xl font-bold text-white">Board Settings</h1>
        </motion.div>

        {/* Tabs */}
        <div className="flex gap-1 mb-6 p-1 bg-white/[0.02] rounded-xl border border-white/[0.06] w-fit">
          {TABS.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition-all duration-150 ${
                tab === t.key
                  ? 'bg-accent-blue/10 text-accent-blue shadow-card'
                  : 'text-white/40 hover:text-white/60 hover:bg-white/[0.03]'
              }`}
            >
              <t.icon size={14} />
              {t.label}
              {t.key === 'members' && <span className="text-[11px] text-white/25">({members.length})</span>}
              {t.key === 'labels' && <span className="text-[11px] text-white/25">({labels.length})</span>}
            </button>
          ))}
        </div>

        {/* General Tab */}
        {tab === 'general' && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
            <div className="glass rounded-2xl p-5 space-y-5">
              <div>
                <label className="block text-xs font-semibold text-white/30 mb-1.5 uppercase tracking-wider">Board Title</label>
                <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} className="input-field" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-white/30 mb-1.5 uppercase tracking-wider">Description</label>
                <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} placeholder="What is this board about?" className="input-field resize-none" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-white/30 mb-2 uppercase tracking-wider">Background Color</label>
                <div className="grid grid-cols-6 gap-2">
                  {COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setBgColor(c)}
                      className={`w-10 h-10 rounded-xl transition-all duration-150 ${bgColor === c ? 'ring-2 ring-white/80 ring-offset-2 ring-offset-surface-2 scale-110' : 'hover:scale-105 opacity-60 hover:opacity-100'}`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-white/30 mb-1.5 uppercase tracking-wider">Visibility</label>
                <select
                  value={visibility}
                  onChange={(e) => setVisibility(e.target.value)}
                  className="input-field appearance-none [color-scheme:dark]"
                >
                  <option value="private">Private</option>
                  <option value="workspace">Workspace</option>
                  <option value="public">Public</option>
                </select>
              </div>
              <div className="flex items-center gap-3 pt-2">
                <button onClick={saveGeneral} disabled={saving} className="btn-primary disabled:opacity-50 disabled:cursor-not-allowed">
                  {saving ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : 'Save Changes'}
                </button>
              </div>
            </div>

            <div className="glass rounded-2xl p-5 border-red-500/10">
              <h3 className="text-sm font-semibold text-red-400 mb-1">Danger Zone</h3>
              <p className="text-xs text-white/30 mb-3">Once you delete a board, there is no going back.</p>
              <button onClick={deleteBoard} disabled={deleting} className="px-4 py-2 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 hover:border-red-500/30 disabled:opacity-50 text-red-400 rounded-xl text-sm font-medium transition-all">
                {deleting ? 'Deleting...' : 'Delete Board'}
              </button>
            </div>
          </motion.div>
        )}

        {/* Members Tab */}
        {tab === 'members' && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
            <form onSubmit={inviteMember} className="glass rounded-2xl p-4 flex gap-3">
              <input
                type="email"
                placeholder="Enter email address to invite..."
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                className="input-field flex-1"
                required
              />
              <button type="submit" disabled={inviting} className="btn-primary disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap">
                {inviting ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <><Plus size={14} /> Invite</>}
              </button>
            </form>

            <div className="space-y-2">
              {members.map((member) => (
                <div key={member.id} className="glass rounded-xl px-4 py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-gradient-to-br from-accent-blue to-accent-purple flex items-center justify-center text-xs font-bold text-white flex-shrink-0">
                      {(member.name || 'U').split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2)}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm text-white font-medium truncate">{member.name}</div>
                      <div className="text-xs text-white/30 truncate">{member.email}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    {member.role && (
                      <span className="text-[11px] text-white/25 bg-white/[0.04] px-2 py-0.5 rounded-md">{member.role}</span>
                    )}
                    <button onClick={() => removeMember(member.id)} className="p-1.5 rounded-lg text-red-400/50 hover:text-red-400 hover:bg-red-500/10 transition">
                      <UserMinus size={14} />
                    </button>
                  </div>
                </div>
              ))}
              {members.length === 0 && (
                <div className="text-center py-12 text-white/20">No members yet. Invite someone!</div>
              )}
            </div>
          </motion.div>
        )}

        {/* Labels Tab */}
        {tab === 'labels' && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
            <form onSubmit={createLabel} className="glass rounded-2xl p-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-white/30 mb-1.5 uppercase tracking-wider">Label Name</label>
                <input type="text" value={labelName} onChange={(e) => setLabelName(e.target.value)} placeholder="e.g. Bug, Feature, Urgent" className="input-field" required />
              </div>
              <div>
                <label className="block text-xs font-semibold text-white/30 mb-2 uppercase tracking-wider">Color</label>
                <div className="flex gap-2 flex-wrap">
                  {COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setLabelColor(c)}
                      className={`w-8 h-8 rounded-lg transition-all duration-150 ${labelColor === c ? 'ring-2 ring-white/80 ring-offset-2 ring-offset-surface-2 scale-110' : 'hover:scale-105 opacity-60 hover:opacity-100'}`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
              <button type="submit" disabled={creatingLabel || !labelName.trim()} className="btn-primary disabled:opacity-50 disabled:cursor-not-allowed">
                {creatingLabel ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : 'Create Label'}
              </button>
            </form>

            <div className="space-y-2">
              {labels.map((label) => (
                <div key={label.id} className="glass rounded-xl px-4 py-3 flex items-center justify-between">
                  <span className="px-3 py-1 rounded-lg text-xs text-white font-medium" style={{ backgroundColor: label.color + 'cc' }}>
                    {label.name}
                  </span>
                  <button onClick={() => deleteLabel(label.id)} className="p-1.5 rounded-lg text-red-400/50 hover:text-red-400 hover:bg-red-500/10 transition">
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
              {labels.length === 0 && (
                <div className="text-center py-12 text-white/20">No labels yet. Create one above!</div>
              )}
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}
