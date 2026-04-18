import { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import { ArrowUpDown, Filter, Search, Check, X } from 'lucide-react';
import { fetchAPI } from '../lib/api';
import { toast } from '../components/ToastContainer';

interface Card {
  id: string; title: string; description: string; position: number; list_id: string;
  labels: { id: string; name: string; color: string }[];
  due_date: string | null;
  members: { id: string; name: string }[];
}
interface List { id: string; title: string; position: number; cards: Card[]; }

type SortKey = 'title' | 'list' | 'dueDate' | 'members';
type SortDir = 'asc' | 'desc';

export default function TableView({ lists, boardId, onUpdate }: { lists: List[]; boardId: string; onUpdate: () => void }) {
  const [sortKey, setSortKey] = useState<SortKey>('title');
  const [sortDir, setSortDir] = useState<SortDir>('asc');
  const [filterList, setFilterList] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [editingCell, setEditingCell] = useState<{ cardId: string; field: string } | null>(null);
  const [editValue, setEditValue] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkStatus, setBulkStatus] = useState('');

  const allCards = useMemo(() => {
    const cards: (Card & { listTitle: string })[] = [];
    for (const list of lists) {
      for (const card of list.cards || []) {
        cards.push({ ...card, listTitle: list.title });
      }
    }
    return cards;
  }, [lists]);

  const filtered = useMemo(() => {
    let result = allCards;
    if (filterList !== 'all') result = result.filter((c) => c.list_id === filterList);
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter((c) => (c.title || '').toLowerCase().includes(q) || (c.description || '').toLowerCase().includes(q));
    }
    result.sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case 'title': cmp = (a.title || '').localeCompare(b.title || ''); break;
        case 'list': cmp = a.listTitle.localeCompare(b.listTitle); break;
        case 'dueDate': cmp = (a.due_date || '').localeCompare(b.due_date || ''); break;
        case 'members': cmp = (a.members?.length || 0) - (b.members?.length || 0); break;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return result;
  }, [allCards, filterList, search, sortKey, sortDir]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir((d) => d === 'asc' ? 'desc' : 'asc');
    else { setSortKey(key); setSortDir('asc'); }
  };

  const SortIcon = ({ col }: { col: SortKey }) => (
    <ArrowUpDown size={12} className={`inline ml-1 ${sortKey === col ? 'text-accent-blue' : 'text-white/15'}`} />
  );

  const startEdit = (cardId: string, field: string, value: string) => {
    setEditingCell({ cardId, field });
    setEditValue(value);
  };

  const saveEdit = async () => {
    if (!editingCell) return;
    const { cardId, field } = editingCell;
    try {
      const payload: Record<string, any> = {};
      if (field === 'title') payload.title = editValue;
      else if (field === 'dueDate') payload.dueDate = editValue || null;
      if (Object.keys(payload).length > 0) {
        await fetchAPI(`/boards/${boardId}/cards/${cardId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        toast('Updated');
        onUpdate();
      }
    } catch (err: any) {
      toast(err.message, 'error');
    }
    setEditingCell(null);
  };

  const cancelEdit = () => setEditingCell(null);

  const toggleSelect = (cardId: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(cardId)) next.delete(cardId); else next.add(cardId);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selected.size === filtered.length) setSelected(new Set());
    else setSelected(new Set(filtered.map((c) => c.id)));
  };

  const bulkMove = async () => {
    if (!bulkStatus || selected.size === 0) return;
    try {
      await Promise.all(
        Array.from(selected).map((cardId) =>
          fetchAPI(`/boards/${boardId}/cards/${cardId}`, {
            method: 'PATCH',
            body: JSON.stringify({ listId: bulkStatus }),
          })
        )
      );
      toast(`Moved ${selected.size} task${selected.size > 1 ? 's' : ''}`);
      setSelected(new Set());
      setBulkStatus('');
      onUpdate();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  return (
    <div className="h-full flex flex-col p-4">
      <div className="flex items-center gap-3 mb-4 flex-wrap">
        <div className="relative flex-1 max-w-xs">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/20" />
          <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Filter tasks..." className="w-full pl-8 pr-3 py-2 bg-white/[0.03] border border-white/[0.06] rounded-lg text-sm text-white placeholder-white/25 outline-none focus:border-accent-blue/30 transition-all" />
        </div>
        <div className="flex items-center gap-2">
          <Filter size={14} className="text-white/25" />
          <select value={filterList} onChange={(e) => setFilterList(e.target.value)} className="bg-white/[0.03] border border-white/[0.06] rounded-lg text-sm text-white px-3 py-2 outline-none [color-scheme:dark]">
            <option value="all">All Lists</option>
            {lists.map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}
          </select>
        </div>
        {selected.size > 0 && (
          <div className="flex items-center gap-2 ml-2">
            <span className="text-xs text-accent-blue font-medium">{selected.size} selected</span>
            <select value={bulkStatus} onChange={(e) => setBulkStatus(e.target.value)} className="bg-white/[0.03] border border-white/[0.06] rounded-lg text-xs text-white px-2 py-1.5 outline-none [color-scheme:dark]">
              <option value="">Move to...</option>
              {lists.map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}
            </select>
            {bulkStatus && (
              <button onClick={bulkMove} className="btn-primary text-xs py-1 px-2">Move</button>
            )}
          </div>
        )}
        <span className="text-xs text-white/25 ml-auto">{filtered.length} task{filtered.length !== 1 ? 's' : ''}</span>
      </div>

      <div className="flex-1 overflow-auto rounded-xl border border-white/[0.06]">
        <table className="w-full text-sm">
          <thead className="sticky top-0 z-10">
            <tr className="bg-surface-2 text-white/50 text-left">
              <th className="px-3 py-3 w-10">
                <input type="checkbox" checked={selected.size === filtered.length && filtered.length > 0} onChange={toggleSelectAll} className="w-4 h-4 rounded border-white/20 bg-white/[0.04]" />
              </th>
              <th className="px-4 py-3 font-medium cursor-pointer select-none" onClick={() => toggleSort('title')}>Task <SortIcon col="title" /></th>
              <th className="px-4 py-3 font-medium cursor-pointer select-none" onClick={() => toggleSort('list')}>Status <SortIcon col="list" /></th>
              <th className="px-4 py-3 font-medium cursor-pointer select-none" onClick={() => toggleSort('dueDate')}>Due Date <SortIcon col="dueDate" /></th>
              <th className="px-4 py-3 font-medium">Labels</th>
              <th className="px-4 py-3 font-medium cursor-pointer select-none" onClick={() => toggleSort('members')}>Assignees <SortIcon col="members" /></th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((card, i) => (
              <motion.tr key={card.id} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.02 }}
                className={`border-t border-white/[0.04] hover:bg-white/[0.02] transition-colors ${selected.has(card.id) ? 'bg-accent-blue/[0.04]' : ''}`}
              >
                <td className="px-3 py-3">
                  <input type="checkbox" checked={selected.has(card.id)} onChange={() => toggleSelect(card.id)} className="w-4 h-4 rounded border-white/20 bg-white/[0.04]" />
                </td>
                <td className="px-4 py-3">
                  {editingCell?.cardId === card.id && editingCell.field === 'title' ? (
                    <div className="flex items-center gap-1">
                      <input type="text" value={editValue} onChange={(e) => setEditValue(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') saveEdit(); if (e.key === 'Escape') cancelEdit(); }} autoFocus className="flex-1 px-2 py-1 bg-white/[0.06] border border-accent-blue/30 rounded text-white text-sm outline-none" />
                      <button onClick={saveEdit} className="text-emerald-400 hover:text-emerald-300"><Check size={14} /></button>
                      <button onClick={cancelEdit} className="text-white/30 hover:text-white/60"><X size={14} /></button>
                    </div>
                  ) : (
                    <span className="text-white/90 font-medium cursor-pointer hover:text-white transition" onDoubleClick={() => startEdit(card.id, 'title', card.title)}>{card.title}</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <span className="px-2.5 py-1 rounded-lg text-xs font-medium bg-white/[0.06] text-white/60">{card.listTitle}</span>
                </td>
                <td className="px-4 py-3">
                  {editingCell?.cardId === card.id && editingCell.field === 'dueDate' ? (
                    <div className="flex items-center gap-1">
                      <input type="date" value={editValue} onChange={(e) => setEditValue(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') cancelEdit(); }} autoFocus className="px-2 py-1 bg-white/[0.06] border border-accent-blue/30 rounded text-white text-sm outline-none [color-scheme:dark]" />
                      <button onClick={saveEdit} className="text-emerald-400 hover:text-emerald-300"><Check size={14} /></button>
                      <button onClick={cancelEdit} className="text-white/30 hover:text-white/60"><X size={14} /></button>
                    </div>
                  ) : (
                    <span className={`cursor-pointer hover:text-white transition ${card.due_date ? 'text-white/50' : 'text-white/20'}`} onDoubleClick={() => startEdit(card.id, 'dueDate', card.due_date ? card.due_date.split('T')[0] : '')}>
                      {card.due_date ? new Date(card.due_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '—'}
                    </span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <div className="flex gap-1 flex-wrap">
                    {(card.labels || []).map((l) => (
                      <span key={l.id} className="px-2 py-0.5 rounded-md text-[11px] text-white font-medium" style={{ backgroundColor: l.color + 'cc' }}>{l.name}</span>
                    ))}
                  </div>
                </td>
                <td className="px-4 py-3">
                  <div className="flex -space-x-1.5">
                    {(card.members || []).slice(0, 3).map((m) => (
                      <div key={m.id} className="w-6 h-6 rounded-full bg-gradient-to-br from-accent-blue to-accent-purple flex items-center justify-center text-[9px] font-bold text-white ring-2 ring-surface-0" title={m.name}>
                        {(m.name || 'U').split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2)}
                      </div>
                    ))}
                    {(card.members?.length || 0) > 3 && (
                      <div className="w-6 h-6 rounded-full bg-surface-4 flex items-center justify-center text-[9px] text-white/60 ring-2 ring-surface-0">+{(card.members?.length || 0) - 3}</div>
                    )}
                  </div>
                </td>
              </motion.tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-12 text-center text-white/20">No tasks found</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
