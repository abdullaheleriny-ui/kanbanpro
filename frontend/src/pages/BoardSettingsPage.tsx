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
  '#3B82F6', '#22D3EE', '#10b981', '#f59e0b',
  '#ef4444', '#ec4899', '#f97316', '#14b8a6',
  '#6366f1', '#8b5cf6', '#06b6d4', '#64748b',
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
  const [inviteRole, setInviteRole] = useState('member');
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
        body: JSON.stringify({ email: inviteEmail.trim(), role: inviteRole }),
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
      <div className="flex items-center justify-center h-full bg-primary">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-accent-violet/30 border-t-accent-violet rounded-full animate-spin" />
          <span className="text-sm text-muted">Loading settings…</span>
        </div>
      </div>
    );
  }

  if (!board) {
    return <div className="flex items-center justify-center h-full bg-primary text-muted">Board not found</div>;
  }

  return (
    <div className="h-full overflow-y-auto bg-primary">
      <div className="max-w-3xl mx-auto p-6 lg:p-8">
        <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }} className="flex items-center gap-3 mb-6">
          <button
            onClick={() => navigate(`/boards/${boardId}`)}
            className="p-1.5 rounded-lg text-muted hover:text-secondary hover:bg-tertiary transition-colors duration-150"
          >
            <ArrowLeft size={16} />
          </button>
          <h1 className="text-xl font-bold text-gradient">Board Settings</h1>
        </motion.div>

        <div className="flex gap-1 mb-6 p-1.5 bg-tertiary rounded-xl border border-subtle w-fit">
          {TABS.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition-all duration-150 ${
                tab === t.key
                  ? 'bg-accent-violet/15 text-accent-violet'
                  : 'text-muted hover:text-secondary hover:bg-elevated'
              }`}
            >
              <t.icon size={14} />
              {t.label}
              {t.key === 'members' && <span className="text-xs text-muted">({members.length})</span>}
              {t.key === 'labels' && <span className="text-xs text-muted">({labels.length})</span>}
            </button>
          ))}
        </div>

        {tab === 'general' && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }} className="space-y-5">
            <div className="card p-5 space-y-5">
              <div>
                <label className="section-label">Board Title</label>
                <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} className="input-field" />
              </div>
              <div>
                <label className="section-label">Description</label>
                <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} placeholder="What is this board about?" className="input-field resize-none" />
              </div>
              <div>
                <label className="section-label">Background Color</label>
                <div className="grid grid-cols-6 gap-2">
                  {COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setBgColor(c)}
                      className={`w-10 h-10 rounded-xl transition-all duration-150 ${bgColor === c ? 'ring-2 ring-accent-violet ring-offset-2 ring-offset-primary scale-110' : 'hover:scale-105 opacity-60 hover:opacity-100'}`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
              <div>
                <label className="section-label">Visibility</label>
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
                <button onClick={saveGeneral} disabled={saving} className="btn-primary">
                  {saving ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : 'Save Changes'}
                </button>
              </div>
            </div>

            <div className="card p-5 border-accent-red/30">
              <h3 className="text-sm font-semibold text-accent-red mb-1">Danger Zone</h3>
              <p className="text-xs text-muted mb-3">Once you delete a board, there is no going back.</p>
              <button onClick={deleteBoard} disabled={deleting} className="btn-danger">
                {deleting ? 'Deleting...' : 'Delete Board'}
              </button>
            </div>
          </motion.div>
        )}

        {tab === 'members' && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }} className="space-y-4">
            <form onSubmit={inviteMember} className="card p-4 space-y-3">
              <div className="flex gap-3">
                <input
                  type="email"
                  placeholder="Enter email address to invite..."
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  className="input-field flex-1"
                  required
                />
                <button type="submit" disabled={inviting} className="btn-primary">
                  {inviting ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <><Plus size={14} /> Invite</>}
                </button>
              </div>
              <div>
                <label className="section-label">Role</label>
                <div className="flex gap-2">
                  {[
                    { value: 'admin', label: 'Admin', desc: 'Full access' },
                    { value: 'member', label: 'Member', desc: 'Create & edit tasks' },
                    { value: 'client', label: 'Client', desc: 'Review & approve only' },
                  ].map((r) => (
                    <button
                      key={r.value}
                      type="button"
                      onClick={() => setInviteRole(r.value)}
                      className={`flex-1 px-3 py-2 rounded-lg text-center transition-all duration-150 border ${
                        inviteRole === r.value
                          ? 'bg-accent-violet/15 border-accent-violet/30 text-accent-violet'
                          : 'bg-secondary border-subtle text-muted hover:bg-tertiary hover:text-secondary'
                      }`}
                    >
                      <div className="text-xs font-semibold">{r.label}</div>
                      <div className="text-xs opacity-60">{r.desc}</div>
                    </button>
                  ))}
                </div>
              </div>
            </form>

            <div className="space-y-2">
              {members.map((member) => (
                <div key={member.id} className="card px-4 py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-gradient-brand flex items-center justify-center text-xs font-bold text-white flex-shrink-0">
                      {(member.name || 'U').split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2)}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm text-bright font-medium truncate">{member.name}</div>
                      <div className="text-xs text-muted truncate">{member.email}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    {member.role && (
                      <span className="badge bg-elevated text-secondary">{member.role}</span>
                    )}
                    <button onClick={() => removeMember(member.id)} className="p-1.5 rounded-lg text-accent-red/50 hover:text-accent-red hover:bg-accent-red/10 transition-colors duration-150">
                      <UserMinus size={14} />
                    </button>
                  </div>
                </div>
              ))}
              {members.length === 0 && (
                <div className="text-center py-12 text-muted">No members yet. Invite someone!</div>
              )}
            </div>
          </motion.div>
        )}

        {tab === 'labels' && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }} className="space-y-4">
            <form onSubmit={createLabel} className="card p-4 space-y-4">
              <div>
                <label className="section-label">Label Name</label>
                <input type="text" value={labelName} onChange={(e) => setLabelName(e.target.value)} placeholder="e.g. Bug, Feature, Urgent" className="input-field" required />
              </div>
              <div>
                <label className="section-label">Color</label>
                <div className="flex gap-2 flex-wrap">
                  {COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setLabelColor(c)}
                      className={`w-8 h-8 rounded-xl transition-all duration-150 ${labelColor === c ? 'ring-2 ring-accent-violet ring-offset-2 ring-offset-primary scale-110' : 'hover:scale-105 opacity-60 hover:opacity-100'}`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
              <button type="submit" disabled={creatingLabel || !labelName.trim()} className="btn-primary">
                {creatingLabel ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : 'Create Label'}
              </button>
            </form>

            <div className="space-y-2">
              {labels.map((label) => (
                <div key={label.id} className="card px-4 py-3 flex items-center justify-between">
                  <span className="badge" style={{ backgroundColor: label.color + 'cc', color: '#fff' }}>
                    {label.name}
                  </span>
                  <button onClick={() => deleteLabel(label.id)} className="p-1.5 rounded-lg text-accent-red/50 hover:text-accent-red hover:bg-accent-red/10 transition-colors duration-150">
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
              {labels.length === 0 && (
                <div className="text-center py-12 text-muted">No labels yet. Create one above!</div>
              )}
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}
