import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { fetchAPI } from '../lib/api';
import { toast } from '../components/ToastContainer';
import { format, isPast, parseISO } from 'date-fns';
import {
  X, CalendarDays, CheckSquare, MessageSquare,
  Clock, Send, Tag, Users, ClipboardCheck,
  AlertTriangle, CheckCircle2, XCircle, Play, Eye, ArrowLeft,
} from 'lucide-react';

interface Label { id: string; name: string; color: string; }
interface ChecklistItem { id: string; text: string; checked: boolean; }
interface Checklist { id: string; title: string; items: ChecklistItem[]; }
interface Comment { id: string; userName: string; content: string; createdAt: string; type?: string; }
interface CardMember { id: string; name: string; }

interface Card {
  id: string; title: string; description: string; position: number; list_id: string;
  labels: Label[]; due_date: string | null; checklists: Checklist[];
  comments: Comment[]; members: CardMember[];
  uat_status?: string | null;
}

interface List { id: string; title: string; position: number; cards: Card[]; }

interface Board {
  id: string; title: string; description: string; background: string;
  lists: List[]; labels: Label[];
  members: { id: string; name: string; userId: string }[];
}

function UatBadge({ status }: { status: string | null | undefined }) {
  if (!status) return null;
  const config: Record<string, { bg: string; text: string; label: string }> = {
    pending: { bg: 'bg-accent-amber/15', text: 'text-accent-amber', label: 'Pending' },
    in_test: { bg: 'bg-accent-cyan/15', text: 'text-accent-cyan', label: 'In Test' },
    approved: { bg: 'bg-accent-green/15', text: 'text-accent-green', label: 'Approved' },
    rejected: { bg: 'bg-accent-red/15', text: 'text-accent-red', label: 'Rejected' },
  };
  const c = config[status] || config.pending;
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold ${c.bg} ${c.text}`}>
      {c.label}
    </span>
  );
}

function FeedbackBadge({ type }: { type?: string }) {
  if (!type || type === 'comment') return null;
  const config: Record<string, { bg: string; text: string; label: string }> = {
    issue: { bg: 'bg-accent-orange/15', text: 'text-accent-orange', label: 'Issue' },
    approval: { bg: 'bg-accent-green/15', text: 'text-accent-green', label: 'Approved' },
    rejection: { bg: 'bg-accent-red/15', text: 'text-accent-red', label: 'Rejected' },
  };
  const c = config[type];
  if (!c) return null;
  return <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold ${c.bg} ${c.text}`}>{c.label}</span>;
}

function getChecklistProgress(card: Card) {
  const total = card.checklists?.reduce((s, c) => s + (c.items?.length || 0), 0) || 0;
  const done = card.checklists?.reduce((s, c) => s + (c.items?.filter((i) => i.checked).length || 0), 0) || 0;
  return { total, done, pct: total > 0 ? Math.round((done / total) * 100) : 0 };
}

function getInitials(name: string) {
  return name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2);
}

function timeAgo(dateStr: string): string {
  if (!dateStr) return '';
  const now = new Date();
  const date = parseISO(dateStr);
  const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return format(date, 'MMM d');
}

function normalizeCard(c: any): Card {
  return {
    ...c,
    list_id: c.listId || c.list_id || '',
    due_date: c.dueDate || c.due_date || null,
    labels: Array.isArray(c.labels) ? c.labels : [],
    checklists: [],
    comments: [],
    members: Array.isArray(c.assignees)
      ? c.assignees.map((a: any) => ({ id: a.userId || a.id, name: a.name || 'User' }))
      : Array.isArray(c.members)
        ? c.members.map((m: any) => ({ id: m.userId || m.id, name: m.name || 'User' }))
        : [],
    uat_status: c.uat_status || c.uatStatus || null,
  };
}

function normalizeChecklists(raw: any[]): Checklist[] {
  return (Array.isArray(raw) ? raw : []).map((cl: any) => ({
    id: cl.id,
    title: cl.title || '',
    items: (Array.isArray(cl.items) ? cl.items : []).map((it: any) => ({
      id: it.id,
      text: it.content || it.text || '',
      checked: !!it.isChecked || !!it.checked,
    })),
  }));
}

function normalizeComments(raw: any[]): Comment[] {
  return (Array.isArray(raw) ? raw : []).map((c: any) => ({
    id: c.id,
    userName: c.userName || c.user_name || 'User',
    content: c.content || c.text || '',
    createdAt: c.createdAt || c.created_at || '',
    type: c.type || c.feedback_type || 'comment',
  }));
}

function normalizeBoard(raw: any): Board {
  return {
    ...raw,
    background: raw.background || raw.background_color || '',
    lists: (Array.isArray(raw.lists) ? raw.lists : []).map((l: any) => ({
      ...l,
      cards: (Array.isArray(l.cards) ? l.cards : []).map(normalizeCard),
    })),
    labels: Array.isArray(raw.labels) ? raw.labels : [],
    members: Array.isArray(raw.members)
      ? raw.members.map((m: any) => ({ id: m.id, name: m.name || '', userId: m.userId || m.id }))
      : [],
  };
}

export default function PortalBoardView() {
  const { boardId } = useParams<{ boardId: string }>();
  const navigate = useNavigate();

  const [board, setBoard] = useState<Board | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedCard, setSelectedCard] = useState<Card | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const [feedbackText, setFeedbackText] = useState('');
  const [feedbackType, setFeedbackType] = useState<'comment' | 'issue'>('comment');
  const [rejectText, setRejectText] = useState('');
  const [showReject, setShowReject] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const loadBoard = useCallback(async () => {
    try {
      setLoading(true);
      const data = await fetchAPI(`/boards/${boardId}`);
      setBoard(normalizeBoard(data));
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [boardId]);

  useEffect(() => { loadBoard(); }, [loadBoard]);

  const loadCardDetail = async (cardId: string) => {
    setLoadingDetail(true);
    try {
      const [checklistsData, commentsData] = await Promise.all([
        fetchAPI(`/boards/${boardId}/cards/${cardId}/checklists`),
        fetchAPI(`/boards/${boardId}/cards/${cardId}/comments`),
      ]);
      const checklists = normalizeChecklists(Array.isArray(checklistsData) ? checklistsData : []);
      const comments = normalizeComments(Array.isArray(commentsData) ? commentsData : []);
      setSelectedCard((prev) => prev && prev.id === cardId ? { ...prev, checklists, comments } : prev);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingDetail(false);
    }
  };

  const updateCardUatStatus = async (cardId: string, status: string) => {
    try {
      await fetchAPI(`/boards/${boardId}/cards/${cardId}`, {
        method: 'PATCH',
        body: JSON.stringify({ uat_status: status }),
      });
      const updateCard = (card: Card) => ({ ...card, uat_status: status });
      setSelectedCard((prev) => prev && prev.id === cardId ? updateCard(prev) : prev);
      setBoard((prev) => prev ? {
        ...prev,
        lists: prev.lists.map((l) => ({
          ...l,
          cards: l.cards.map((c) => c.id === cardId ? updateCard(c) : c),
        })),
      } : prev);
      toast(`Status updated to ${status.replace('_', ' ')}`);
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const submitFeedback = async (cardId: string, type: string, message: string) => {
    if (!message.trim()) return;
    setSubmitting(true);
    try {
      await fetchAPI(`/boards/${boardId}/cards/${cardId}/comments`, {
        method: 'POST',
        body: JSON.stringify({ content: message.trim(), type }),
      });
      loadCardDetail(cardId);
      setFeedbackText('');
      toast('Feedback submitted');
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleApprove = async (cardId: string) => {
    setSubmitting(true);
    try {
      await fetchAPI(`/boards/${boardId}/cards/${cardId}/comments`, {
        method: 'POST',
        body: JSON.stringify({ content: 'Task approved', type: 'approval' }),
      });
      await updateCardUatStatus(cardId, 'approved');
      loadCardDetail(cardId);
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReject = async (cardId: string) => {
    if (!rejectText.trim()) {
      toast('Please provide a reason for rejection', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await fetchAPI(`/boards/${boardId}/cards/${cardId}/comments`, {
        method: 'POST',
        body: JSON.stringify({ content: rejectText.trim(), type: 'rejection' }),
      });
      await updateCardUatStatus(cardId, 'rejected');
      setRejectText('');
      setShowReject(false);
      loadCardDetail(cardId);
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const openCard = (card: Card) => {
    setSelectedCard(card);
    setFeedbackText('');
    setFeedbackType('comment');
    setRejectText('');
    setShowReject(false);
    loadCardDetail(card.id);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full bg-primary">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-accent-violet/30 border-t-accent-violet rounded-full animate-spin" />
          <span className="text-sm text-muted">Loading board…</span>
        </div>
      </div>
    );
  }

  if (!board) {
    return (
      <div className="flex items-center justify-center h-full bg-primary text-secondary">
        Board not found
      </div>
    );
  }

  const selectedListTitle = selectedCard
    ? board.lists.find((l) => l.id === selectedCard.list_id)?.title || ''
    : '';

  return (
    <div className="flex flex-col h-full bg-primary">
      <div className="h-12 flex items-center justify-between px-4 lg:px-6 border-b border-subtle bg-secondary flex-shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={() => navigate('/portal')}
            className="p-1.5 rounded-lg text-secondary hover:text-bright hover:bg-tertiary transition flex-shrink-0"
          >
            <ArrowLeft size={16} />
          </button>
          <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: board.background || '#7C3AED' }} />
          <h2 className="text-sm font-semibold text-bright truncate">{board.title}</h2>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-muted">
          <Eye size={14} />
          <span className="hidden sm:inline">Read-only view</span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 lg:p-6">
        <div className="max-w-3xl mx-auto">
          {board.lists.map((list) => (
            <div key={list.id} className="mb-8">
              <div className="flex items-center gap-3 mb-3">
                <h3 className="text-xs font-semibold text-secondary uppercase tracking-wider flex-shrink-0">
                  {list.title}
                </h3>
                <span className="text-[11px] text-muted bg-elevated px-1.5 py-0.5 rounded flex-shrink-0">
                  {list.cards?.length ?? 0}
                </span>
                <div className="flex-1 h-px bg-subtle" />
              </div>

              <div className="space-y-2">
                {(list.cards || []).map((card) => {
                  const overdue = card.due_date && isPast(parseISO(card.due_date));
                  return (
                    <motion.div
                      key={card.id}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ type: 'spring', stiffness: 400, damping: 30, duration: 0.2 }}
                      onClick={() => openCard(card)}
                      className="group p-3 bg-tertiary rounded-xl border border-subtle cursor-pointer hover:border-default hover:bg-elevated transition-all duration-150"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {card.uat_status ? (
                          <UatBadge status={card.uat_status} />
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium text-muted bg-elevated">
                            No UAT
                          </span>
                        )}
                        <span className="text-sm font-medium text-bright truncate">
                          {card.title}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 mt-2 text-[11px] text-muted">
                        {card.labels?.length > 0 && (
                          <>
                            {card.labels.map((label) => (
                              <span
                                key={label.id}
                                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-lg text-[10px] font-medium text-primary"
                                style={{ backgroundColor: label.color + '33' }}
                              >
                                <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: label.color }} />
                                {label.name}
                              </span>
                            ))}
                          </>
                        )}
                        {card.due_date && (
                          <span className={`flex items-center gap-1 ${overdue ? 'text-accent-red' : ''}`}>
                            <CalendarDays size={10} />
                            {format(parseISO(card.due_date), 'MMM d')}
                          </span>
                        )}
                        {card.members?.length > 0 && (
                          <span className="flex items-center gap-1">
                            <Users size={10} />
                            {card.members.map((m) => m.name).join(', ')}
                          </span>
                        )}
                      </div>
                    </motion.div>
                  );
                })}
                {(list.cards || []).length === 0 && (
                  <p className="py-4 text-center text-xs text-muted">No cards</p>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      <AnimatePresence>
        {selectedCard && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 z-50 bg-black/60"
              onClick={() => setSelectedCard(null)}
            />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 300, damping: 30 }}
              className="fixed right-0 top-0 bottom-0 z-50 w-full max-w-[560px] bg-secondary border-l border-subtle shadow-2xl overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="sticky top-0 z-10 bg-secondary px-6 py-4 border-b border-subtle flex items-center justify-end">
                <button
                  onClick={() => setSelectedCard(null)}
                  className="p-1.5 rounded-lg text-muted hover:text-bright hover:bg-tertiary transition"
                >
                  <X size={16} />
                </button>
              </div>

              {loadingDetail && (
                <div className="px-6 py-3 space-y-2">
                  <div className="skeleton h-6 rounded w-3/4" />
                  <div className="skeleton h-3 rounded w-1/3" />
                </div>
              )}

              <div className="px-6 py-5 space-y-5">
                <div>
                  <h2 className="text-lg font-semibold text-bright leading-snug">
                    {selectedCard.title}
                  </h2>
                  <p className="text-xs text-muted mt-1">
                    in list "{selectedListTitle}"
                  </p>
                </div>

                <div className="border-t border-subtle pt-5">
                  <div className="section-label flex items-center gap-1.5 mb-4">
                    <ClipboardCheck size={12} /> Details
                  </div>

                  <div className="space-y-4">
                    <div>
                      <label className="block text-[11px] font-medium text-muted uppercase tracking-wider mb-1.5">
                        Description
                      </label>
                      <div className="text-sm text-primary leading-relaxed whitespace-pre-wrap min-h-[32px]">
                        {selectedCard.description || <span className="text-muted italic">No description</span>}
                      </div>
                    </div>

                    <div>
                      <label className="flex items-center gap-1.5 text-[11px] font-medium text-muted uppercase tracking-wider mb-1.5">
                        <CalendarDays size={11} /> Due Date
                      </label>
                      {selectedCard.due_date ? (
                        <span className={`text-sm ${isPast(parseISO(selectedCard.due_date)) ? 'text-accent-red' : 'text-primary'}`}>
                          {format(parseISO(selectedCard.due_date), 'MMMM d, yyyy')}
                        </span>
                      ) : (
                        <span className="text-sm text-muted">Not set</span>
                      )}
                    </div>

                    <div>
                      <label className="flex items-center gap-1.5 text-[11px] font-medium text-muted uppercase tracking-wider mb-1.5">
                        <Tag size={11} /> Labels
                      </label>
                      {(selectedCard.labels || []).length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {selectedCard.labels.map((label) => (
                            <span
                              key={label.id}
                              className="px-2.5 py-1 rounded-lg text-xs font-medium text-primary"
                              style={{ backgroundColor: label.color + '33' }}
                            >
                              {label.name}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-sm text-muted">None</span>
                      )}
                    </div>

                    <div>
                      <label className="flex items-center gap-1.5 text-[11px] font-medium text-muted uppercase tracking-wider mb-1.5">
                        <Users size={11} /> Members
                      </label>
                      {(selectedCard.members || []).length > 0 ? (
                        <div className="flex flex-wrap gap-2">
                          {selectedCard.members.map((member) => (
                            <div key={member.id} className="flex items-center gap-1.5 text-sm text-primary">
                              <div className="w-5 h-5 rounded-full bg-accent-violet/20 flex items-center justify-center text-[9px] font-bold text-accent-violet">
                                {getInitials(member.name)}
                              </div>
                              {member.name}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <span className="text-sm text-muted">Unassigned</span>
                      )}
                    </div>

                    <div>
                      <label className="flex items-center gap-1.5 text-[11px] font-medium text-muted uppercase tracking-wider mb-1.5">
                        <CheckSquare size={11} /> Checklist
                      </label>
                      {(selectedCard.checklists || []).map((cl) => {
                        const total = cl.items?.length ?? 0;
                        const done = cl.items?.filter((i) => i.checked)?.length ?? 0;
                        const pct = total > 0 ? Math.round((done / total) * 100) : 0;
                        return (
                          <div key={cl.id} className="bg-tertiary rounded-xl p-3 mb-2">
                            <div className="flex items-center justify-between mb-2">
                              <span className="text-xs font-medium text-primary">{cl.title}</span>
                              <span className="text-[11px] text-muted">{done}/{total}</span>
                            </div>
                            {total > 0 && (
                              <div className="w-full h-1 bg-elevated rounded-full mb-2 overflow-hidden">
                                <motion.div
                                  initial={{ width: 0 }}
                                  animate={{ width: `${pct}%` }}
                                  transition={{ duration: 0.3 }}
                                  className="h-full rounded-full"
                                  style={{ backgroundColor: pct === 100 ? '#10B981' : '#7C3AED' }}
                                />
                              </div>
                            )}
                            <div className="space-y-1">
                              {(cl.items || []).map((it) => (
                                <div key={it.id} className="flex items-center gap-2 py-0.5">
                                  <div className={`w-3.5 h-3.5 rounded border flex items-center justify-center flex-shrink-0 ${it.checked ? 'bg-accent-green/20 border-accent-green/40' : 'border-subtle bg-elevated'}`}>
                                    {it.checked && <CheckCircle2 size={10} className="text-accent-green" />}
                                  </div>
                                  <span className={`text-xs ${it.checked ? 'line-through text-muted' : 'text-primary'}`}>
                                    {it.text}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                      {(!selectedCard.checklists || selectedCard.checklists.length === 0) && !loadingDetail && (
                        <span className="text-sm text-muted">No checklists</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="border-t border-subtle pt-5">
                  <div className="section-label flex items-center gap-1.5 mb-3">
                    <ClipboardCheck size={12} /> UAT Status
                  </div>

                  <div className="flex items-center gap-2 mb-3">
                    <span className="text-xs text-muted">Current:</span>
                    {selectedCard.uat_status ? (
                      <UatBadge status={selectedCard.uat_status} />
                    ) : (
                      <span className="text-xs text-muted italic">Not set</span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => updateCardUatStatus(selectedCard.id, 'pending')}
                      disabled={submitting}
                      className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-accent-amber/10 text-accent-amber hover:bg-accent-amber/20 transition disabled:opacity-50"
                    >
                      <AlertTriangle size={13} /> Ready for Test
                    </button>
                    <button
                      onClick={() => updateCardUatStatus(selectedCard.id, 'in_test')}
                      disabled={submitting}
                      className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-accent-cyan/10 text-accent-cyan hover:bg-accent-cyan/20 transition disabled:opacity-50"
                    >
                      <Play size={13} /> Start Testing
                    </button>
                    <button
                      onClick={() => handleApprove(selectedCard.id)}
                      disabled={submitting}
                      className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-gradient-to-r from-accent-green to-emerald-400 text-white hover:opacity-90 transition disabled:opacity-50"
                    >
                      <CheckCircle2 size={13} /> Approve
                    </button>
                    <button
                      onClick={() => setShowReject(true)}
                      disabled={submitting}
                      className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-gradient-to-r from-accent-red to-rose-400 text-white hover:opacity-90 transition disabled:opacity-50"
                    >
                      <XCircle size={13} /> Reject
                    </button>
                  </div>

                  <AnimatePresence>
                    {showReject && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.2 }}
                        className="mt-3 overflow-hidden"
                      >
                        <textarea
                          value={rejectText}
                          onChange={(e) => setRejectText(e.target.value)}
                          placeholder="Reason for rejection (required)…"
                          rows={3}
                          className="input-field w-full resize-none !border-accent-red/20 focus:!border-accent-red/40"
                        />
                        <div className="flex items-center gap-2 mt-2">
                          <button
                            onClick={() => handleReject(selectedCard.id)}
                            disabled={submitting || !rejectText.trim()}
                            className="bg-gradient-to-r from-accent-red to-rose-400 text-white text-xs py-2 px-4 rounded-lg font-semibold hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5"
                          >
                            {submitting ? <div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <XCircle size={13} />}
                            Confirm Reject
                          </button>
                          <button
                            onClick={() => { setShowReject(false); setRejectText(''); }}
                            className="btn-ghost text-xs py-2 px-3"
                          >
                            Cancel
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                <div className="border-t border-subtle pt-5">
                  <div className="section-label flex items-center gap-1.5 mb-3">
                    <MessageSquare size={12} /> Feedback
                  </div>

                  <div className="flex items-end gap-2">
                    <select
                      value={feedbackType}
                      onChange={(e) => setFeedbackType(e.target.value as 'comment' | 'issue')}
                      className="input-field w-auto text-xs py-2 [color-scheme:dark]"
                    >
                      <option value="comment">Comment</option>
                      <option value="issue">Issue</option>
                    </select>
                    <textarea
                      value={feedbackText}
                      onChange={(e) => setFeedbackText(e.target.value)}
                      placeholder="Write your feedback…"
                      rows={2}
                      className="input-field flex-1 resize-none"
                    />
                    <button
                      onClick={() => submitFeedback(selectedCard.id, feedbackType, feedbackText)}
                      disabled={submitting || !feedbackText.trim()}
                      className="btn-primary py-2 px-3 self-end disabled:opacity-50 disabled:cursor-not-allowed flex-shrink-0"
                    >
                      {submitting ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <Send size={14} />}
                    </button>
                  </div>
                </div>

                <div className="border-t border-subtle pt-5">
                  <div className="section-label flex items-center gap-1.5 mb-3">
                    <Clock size={12} /> History
                  </div>

                  <div className="space-y-3">
                    {(selectedCard.comments || []).map((comment) => (
                      <motion.div key={comment.id} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-medium text-bright">{comment.userName || 'User'}</span>
                          <FeedbackBadge type={comment.type} />
                          <span className="text-muted">
                            {timeAgo(comment.createdAt)}
                          </span>
                        </div>
                        <p className="text-sm text-primary mt-1 break-words">{comment.content}</p>
                      </motion.div>
                    ))}
                    {(selectedCard.comments || []).length === 0 && !loadingDetail && (
                      <p className="text-xs text-muted py-1">No feedback yet</p>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
