import { useEffect, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { fetchAPI } from '../lib/api';
import { toast } from '../components/ToastContainer';
import { format, parseISO, differenceInDays } from 'date-fns';
import { Plus, Trash2, Play, CheckCircle, Zap, X, Target, ListTodo } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';

interface Sprint {
  id: string; boardId: string; name: string; goal?: string;
  startDate?: string; endDate?: string; status: string;
  createdAt: string;
}
interface Card { id: string; title: string; list_id: string; due_date: string | null; }
interface List { id: string; title: string; cards: Card[]; }

export default function SprintsView({ boardId, lists }: { boardId: string; lists: List[] }) {
  const [sprints, setSprints] = useState<Sprint[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [goal, setGoal] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [creating, setCreating] = useState(false);
  const [expandedSprint, setExpandedSprint] = useState<string | null>(null);
  const [sprintCards, setSprintCards] = useState<Record<string, any[]>>({});
  const [showAddCard, setShowAddCard] = useState<string | null>(null);
  const [addCardId, setAddCardId] = useState('');

  const loadSprints = useCallback(async () => {
    try {
      const data = await fetchAPI(`/boards/${boardId}/sprints`);
      setSprints(Array.isArray(data) ? data : []);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  }, [boardId]);

  useEffect(() => { loadSprints(); }, [loadSprints]);

  const loadSprintCards = async (sprintId: string) => {
    try {
      const sprint = sprints.find((s) => s.id === sprintId);
      if (!sprint) return;
      const data = await fetchAPI(`/boards/${boardId}`);
      const board = data.board || data;
      const allCards = (board.lists || []).flatMap((l: any) => (l.cards || []).map((c: any) => ({ ...c, listTitle: l.title })));
      const sprintStartDate = sprint.startDate ? parseISO(sprint.startDate) : null;
      const sprintEndDate = sprint.endDate ? parseISO(sprint.endDate) : null;
      const inRange = allCards.filter((c: any) => {
        if (!c.dueDate || !sprintStartDate || !sprintEndDate) return false;
        const d = parseISO(c.dueDate);
        return d >= sprintStartDate && d <= sprintEndDate;
      });
      setSprintCards((prev) => ({ ...prev, [sprintId]: inRange }));
    } catch (err) { console.error(err); }
  };

  const toggleExpand = (sprintId: string) => {
    if (expandedSprint === sprintId) { setExpandedSprint(null); return; }
    setExpandedSprint(sprintId);
    loadSprintCards(sprintId);
  };

  const createSprint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !startDate || !endDate) return;
    setCreating(true);
    try {
      await fetchAPI(`/boards/${boardId}/sprints`, {
        method: 'POST',
        body: JSON.stringify({ name: name.trim(), goal: goal.trim(), startDate: new Date(startDate).toISOString(), endDate: new Date(endDate).toISOString() }),
      });
      toast('Sprint created'); setShowCreate(false); setName(''); setGoal(''); setStartDate(''); setEndDate('');
      loadSprints();
    } catch (err: any) { toast(err.message, 'error'); }
    finally { setCreating(false); }
  };

  const updateSprintStatus = async (sprintId: string, status: string) => {
    try {
      await fetchAPI(`/boards/${boardId}/sprints/${sprintId}`, { method: 'PATCH', body: JSON.stringify({ status }) });
      toast(`Sprint ${status}`); loadSprints();
    } catch (err: any) { toast(err.message, 'error'); }
  };

  const deleteSprint = async (sprintId: string) => {
    try {
      await fetchAPI(`/boards/${boardId}/sprints/${sprintId}`, { method: 'DELETE' });
      toast('Sprint deleted'); loadSprints();
    } catch (err: any) { toast(err.message, 'error'); }
  };

  const addCardToSprint = async (sprintId: string) => {
    if (!addCardId) return;
    try {
      await fetchAPI(`/boards/${boardId}/sprints/${sprintId}/cards`, {
        method: 'POST', body: JSON.stringify({ cardId: addCardId }),
      });
      toast('Card added to sprint'); setShowAddCard(null); setAddCardId('');
      loadSprintCards(sprintId);
    } catch (err: any) { toast(err.message, 'error'); }
  };

  const removeCardFromSprint = async (sprintId: string, cardId: string) => {
    try {
      await fetchAPI(`/boards/${boardId}/sprints/${sprintId}/cards/${cardId}`, { method: 'DELETE' });
      toast('Card removed'); loadSprintCards(sprintId);
    } catch (err: any) { toast(err.message, 'error'); }
  };

  const getBurndownData = (sprint: Sprint, cards: any[]) => {
    if (!sprint.startDate || !sprint.endDate || cards.length === 0) return [];
    const start = parseISO(sprint.startDate);
    const end = parseISO(sprint.endDate);
    const totalDays = Math.max(differenceInDays(end, start), 1);
    const total = cards.length;
    const doneCards = cards.filter((c: any) => c.listTitle?.toLowerCase().includes('done')).length;
    const points: { day: string; ideal: number; actual: number }[] = [];
    for (let d = 0; d <= totalDays; d++) {
      const date = new Date(start); date.setDate(date.getDate() + d);
      points.push({ day: format(date, 'MMM d'), ideal: Math.round(total * (1 - d / totalDays)), actual: d === totalDays ? total - doneCards : total });
    }
    return points;
  };

  const statusConfig: Record<string, { color: string; icon: any; label: string }> = {
    planned: { color: 'bg-elevated text-text-secondary', icon: <Target size={12} />, label: 'Planned' },
    active: { color: 'bg-accent-violet/15 text-accent-violet', icon: <Play size={12} />, label: 'Active' },
    completed: { color: 'bg-accent-green/15 text-accent-green', icon: <CheckCircle size={12} />, label: 'Completed' },
  };

  const allCards = lists.flatMap((l) => (l.cards || []).map((c) => ({ ...c, listTitle: l.title })));

  if (loading) return <div className="h-full flex items-center justify-center"><div className="w-8 h-8 border-2 border-accent-violet/30 border-t-accent-violet rounded-full animate-spin" /></div>;

  return (
    <div className="h-full overflow-y-auto p-4 lg:p-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2"><Zap size={18} className="text-text-muted" /><h3 className="text-lg font-semibold text-text-primary">Sprints</h3></div>
        <button onClick={() => setShowCreate(true)} className="btn-primary flex items-center gap-1.5 text-xs"><Plus size={14} /> New Sprint</button>
      </div>

      <AnimatePresence>
        {showCreate && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.2 }} className="card p-5 mb-4 overflow-hidden">
            <div className="flex items-center justify-between mb-4">
              <h4 className="text-sm font-semibold text-text-primary">Create Sprint</h4>
              <button onClick={() => setShowCreate(false)} className="p-1 rounded text-text-muted hover:text-text-secondary transition-colors duration-150"><X size={16} /></button>
            </div>
            <form onSubmit={createSprint} className="space-y-3">
              <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Sprint name (e.g. Sprint 1)" className="input-field" required />
              <input type="text" value={goal} onChange={(e) => setGoal(e.target.value)} placeholder="Sprint goal (optional)" className="input-field" />
              <div className="grid grid-cols-2 gap-3">
                <div><label className="section-label">Start Date</label><input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="input-field [color-scheme:dark]" required /></div>
                <div><label className="section-label">End Date</label><input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="input-field [color-scheme:dark]" required /></div>
              </div>
              <button type="submit" disabled={creating} className="btn-primary">{creating ? 'Creating...' : 'Create Sprint'}</button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {sprints.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-text-muted"><Zap size={40} className="mb-3 opacity-30" /><p>No sprints yet. Create your first sprint!</p></div>
      ) : (
        <div className="space-y-3">
          {sprints.map((sprint, i) => {
            const sc = statusConfig[sprint.status] || statusConfig.planned;
            const cards = sprintCards[sprint.id] || [];
            const burndown = getBurndownData(sprint, cards);
            const isExpanded = expandedSprint === sprint.id;
            const doneCount = cards.filter((c: any) => c.listTitle?.toLowerCase().includes('done')).length;
            const pct = cards.length > 0 ? Math.round((doneCount / cards.length) * 100) : 0;
            return (
              <motion.div key={sprint.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05, duration: 0.2 }} className="card overflow-hidden">
                <div className="p-5 cursor-pointer" onClick={() => toggleExpand(sprint.id)}>
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <h4 className="text-sm font-semibold text-text-primary">{sprint.name}</h4>
                      {sprint.goal && <p className="text-xs text-text-muted mt-1">{sprint.goal}</p>}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold ${sc.color}`}>{sc.icon} {sc.label}</span>
                      <button onClick={(e) => { e.stopPropagation(); deleteSprint(sprint.id); }} className="p-1 rounded text-text-muted hover:text-accent-red transition-colors duration-150"><Trash2 size={14} /></button>
                    </div>
                  </div>
                  {(sprint.startDate || sprint.endDate) && (
                    <div className="flex items-center gap-3 text-xs text-text-muted mb-3">
                      {sprint.startDate && <span>{format(parseISO(sprint.startDate), 'MMM d')}</span>}
                      {sprint.startDate && sprint.endDate && <span>→</span>}
                      {sprint.endDate && <span>{format(parseISO(sprint.endDate), 'MMM d, yyyy')}</span>}
                    </div>
                  )}
                  {cards.length > 0 && (
                    <div className="mb-2">
                      <div className="flex justify-between text-xs mb-1"><span className="text-text-muted">{doneCount}/{cards.length} tasks</span><span className="text-text-secondary">{pct}%</span></div>
                      <div className="h-1.5 bg-elevated rounded-full overflow-hidden"><div className="h-full rounded-full bg-gradient-brand transition-all" style={{ width: `${pct}%` }} /></div>
                    </div>
                  )}
                  <div className="flex gap-2">
                    {sprint.status === 'planned' && <button onClick={(e) => { e.stopPropagation(); updateSprintStatus(sprint.id, 'active'); }} className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-accent-violet/10 text-accent-violet hover:bg-accent-violet/20 transition-colors duration-150"><Play size={12} /> Start</button>}
                    {sprint.status === 'active' && <button onClick={(e) => { e.stopPropagation(); updateSprintStatus(sprint.id, 'completed'); }} className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-accent-green/10 text-accent-green hover:bg-accent-green/20 transition-colors duration-150"><CheckCircle size={12} /> Complete</button>}
                  </div>
                </div>

                <AnimatePresence>
                  {isExpanded && (
                    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2 }} className="border-t border-subtle overflow-hidden">
                      <div className="p-5 space-y-4">
                        {burndown.length > 0 && (
                          <div>
                            <h5 className="section-label">Burndown Chart</h5>
                            <ResponsiveContainer width="100%" height={160}>
                              <BarChart data={burndown}>
                                <CartesianGrid strokeDasharray="3 3" stroke="rgba(124,58,237,0.1)" />
                                <XAxis dataKey="day" tick={{ fontSize: 10, fill: '#555570' }} axisLine={false} tickLine={false} />
                                <YAxis tick={{ fontSize: 10, fill: '#555570' }} axisLine={false} tickLine={false} />
                                <Tooltip contentStyle={{ background: '#1E1E38', border: '1px solid rgba(124,58,237,0.2)', borderRadius: 12, fontSize: 11, color: '#F5F5FF' }} />
                                <Bar dataKey="ideal" fill="rgba(124,58,237,0.15)" radius={[2, 2, 0, 0]} name="Ideal" />
                                <Bar dataKey="actual" fill="#7C3AED" radius={[2, 2, 0, 0]} name="Remaining" />
                              </BarChart>
                            </ResponsiveContainer>
                          </div>
                        )}

                        <div>
                          <div className="flex items-center justify-between mb-3">
                            <h5 className="section-label flex items-center gap-1.5"><ListTodo size={12} /> Sprint Backlog ({cards.length})</h5>
                            <button onClick={() => setShowAddCard(showAddCard === sprint.id ? null : sprint.id)} className="flex items-center gap-1 text-xs text-accent-violet hover:text-accent-cyan transition-colors duration-150"><Plus size={12} /> Add Task</button>
                          </div>

                          {showAddCard === sprint.id && (
                            <div className="flex gap-2 mb-3">
                              <select value={addCardId} onChange={(e) => setAddCardId(e.target.value)} className="input-field flex-1 text-xs [color-scheme:dark]">
                                <option value="">Select a task...</option>
                                {allCards.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
                              </select>
                              <button onClick={() => addCardToSprint(sprint.id)} className="btn-primary text-xs py-1 px-3">Add</button>
                            </div>
                          )}

                          <div className="space-y-1.5 max-h-48 overflow-y-auto">
                            {cards.length > 0 ? cards.map((card: any) => (
                              <div key={card.id} className="flex items-center justify-between px-3 py-2 bg-secondary rounded-lg border border-subtle">
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${card.listTitle?.toLowerCase().includes('done') ? 'bg-accent-green' : 'bg-accent-violet'}`} />
                                  <span className="text-sm text-text-secondary truncate">{card.title}</span>
                                </div>
                                <div className="flex items-center gap-2 flex-shrink-0">
                                  <span className="text-2xs text-text-muted">{card.listTitle}</span>
                                  <button onClick={() => removeCardFromSprint(sprint.id, card.id)} className="text-text-muted hover:text-accent-red transition-colors duration-150"><X size={12} /></button>
                                </div>
                              </div>
                            )) : (
                              <p className="text-xs text-text-muted py-4 text-center">No tasks in this sprint</p>
                            )}
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
