import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { fetchAPI } from '../lib/api';
import { toast } from '../components/ToastContainer';
import { useWorkspaceStore } from '../store';
import { ArrowLeft, Settings, Users, Link as LinkIcon, Plus, Trash2, UserMinus, Copy, RefreshCw, X } from 'lucide-react';

interface WorkspaceData {
  id: string;
  name: string;
  description: string;
  color: string;
  role?: string;
}

interface Member {
  id: string;
  name: string;
  email: string;
  avatar?: string;
  role?: string;
}

interface Invitation {
  id: string;
  email: string;
  role: string;
  status: string;
  created_at?: string;
}

const COLORS = [
  '#6366f1', '#8b5cf6', '#ec4899', '#ef4444',
  '#f59e0b', '#10b981', '#06b6d4', '#3b82f6',
  '#a855f7', '#f97316', '#14b8a6', '#64748b',
];

type Tab = 'general' | 'members' | 'invite';

const TABS: { key: Tab; label: string; icon: any }[] = [
  { key: 'general', label: 'General', icon: Settings },
  { key: 'members', label: 'Members', icon: Users },
  { key: 'invite', label: 'Invite Link', icon: LinkIcon },
];

export default function WorkspaceSettingsPage() {
  const { workspaceId } = useParams<{ workspaceId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { updateWorkspace, deleteWorkspace: deleteWs, loadMembers, addMember, removeMember: removeMemberFromStore, updateMemberRole, getInviteLink } = useWorkspaceStore();

  const [workspace, setWorkspace] = useState<WorkspaceData | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [tab, setTab] = useState<Tab>('general');

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [wsColor, setWsColor] = useState(COLORS[0]);
  const [deleting, setDeleting] = useState(false);

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('member');
  const [inviting, setInviting] = useState(false);

  const [inviteLink, setInviteLink] = useState('');
  const [generatingLink, setGeneratingLink] = useState(false);

  const loadWorkspace = useCallback(async () => {
    if (!workspaceId) return;
    try {
      setLoading(true);
      const data = await fetchAPI(`/workspaces/${workspaceId}`);
      const ws = data.workspace || data;
      setWorkspace(ws);
      setName(ws.name || '');
      setDescription(ws.description || '');
      setWsColor(ws.color || COLORS[0]);

      try {
        const membersData = await fetchAPI(`/workspaces/${workspaceId}/members`);
        const memberList = Array.isArray(membersData) ? membersData : membersData.members || [];
        setMembers(memberList);
      } catch {
        setMembers([]);
      }

      try {
        const invData = await fetchAPI(`/workspaces/${workspaceId}/invitations`);
        setInvitations(Array.isArray(invData) ? invData : invData.invitations || []);
      } catch {
        setInvitations([]);
      }

      try {
        const linkData = await fetchAPI(`/workspaces/${workspaceId}/invite-link`);
        setInviteLink(linkData.link || linkData.invite_link || linkData.inviteUrl || '');
      } catch {
        setInviteLink('');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [workspaceId]);

  useEffect(() => { loadWorkspace(); }, [loadWorkspace]);

  useEffect(() => {
    if (location.pathname.endsWith('/members')) {
      setTab('members');
    }
  }, [location.pathname]);

  const saveGeneral = async () => {
    if (!workspace) return;
    setSaving(true);
    try {
      await updateWorkspace(workspaceId!, { name, description, color: wsColor } as any);
      setWorkspace({ ...workspace, name, description, color: wsColor });
      toast('Workspace updated');
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteWorkspace = async () => {
    if (!confirm('Are you sure you want to delete this workspace? All boards and data will be lost. This cannot be undone.')) return;
    setDeleting(true);
    try {
      await deleteWs(workspaceId!);
      toast('Workspace deleted');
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
      await addMember(workspaceId!, inviteEmail.trim(), inviteRole);
      const data = await fetchAPI(`/workspaces/${workspaceId}/members`);
      setMembers(Array.isArray(data) ? data : data.members || []);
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
      await removeMemberFromStore(workspaceId!, memberId);
      setMembers((prev) => prev.filter((m) => m.id !== memberId));
      toast('Member removed');
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const changeRole = async (memberId: string, newRole: string) => {
    try {
      await updateMemberRole(workspaceId!, memberId, newRole);
      setMembers((prev) => prev.map((m) => m.id === memberId ? { ...m, role: newRole } : m));
      toast('Role updated');
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const generateInviteLink = async () => {
    setGeneratingLink(true);
    try {
      const link = await getInviteLink(workspaceId!);
      setInviteLink(link);
      toast('Invite link generated');
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setGeneratingLink(false);
    }
  };

  const revokeInviteLink = async () => {
    try {
      await fetchAPI(`/workspaces/${workspaceId}/invite-link`, { method: 'DELETE' });
      setInviteLink('');
      toast('Invite link revoked');
    } catch (err: any) {
      toast(err.message, 'error');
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

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text).then(() => toast('Copied to clipboard'));
  };

  const isAdmin = workspace?.role === 'admin' || workspace?.role === 'owner';

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="w-8 h-8 border-2 border-accent-blue/30 border-t-accent-blue rounded-full animate-spin" />
      </div>
    );
  }

  if (!workspace) {
    return <div className="flex items-center justify-center h-full text-white/40">Workspace not found</div>;
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-3xl mx-auto p-6 lg:p-8">
        <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className="flex items-center gap-3 mb-6">
          <button
            onClick={() => navigate('/boards')}
            className="p-1.5 rounded-lg text-white/30 hover:text-white/60 hover:bg-white/[0.04] transition"
          >
            <ArrowLeft size={16} />
          </button>
          <h1 className="text-xl font-bold text-white">Workspace Settings</h1>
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
            </button>
          ))}
        </div>

        {/* General Tab */}
        {tab === 'general' && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
            <div className="glass rounded-2xl p-5 space-y-5">
              <div>
                <label className="block text-xs font-semibold text-white/30 mb-1.5 uppercase tracking-wider">Workspace Name</label>
                <input type="text" value={name} onChange={(e) => setName(e.target.value)} className="input-field" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-white/30 mb-1.5 uppercase tracking-wider">Description</label>
                <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} placeholder="What is this workspace about?" className="input-field resize-none" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-white/30 mb-2 uppercase tracking-wider">Color</label>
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
              <div className="flex items-center gap-3 pt-2">
                <button onClick={saveGeneral} disabled={saving} className="btn-primary disabled:opacity-50 disabled:cursor-not-allowed">
                  {saving ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : 'Save Changes'}
                </button>
              </div>
            </div>

            <div className="glass rounded-2xl p-5 border-red-500/10">
              <h3 className="text-sm font-semibold text-red-400 mb-1">Danger Zone</h3>
              <p className="text-xs text-white/30 mb-3">Once you delete a workspace, there is no going back. All boards and data will be permanently removed.</p>
              <button onClick={handleDeleteWorkspace} disabled={deleting} className="px-4 py-2 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 hover:border-red-500/30 disabled:opacity-50 text-red-400 rounded-xl text-sm font-medium transition-all">
                {deleting ? 'Deleting...' : 'Delete Workspace'}
              </button>
            </div>
          </motion.div>
        )}

        {/* Members Tab */}
        {tab === 'members' && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
            {isAdmin && (
              <form onSubmit={inviteMember} className="glass rounded-2xl p-4 space-y-3">
                <div className="flex gap-3">
                  <input
                    type="email"
                    placeholder="Enter email address to invite..."
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    className="input-field flex-1"
                    required
                  />
                  <select
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value)}
                    className="input-field w-32 appearance-none [color-scheme:dark]"
                  >
                    <option value="member">Member</option>
                    <option value="admin">Admin</option>
                  </select>
                  <button type="submit" disabled={inviting} className="btn-primary disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap">
                    {inviting ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <><Plus size={14} /> Invite</>}
                  </button>
                </div>
              </form>
            )}

            {invitations.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-white/30 uppercase tracking-wider px-1">Pending Invitations</p>
                {invitations.map((inv) => (
                  <div key={inv.id} className="glass rounded-xl px-4 py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-full bg-gradient-to-br from-accent-pink to-accent-orange flex items-center justify-center text-xs font-bold text-white flex-shrink-0">
                        {inv.email.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm text-white font-medium truncate">{inv.email}</div>
                        <div className="text-xs text-white/30">{inv.role} &middot; Pending</div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-2">
              <p className="text-xs font-semibold text-white/30 uppercase tracking-wider px-1">Members</p>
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
                    {isAdmin && member.role !== 'owner' ? (
                      <select
                        value={member.role || 'member'}
                        onChange={(e) => changeRole(member.id, e.target.value)}
                        className="text-[11px] text-white/40 bg-white/[0.04] border border-white/[0.08] px-2 py-1 rounded-lg outline-none [color-scheme:dark]"
                      >
                        <option value="member">Member</option>
                        <option value="admin">Admin</option>
                      </select>
                    ) : (
                      member.role && (
                        <span className="text-[11px] text-white/25 bg-white/[0.04] px-2 py-0.5 rounded-md">{member.role}</span>
                      )
                    )}
                    {isAdmin && member.role !== 'owner' && (
                      <button onClick={() => removeMember(member.id)} className="p-1.5 rounded-lg text-red-400/50 hover:text-red-400 hover:bg-red-500/10 transition">
                        <UserMinus size={14} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
              {members.length === 0 && (
                <div className="text-center py-12 text-white/20">No members yet. Invite someone!</div>
              )}
            </div>
          </motion.div>
        )}

        {/* Invite Link Tab */}
        {tab === 'invite' && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
            <div className="glass rounded-2xl p-5 space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-white/80 mb-1">Invite Link</h3>
                <p className="text-xs text-white/30 mb-4">Share this link to let others join your workspace.</p>
              </div>

              {inviteLink ? (
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={buildJoinUrl(inviteLink)}
                    readOnly
                    className="input-field flex-1 text-white/60"
                  />
                  <button
                    onClick={() => copyToClipboard(buildJoinUrl(inviteLink))}
                    className="p-2.5 rounded-xl bg-white/[0.04] border border-white/[0.08] text-white/50 hover:text-white hover:bg-white/[0.08] transition-all"
                    title="Copy to clipboard"
                  >
                    <Copy size={16} />
                  </button>
                </div>
              ) : (
                <div className="text-sm text-white/30 py-4 text-center">No active invite link. Generate one below.</div>
              )}

              <div className="flex items-center gap-3 pt-2">
                <button
                  onClick={generateInviteLink}
                  disabled={generatingLink}
                  className="btn-primary disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                >
                  {generatingLink ? (
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : (
                    <RefreshCw size={14} />
                  )}
                  {inviteLink ? 'Regenerate Link' : 'Generate Link'}
                </button>
                {inviteLink && (
                  <button
                    onClick={revokeInviteLink}
                    className="px-4 py-2 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 hover:border-red-500/30 text-red-400 rounded-xl text-sm font-medium transition-all"
                  >
                    Revoke Link
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}
