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
    <ArrowUpDown size={12} className={`inline ml-1 ${sortKey === col ? 'text-accent-violet' : 'text-text-muted'}`} />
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
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
          <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Filter tasks..." className="input-field pl-8" />
        </div>
        <div className="flex items-center gap-2">
          <Filter size={14} className="text-text-muted" />
          <select value={filterList} onChange={(e) => setFilterList(e.target.value)} className="input-field w-auto [color-scheme:dark]">
            <option value="all">All Lists</option>
            {lists.map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}
          </select>
        </div>
        {selected.size > 0 && (
          <div className="flex items-center gap-2 ml-2">
            <span className="text-xs text-accent-violet font-medium">{selected.size} selected</span>
            <select value={bulkStatus} onChange={(e) => setBulkStatus(e.target.value)} className="input-field w-auto text-xs py-1.5 [color-scheme:dark]">
              <option value="">Move to...</option>
              {lists.map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}
            </select>
            {bulkStatus && (
              <button onClick={bulkMove} className="btn-primary text-xs py-1 px-2">Move</button>
            )}
          </div>
        )}
        <span className="text-xs text-text-muted ml-auto">{filtered.length} task{filtered.length !== 1 ? 's' : ''}</span>
      </div>

      <div className="flex-1 overflow-auto card">
        <table className="w-full text-sm">
          <thead className="sticky top-0 z-10">
            <tr className="bg-secondary text-text-secondary text-left">
              <th className="px-3 py-3 w-10">
                <input type="checkbox" checked={selected.size === filtered.length && filtered.length > 0} onChange={toggleSelectAll} className="w-4 h-4 rounded" />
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
              <motion.tr key={card.id} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.02, duration: 0.2 }}
                className={`border-t border-subtle hover:bg-elevated transition-colors duration-150 ${selected.has(card.id) ? 'bg-accent-violet/[0.06]' : ''}`}
              >
                <td className="px-3 py-3">
                  <input type="checkbox" checked={selected.has(card.id)} onChange={() => toggleSelect(card.id)} className="w-4 h-4 rounded" />
                </td>
                <td className="px-4 py-3">
                  {editingCell?.cardId === card.id && editingCell.field === 'title' ? (
                    <div className="flex items-center gap-1">
                      <input type="text" value={editValue} onChange={(e) => setEditValue(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') saveEdit(); if (e.key === 'Escape') cancelEdit(); }} autoFocus className="flex-1 px-2 py-1 bg-elevated border border-accent-violet/30 rounded text-text-primary text-sm outline-none" />
                      <button onClick={saveEdit} className="text-accent-green hover:text-green-300"><Check size={14} /></button>
                      <button onClick={cancelEdit} className="text-text-muted hover:text-text-secondary"><X size={14} /></button>
                    </div>
                  ) : (
                    <span className="text-text-primary font-medium cursor-pointer hover:text-text-bright transition-colors duration-150" onDoubleClick={() => startEdit(card.id, 'title', card.title)}>{card.title}</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <span className="bg-elevated text-text-primary rounded-lg px-2 py-0.5 text-xs font-medium">{card.listTitle}</span>
                </td>
                <td className="px-4 py-3">
                  {editingCell?.cardId === card.id && editingCell.field === 'dueDate' ? (
                    <div className="flex items-center gap-1">
                      <input type="date" value={editValue} onChange={(e) => setEditValue(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') cancelEdit(); }} autoFocus className="px-2 py-1 bg-elevated border border-accent-violet/30 rounded text-text-primary text-sm outline-none [color-scheme:dark]" />
                      <button onClick={saveEdit} className="text-accent-green hover:text-green-300"><Check size={14} /></button>
                      <button onClick={cancelEdit} className="text-text-muted hover:text-text-secondary"><X size={14} /></button>
                    </div>
                  ) : (
                    <span className={`cursor-pointer hover:text-text-primary transition-colors duration-150 ${card.due_date ? 'text-text-secondary' : 'text-text-muted'}`} onDoubleClick={() => startEdit(card.id, 'dueDate', card.due_date ? card.due_date.split('T')[0] : '')}>
                      {card.due_date ? new Date(card.due_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '—'}
                    </span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <div className="flex gap-1 flex-wrap">
                    {(card.labels || []).map((l) => (
                      <span key={l.id} className="badge text-text-bright" style={{ backgroundColor: l.color + 'cc' }}>{l.name}</span>
                    ))}
                  </div>
                </td>
                <td className="px-4 py-3">
                  <div className="flex -space-x-1.5">
                    {(card.members || []).slice(0, 3).map((m) => (
                      <div key={m.id} className="w-6 h-6 rounded-full bg-gradient-brand flex items-center justify-center text-[9px] font-bold text-text-bright ring-2 ring-primary" title={m.name}>
                        {(m.name || 'U').split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2)}
                      </div>
                    ))}
                    {(card.members?.length || 0) > 3 && (
                      <div className="w-6 h-6 rounded-full bg-elevated flex items-center justify-center text-[9px] text-text-secondary ring-2 ring-primary">+{(card.members?.length || 0) - 3}</div>
                    )}
                  </div>
                </td>
              </motion.tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-12 text-center text-text-muted">No tasks found</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
