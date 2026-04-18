import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { DragDropContext, Droppable, Draggable, DropResult } from '@hello-pangea/dnd';
import { motion, AnimatePresence } from 'framer-motion';
import { fetchAPI } from '../lib/api';
import { toast } from '../components/ToastContainer';
import { format, isPast, parseISO } from 'date-fns';
import {
  LayoutGrid, Table, Calendar, BarChart3, Users, Zap,
  Settings, X, Plus, Trash2, CalendarDays, CheckSquare,
  MessageSquare, Tag, Clock, Send, GripVertical, Sparkles,
  Paperclip, Activity, Download, Image, FileText
} from 'lucide-react';
import TableView from '../views/TableView';
import CalendarView from '../views/CalendarView';
import DashboardView from '../views/DashboardView';
import WorkloadView from '../views/WorkloadView';
import SprintsView from '../views/SprintsView';
import AIView from '../views/AIView';

interface Label { id: string; name: string; color: string; }
interface ChecklistItem { id: string; text: string; checked: boolean; }
interface Checklist { id: string; title: string; items: ChecklistItem[]; }
interface Comment { id: string; userName: string; content: string; createdAt: string; }
interface CardMember { id: string; name: string; }
interface Attachment { id: string; name: string; url: string; type: string; size: number | null; createdAt: string; }
interface ActivityLog { id: string; action: string; details: string; userName: string; cardId: string; createdAt: string; }

interface Card {
  id: string; title: string; description: string; position: number; list_id: string;
  labels: Label[]; due_date: string | null; checklists: Checklist[];
  comments: Comment[]; members: CardMember[];
  attachments: Attachment[];
  activities: ActivityLog[];
}

interface List { id: string; title: string; position: number; cards: Card[]; }

interface Board {
  id: string; title: string; description: string; background: string;
  lists: List[]; labels: Label[];
  members: { id: string; name: string; userId: string }[];
}

type ViewMode = 'board' | 'table' | 'calendar' | 'dashboard' | 'workload' | 'sprints' | 'ai';

const VIEW_TABS: { key: ViewMode; label: string; icon: any }[] = [
  { key: 'board', label: 'Board', icon: LayoutGrid },
  { key: 'table', label: 'Table', icon: Table },
  { key: 'calendar', label: 'Calendar', icon: Calendar },
  { key: 'dashboard', label: 'Dashboard', icon: BarChart3 },
  { key: 'workload', label: 'Workload', icon: Users },
  { key: 'sprints', label: 'Sprints', icon: Zap },
  { key: 'ai', label: 'AI', icon: Sparkles },
];

function getChecklistProgress(card: Card) {
  const total = card.checklists?.reduce((s, c) => s + (c.items?.length || 0), 0) || 0;
  const done = card.checklists?.reduce((s, c) => s + (c.items?.filter((i) => i.checked).length || 0), 0) || 0;
  return { total, done, pct: total > 0 ? Math.round((done / total) * 100) : 0 };
}

function getInitials(name: string) {
  return name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2);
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
    attachments: [],
    activities: [],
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

export default function BoardViewPage() {
  const { boardId } = useParams<{ boardId: string }>();
  const navigate = useNavigate();

  const [board, setBoard] = useState<Board | null>(null);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<ViewMode>('board');
  const [selectedCard, setSelectedCard] = useState<Card | null>(null);
  const [addingCardToList, setAddingCardToList] = useState<string | null>(null);
  const [newCardTitle, setNewCardTitle] = useState('');
  const [addingList, setAddingList] = useState(false);
  const [newListTitle, setNewListTitle] = useState('');
  const [loadingDetail, setLoadingDetail] = useState(false);

  const [cardTitle, setCardTitle] = useState('');
  const [cardDesc, setCardDesc] = useState('');
  const [commentText, setCommentText] = useState('');
  const [checklistInput, setChecklistInput] = useState('');
  const [checklistItemInputs, setChecklistItemInputs] = useState<Record<string, string>>({});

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

  useEffect(() => {
    if (selectedCard) {
      setCardTitle(selectedCard.title);
      setCardDesc(selectedCard.description || '');
    }
  }, [selectedCard]);

  const loadCardDetail = async (cardId: string) => {
    setLoadingDetail(true);
    try {
      const [checklistsData, commentsData, attachmentsData, activitiesData] = await Promise.all([
        fetchAPI(`/boards/${boardId}/cards/${cardId}/checklists`),
        fetchAPI(`/boards/${boardId}/cards/${cardId}/comments`),
        fetchAPI(`/boards/${boardId}/cards/${cardId}/attachments`),
        fetchAPI(`/boards/${boardId}/activities`),
      ]);
      const checklists = normalizeChecklists(Array.isArray(checklistsData) ? checklistsData : []);
      const comments = normalizeComments(Array.isArray(commentsData) ? commentsData : []);
      const attachments: Attachment[] = (Array.isArray(attachmentsData) ? attachmentsData : []).map((a: any) => ({
        id: a.id, name: a.name || '', url: a.url || '', type: a.type || '', size: a.size || null, createdAt: a.createdAt || '',
      }));
      const activities: ActivityLog[] = (Array.isArray(activitiesData) ? activitiesData : [])
        .filter((a: any) => !a.cardId || a.cardId === cardId)
        .map((a: any) => ({
          id: a.id, action: a.action || '', details: a.details || '', userName: a.userName || 'User', cardId: a.cardId || '', createdAt: a.createdAt || '',
        }));
      setSelectedCard((prev) => prev && prev.id === cardId ? { ...prev, checklists, comments, attachments, activities } : prev);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingDetail(false);
    }
  };

  const updateCardInState = (cardId: string, updates: Partial<Card>) => {
    setSelectedCard((prev) => prev && prev.id === cardId ? { ...prev, ...updates } : prev);
    setBoard((prev) => prev ? {
      ...prev,
      lists: prev.lists.map((l) => ({
        ...l,
        cards: l.cards.map((c) => c.id === cardId ? { ...c, ...updates } : c),
      })),
    } : prev);
  };

  const handleDragEnd = async (result: DropResult) => {
    if (!result.destination || !board) return;
    const { source, destination, draggableId } = result;
    if (source.droppableId === destination.droppableId && source.index === destination.index) return;

    const srcList = board.lists.find((l) => l.id === source.droppableId);
    const dstList = board.lists.find((l) => l.id === destination.droppableId);
    if (!srcList || !dstList) return;

    const cardToMove = srcList.cards.find((c) => c.id === draggableId);
    if (!cardToMove) return;

    const newLists = board.lists.map((list) => {
      if (list.id === source.droppableId) {
        const cards = [...list.cards];
        cards.splice(source.index, 1);
        return { ...list, cards };
      }
      if (list.id === destination.droppableId) {
        const cards = [...list.cards];
        cards.splice(destination.index, 0, { ...cardToMove, list_id: destination.droppableId });
        return { ...list, cards: cards.map((c, i) => ({ ...c, position: i })) };
      }
      return list;
    });

    setBoard({ ...board, lists: newLists });

    try {
      await fetchAPI(`/boards/${boardId}/cards/${draggableId}`, {
        method: 'PATCH',
        body: JSON.stringify({ listId: destination.droppableId, position: destination.index }),
      });
    } catch (err) {
      console.error(err);
      loadBoard();
    }
  };

  const addCard = async (listId: string) => {
    if (!newCardTitle.trim()) return;
    const title = newCardTitle.trim();
    try {
      const data = await fetchAPI(`/boards/${boardId}/lists/${listId}/cards`, {
        method: 'POST',
        body: JSON.stringify({ title }),
      });
      const id = data.card?.id || data.id || '';
      const newCard: Card = {
        id, title, description: '', position: board?.lists.find((l) => l.id === listId)?.cards?.length ?? 0,
        list_id: listId, labels: [], due_date: null, checklists: [], comments: [], members: [], attachments: [], activities: [],
      };
      if (board) {
        setBoard({
          ...board,
          lists: board.lists.map((l) => l.id === listId ? { ...l, cards: [...l.cards, newCard] } : l),
        });
      }
      toast('Card added');
    } catch (err: any) {
      toast(err.message, 'error');
    }
    setNewCardTitle('');
    setAddingCardToList(null);
  };

  const addList = async () => {
    if (!newListTitle.trim()) return;
    const title = newListTitle.trim();
    try {
      const data = await fetchAPI(`/boards/${boardId}/lists`, {
        method: 'POST',
        body: JSON.stringify({ title }),
      });
      const id = data.list?.id || data.id || '';
      if (board) {
        setBoard({ ...board, lists: [...board.lists, { id, title, position: board.lists.length * 65536, cards: [] }] });
      }
      toast('List created');
    } catch (err: any) {
      toast(err.message, 'error');
    }
    setNewListTitle('');
    setAddingList(false);
  };

  const deleteList = async (listId: string) => {
    if (!board) return;
    try {
      await fetchAPI(`/boards/${boardId}/lists/${listId}`, { method: 'DELETE' });
      setBoard({ ...board, lists: board.lists.filter((l) => l.id !== listId) });
      toast('List deleted');
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const updateCardFields = async (cardId: string, updates: Record<string, any>) => {
    const payload: Record<string, any> = {};
    if ('title' in updates) payload.title = updates.title;
    if ('description' in updates) payload.description = updates.description;
    if ('due_date' in updates) payload.dueDate = updates.due_date ? `${updates.due_date}T23:59:59Z` : null;
    if ('position' in updates) payload.position = updates.position;
    if ('list_id' in updates) payload.listId = updates.list_id;

    if (Object.keys(payload).length === 0) return;

    try {
      await fetchAPI(`/boards/${boardId}/cards/${cardId}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      updateCardInState(cardId, updates);
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const deleteCard = async (cardId: string) => {
    try {
      await fetchAPI(`/boards/${boardId}/cards/${cardId}`, { method: 'DELETE' });
      setSelectedCard(null);
      if (board) {
        setBoard({
          ...board,
          lists: board.lists.map((l) => ({
            ...l, cards: l.cards.filter((c) => c.id !== cardId),
          })),
        });
      }
      toast('Card deleted');
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const addComment = async (cardId: string) => {
    if (!commentText.trim()) return;
    try {
      await fetchAPI(`/boards/${boardId}/cards/${cardId}/comments`, {
        method: 'POST',
        body: JSON.stringify({ content: commentText.trim() }),
      });
      loadCardDetail(cardId);
      setCommentText('');
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const addChecklist = async (cardId: string) => {
    if (!checklistInput.trim()) return;
    try {
      await fetchAPI(`/boards/${boardId}/cards/${cardId}/checklists`, {
        method: 'POST',
        body: JSON.stringify({ title: checklistInput.trim() }),
      });
      loadCardDetail(cardId);
      setChecklistInput('');
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const toggleChecklistItem = async (cardId: string, checklistId: string, itemId: string, checked: boolean) => {
    try {
      await fetchAPI(`/boards/${boardId}/cards/${cardId}/checklists/${checklistId}/items`, {
        method: 'PATCH',
        body: JSON.stringify({ itemId, isChecked: !checked }),
      });
      setSelectedCard((prev) => {
        if (!prev || prev.id !== cardId) return prev;
        return {
          ...prev,
          checklists: (prev.checklists || []).map((cl) =>
            cl.id === checklistId
              ? { ...cl, items: (cl.items || []).map((it) => it.id === itemId ? { ...it, checked: !checked } : it) }
              : cl
          ),
        };
      });
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const addChecklistItem = async (cardId: string, checklistId: string) => {
    const text = checklistItemInputs[checklistId]?.trim();
    if (!text) return;
    try {
      await fetchAPI(`/boards/${boardId}/cards/${cardId}/checklists/${checklistId}/items`, {
        method: 'POST',
        body: JSON.stringify({ content: text }),
      });
      loadCardDetail(cardId);
      setChecklistItemInputs((prev) => ({ ...prev, [checklistId]: '' }));
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const addAttachment = async (cardId: string) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*,.pdf,.doc,.docx,.txt,.zip,.csv,.xlsx';
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async () => {
        const url = reader.result as string;
        try {
          await fetchAPI(`/boards/${boardId}/cards/${cardId}/attachments`, {
            method: 'POST',
            body: JSON.stringify({ name: file.name, url, type: file.type, size: file.size }),
          });
          toast('Attachment added');
          loadCardDetail(cardId);
        } catch (err: any) {
          toast(err.message, 'error');
        }
      };
      reader.readAsDataURL(file);
    };
    input.click();
  };

  const deleteAttachment = async (cardId: string, attachId: string) => {
    try {
      await fetchAPI(`/boards/${boardId}/cards/${cardId}/attachments/${attachId}`, { method: 'DELETE' });
      toast('Attachment removed');
      loadCardDetail(cardId);
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const toggleCardLabel = async (cardId: string, labelId: string) => {
    if (!selectedCard) return;
    const has = (selectedCard.labels || []).some((l) => l.id === labelId);
    try {
      if (has) {
        await fetchAPI(`/boards/${boardId}/cards/${cardId}/labels/${labelId}`, { method: 'DELETE' });
        updateCardInState(cardId, { labels: (selectedCard.labels || []).filter((l) => l.id !== labelId) });
      } else {
        await fetchAPI(`/boards/${boardId}/cards/${cardId}/labels`, {
          method: 'POST',
          body: JSON.stringify({ labelId }),
        });
        const labelObj = (board?.labels || []).find((l) => l.id === labelId);
        if (labelObj) {
          updateCardInState(cardId, { labels: [...(selectedCard.labels || []), labelObj] });
        }
      }
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const toggleCardMember = async (cardId: string, memberId: string) => {
    if (!selectedCard) return;
    const member = (board?.members || []).find((m) => m.userId === memberId || m.id === memberId);
    if (!member) return;
    const userId = member.userId || member.id;
    const has = (selectedCard.members || []).some((m) => m.id === userId);
    try {
      if (has) {
        await fetchAPI(`/boards/${boardId}/cards/${cardId}/assignments/${userId}`, { method: 'DELETE' });
        updateCardInState(cardId, { members: (selectedCard.members || []).filter((m) => m.id !== userId) });
      } else {
        await fetchAPI(`/boards/${boardId}/cards/${cardId}/assignments`, {
          method: 'POST',
          body: JSON.stringify({ userId }),
        });
        updateCardInState(cardId, { members: [...(selectedCard.members || []), { id: userId, name: member.name }] });
      }
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const openCard = (card: Card) => {
    setSelectedCard(card);
    loadCardDetail(card.id);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-accent-blue/30 border-t-accent-blue rounded-full animate-spin" />
          <span className="text-sm text-white/30">Loading board...</span>
        </div>
      </div>
    );
  }

  if (!board) {
    return (
      <div className="flex items-center justify-center h-full text-white/40">Board not found</div>
    );
  }

  const renderView = () => {
    switch (view) {
      case 'table': return <TableView lists={board.lists} boardId={boardId!} onUpdate={loadBoard} />;
      case 'calendar': return <CalendarView lists={board.lists} boardId={boardId!} onUpdate={loadBoard} />;
      case 'dashboard': return <DashboardView boardId={boardId!} />;
      case 'workload': return <WorkloadView boardId={boardId!} />;
      case 'sprints': return <SprintsView boardId={boardId!} lists={board.lists} />;
      case 'ai': return <AIView lists={board.lists} />;
      default: return null;
    }
  };

  return (
    <div className="flex flex-col h-full">
      <div className="h-12 flex items-center justify-between px-4 lg:px-6 border-b border-white/[0.06] bg-surface-1/50 backdrop-blur-sm flex-shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-2 h-2 rounded-full" style={{ backgroundColor: board.background || '#6366f1' }} />
          <h2 className="text-sm font-semibold text-white truncate">{board.title}</h2>
          <span className="text-xs text-white/25 hidden sm:block">{board.lists?.length ?? 0} lists</span>
        </div>

        <div className="flex items-center gap-1">
          {VIEW_TABS.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setView(tab.key)}
              className={`p-1.5 rounded-lg text-xs font-medium transition-all duration-150 ${
                view === tab.key
                  ? 'bg-accent-blue/10 text-accent-blue'
                  : 'text-white/35 hover:text-white/60 hover:bg-white/[0.04]'
              }`}
              title={tab.label}
            >
              <tab.icon size={16} />
              <span className="hidden lg:inline ml-1.5">{tab.label}</span>
            </button>
          ))}
          <div className="w-px h-5 bg-white/[0.06] mx-1.5" />
          <button
            onClick={() => navigate(`/boards/${boardId}/settings`)}
            className="p-1.5 rounded-lg text-white/35 hover:text-white/60 hover:bg-white/[0.04] transition-all"
            title="Settings"
          >
            <Settings size={16} />
          </button>
        </div>
      </div>

      {view !== 'board' ? (
        <div className="flex-1 overflow-hidden">{renderView()}</div>
      ) : (
        <DragDropContext onDragEnd={handleDragEnd}>
          <div className="flex-1 flex gap-4 p-4 overflow-x-auto overflow-y-hidden">
            {board.lists.map((list) => (
              <div key={list.id} className="flex-shrink-0 w-[280px] flex flex-col max-h-full">
                <div className="glass rounded-2xl mb-2 p-3 flex items-center justify-between">
                  <div className="flex items-center gap-2 min-w-0">
                    <GripVertical size={14} className="text-white/15 flex-shrink-0" />
                    <h3 className="font-semibold text-white text-sm truncate">{list.title}</h3>
                    <span className="flex-shrink-0 text-[11px] text-white/30 bg-white/[0.06] px-1.5 py-0.5 rounded-md">{list.cards?.length ?? 0}</span>
                  </div>
                  <button onClick={() => deleteList(list.id)} className="p-0.5 rounded text-white/20 hover:text-red-400 transition" title="Delete list">
                    <Trash2 size={13} />
                  </button>
                </div>

                <Droppable droppableId={list.id}>
                  {(provided, snapshot) => (
                    <div
                      ref={provided.innerRef}
                      {...provided.droppableProps}
                      className={`flex-1 overflow-y-auto space-y-2 pb-2 min-h-[2rem] rounded-xl p-1.5 transition-colors duration-200 ${
                        snapshot.isDraggingOver ? 'bg-accent-blue/[0.04]' : ''
                      }`}
                    >
                      {(list.cards || []).map((card, idx) => {
                        const { total, done, pct } = getChecklistProgress(card);
                        const overdue = card.due_date && isPast(parseISO(card.due_date));
                        return (
                          <Draggable key={card.id} draggableId={card.id} index={idx}>
                            {(dragProvided, dragSnapshot) => (
                              <motion.div
                                ref={dragProvided.innerRef}
                                {...dragProvided.draggableProps}
                                initial={{ opacity: 0, y: 8 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                                onClick={() => openCard(card)}
                                whileHover={{ y: -2, boxShadow: '0 8px 25px rgba(0,0,0,0.3)' }}
                                className={`group p-3 bg-surface-2 rounded-xl cursor-pointer text-left border border-white/[0.04] hover:border-white/[0.08] transition-all duration-200 ${
                                  dragSnapshot.isDragging ? 'shadow-card-hover rotate-[2deg] ring-1 ring-accent-blue/20' : ''
                                }`}
                              >
                                <div {...dragProvided.dragHandleProps} className="flex items-start">
                                  <div className="flex-1 min-w-0">
                                    {card.labels?.length > 0 && (
                                      <div className="flex flex-wrap gap-1 mb-2">
                                        {card.labels.map((label) => (
                                          <span key={label.id} className="px-2 py-0.5 rounded-md text-[11px] text-white font-medium" style={{ backgroundColor: label.color + 'cc' }}>
                                            {label.name}
                                          </span>
                                        ))}
                                      </div>
                                    )}
                                    <div className="text-[13px] text-white/90 font-medium leading-snug">{card.title}</div>

                                    <div className="flex items-center gap-2.5 mt-2.5">
                                      {card.due_date && (
                                        <div className={`flex items-center gap-1 text-[11px] ${overdue ? 'text-red-400' : 'text-white/35'}`}>
                                          <CalendarDays size={11} />
                                          {format(parseISO(card.due_date), 'MMM d')}
                                        </div>
                                      )}
                                      {total > 0 && (
                                        <div className="flex items-center gap-1.5 text-[11px] text-white/35">
                                          <CheckSquare size={11} />
                                          <span>{done}/{total}</span>
                                          <div className="w-8 h-1 bg-white/[0.08] rounded-full overflow-hidden">
                                            <div className="h-full rounded-full transition-all duration-300" style={{ width: `${pct}%`, backgroundColor: pct === 100 ? '#10b981' : '#6366f1' }} />
                                          </div>
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                </div>

                                {card.members?.length > 0 && (
                                  <div className="flex -space-x-1.5 mt-2.5">
                                    {card.members.slice(0, 4).map((m) => (
                                      <div
                                        key={m.id}
                                        className="w-6 h-6 rounded-full bg-gradient-to-br from-accent-blue to-accent-purple flex items-center justify-center text-[9px] font-bold text-white ring-2 ring-surface-2"
                                        title={m.name}
                                      >
                                        {getInitials(m.name)}
                                      </div>
                                    ))}
                                    {card.members.length > 4 && (
                                      <div className="w-6 h-6 rounded-full bg-surface-4 flex items-center justify-center text-[9px] text-white/60 ring-2 ring-surface-2">
                                        +{card.members.length - 4}
                                      </div>
                                    )}
                                  </div>
                                )}
                              </motion.div>
                            )}
                          </Draggable>
                        );
                      })}
                      {provided.placeholder}
                    </div>
                  )}
                </Droppable>

                <div className="flex-shrink-0 mt-1">
                  {addingCardToList === list.id ? (
                    <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="glass rounded-xl p-2 space-y-2">
                      <input
                        type="text"
                        placeholder="Enter a title..."
                        value={newCardTitle}
                        onChange={(e) => setNewCardTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') addCard(list.id);
                          if (e.key === 'Escape') { setAddingCardToList(null); setNewCardTitle(''); }
                        }}
                        autoFocus
                        className="w-full px-3 py-2 bg-white/[0.04] border border-white/[0.08] rounded-lg text-white text-sm placeholder-white/25 outline-none focus:border-accent-blue/30 transition-all"
                      />
                      <div className="flex gap-2">
                        <button onClick={() => addCard(list.id)} className="btn-primary text-xs py-1 px-3">Add</button>
                        <button onClick={() => { setAddingCardToList(null); setNewCardTitle(''); }} className="text-xs text-white/40 hover:text-white/60 transition px-2">Cancel</button>
                      </div>
                    </motion.div>
                  ) : (
                    <button
                      onClick={() => setAddingCardToList(list.id)}
                      className="w-full text-left px-3 py-2 text-white/30 hover:text-white/60 hover:bg-white/[0.03] rounded-xl text-sm transition-all flex items-center gap-1.5"
                    >
                      <Plus size={14} /> Add a card
                    </button>
                  )}
                </div>
              </div>
            ))}

            <div className="flex-shrink-0 w-[280px]">
              {addingList ? (
                <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="glass rounded-2xl p-3 space-y-2">
                  <input
                    type="text"
                    placeholder="Enter list title..."
                    value={newListTitle}
                    onChange={(e) => setNewListTitle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') addList();
                      if (e.key === 'Escape') { setAddingList(false); setNewListTitle(''); }
                    }}
                    autoFocus
                    className="w-full px-3 py-2 bg-white/[0.04] border border-white/[0.08] rounded-xl text-white text-sm placeholder-white/25 outline-none focus:border-accent-blue/30 transition-all"
                  />
                  <div className="flex gap-2">
                    <button onClick={addList} className="btn-primary text-xs py-1 px-3">Add List</button>
                    <button onClick={() => { setAddingList(false); setNewListTitle(''); }} className="text-xs text-white/40 hover:text-white/60 transition px-2">Cancel</button>
                  </div>
                </motion.div>
              ) : (
                <button
                  onClick={() => setAddingList(true)}
                  className="w-full p-3 text-white/25 hover:text-white/50 bg-white/[0.02] hover:bg-white/[0.04] rounded-2xl text-sm transition-all flex items-center gap-1.5 border border-dashed border-white/[0.08] hover:border-white/[0.12]"
                >
                  <Plus size={14} /> Add another list
                </button>
              )}
            </div>
          </div>
        </DragDropContext>
      )}

      <AnimatePresence>
        {selectedCard && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm"
              onClick={() => setSelectedCard(null)}
            />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 300, damping: 30 }}
              className="fixed right-0 top-0 bottom-0 z-50 w-full max-w-[600px] bg-surface-1 border-l border-white/[0.06] shadow-glass overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="sticky top-0 z-10 bg-surface-1/90 backdrop-blur-xl px-6 py-4 border-b border-white/[0.06] flex items-start justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: board.background || '#6366f1' }} />
                  <span className="text-xs text-white/30 truncate">{board.lists.find((l) => l.id === selectedCard.list_id)?.title || 'Board'}</span>
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  <button
                    onClick={() => deleteCard(selectedCard.id)}
                    className="p-1.5 rounded-lg text-red-400/60 hover:text-red-400 hover:bg-red-500/10 transition"
                    title="Delete card"
                  >
                    <Trash2 size={15} />
                  </button>
                  <button onClick={() => setSelectedCard(null)} className="p-1.5 rounded-lg text-white/30 hover:text-white/60 hover:bg-white/[0.04] transition">
                    <X size={15} />
                  </button>
                </div>
              </div>

              {loadingDetail && (
                <div className="px-6 py-3">
                  <div className="skeleton h-4 rounded w-24" />
                </div>
              )}

              <div className="px-6 py-5 space-y-6">
                {selectedCard.labels?.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {selectedCard.labels.map((label) => (
                      <span key={label.id} className="px-2.5 py-1 rounded-lg text-xs text-white font-medium" style={{ backgroundColor: label.color + 'cc' }}>
                        {label.name}
                      </span>
                    ))}
                  </div>
                )}

                <div>
                  <label className="block text-[10px] font-semibold text-white/25 mb-1.5 uppercase tracking-widest">Title</label>
                  <input
                    type="text"
                    value={cardTitle}
                    onChange={(e) => setCardTitle(e.target.value)}
                    onBlur={() => { if (cardTitle !== selectedCard.title) updateCardFields(selectedCard.id, { title: cardTitle }); }}
                    onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
                    className="w-full px-3.5 py-2.5 rounded-xl text-lg font-semibold text-white bg-white/[0.03] border border-white/[0.06] outline-none focus:border-accent-blue/30 transition-all"
                  />
                </div>

                <div>
                  <label className="flex items-center gap-1.5 text-[10px] font-semibold text-white/25 mb-1.5 uppercase tracking-widest">
                    <MessageSquare size={12} /> Description
                  </label>
                  <textarea
                    value={cardDesc}
                    onChange={(e) => setCardDesc(e.target.value)}
                    onBlur={() => { if (cardDesc !== (selectedCard.description || '')) updateCardFields(selectedCard.id, { description: cardDesc }); }}
                    rows={4}
                    placeholder="Add a more detailed description..."
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm text-white/80 bg-white/[0.03] border border-white/[0.06] placeholder-white/20 outline-none focus:border-accent-blue/30 transition-all resize-none"
                  />
                </div>

                <div>
                  <label className="flex items-center gap-1.5 text-[10px] font-semibold text-white/25 mb-1.5 uppercase tracking-widest">
                    <Clock size={12} /> Due Date
                  </label>
                  <input
                    type="date"
                    value={selectedCard.due_date ? selectedCard.due_date.split('T')[0] : ''}
                    onChange={(e) => updateCardFields(selectedCard.id, { due_date: e.target.value || null })}
                    className="px-3.5 py-2.5 rounded-xl text-sm text-white bg-white/[0.03] border border-white/[0.06] outline-none focus:border-accent-blue/30 transition-all [color-scheme:dark]"
                  />
                </div>

                <div>
                  <label className="flex items-center gap-1.5 text-[10px] font-semibold text-white/25 mb-2 uppercase tracking-widest">
                    <Tag size={12} /> Labels
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {(board.labels || []).map((label) => {
                      const active = (selectedCard.labels || []).some((l) => l.id === label.id);
                      return (
                        <button
                          key={label.id}
                          onClick={() => toggleCardLabel(selectedCard.id, label.id)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-150 ${
                            active ? 'ring-2 ring-white/30 ring-offset-1 ring-offset-surface-1' : 'opacity-40 hover:opacity-70'
                          }`}
                          style={{ backgroundColor: label.color + 'cc', color: '#fff' }}
                        >
                          {label.name}
                        </button>
                      );
                    })}
                    {(board.labels || []).length === 0 && <span className="text-xs text-white/25">No labels configured</span>}
                  </div>
                </div>

                <div>
                  <label className="flex items-center gap-1.5 text-[10px] font-semibold text-white/25 mb-2 uppercase tracking-widest">
                    <Users size={12} /> Members
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {(board.members || []).map((member) => {
                      const uid = member.userId || member.id;
                      const active = (selectedCard.members || []).some((m) => m.id === uid);
                      return (
                        <button
                          key={uid}
                          onClick={() => toggleCardMember(selectedCard.id, uid)}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-150 ${
                            active ? 'bg-accent-blue/15 text-accent-blue ring-1 ring-accent-blue/20' : 'bg-white/[0.03] text-white/40 hover:bg-white/[0.06] hover:text-white/60'
                          }`}
                        >
                          <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-bold text-white ${
                            active ? 'bg-accent-blue' : 'bg-surface-4'
                          }`}>
                            {getInitials(member.name)}
                          </div>
                          {member.name}
                        </button>
                      );
                    })}
                    {(board.members || []).length === 0 && <span className="text-xs text-white/25">No members</span>}
                  </div>
                </div>

                <div>
                  <label className="flex items-center gap-1.5 text-[10px] font-semibold text-white/25 mb-2 uppercase tracking-widest">
                    <CheckSquare size={12} /> Checklists
                  </label>
                  {(selectedCard.checklists || []).map((cl) => {
                    const total = cl.items?.length ?? 0;
                    const done = cl.items?.filter((i: any) => i.checked)?.length ?? 0;
                    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
                    return (
                      <div key={cl.id} className="bg-white/[0.02] border border-white/[0.06] rounded-xl p-4 mb-3">
                        <div className="flex items-center justify-between mb-3">
                          <h4 className="text-sm font-medium text-white/80">{cl.title}</h4>
                          <span className="text-xs text-white/30 font-medium">{pct}%</span>
                        </div>
                        {total > 0 && (
                          <div className="w-full h-1.5 bg-white/[0.06] rounded-full mb-3 overflow-hidden">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${pct}%` }}
                              transition={{ duration: 0.3 }}
                              className="h-full rounded-full"
                              style={{ backgroundColor: pct === 100 ? '#10b981' : '#6366f1' }}
                            />
                          </div>
                        )}
                        <div className="space-y-1">
                          {(cl.items || []).map((it) => (
                            <label key={it.id} className="flex items-center gap-2.5 cursor-pointer group py-0.5">
                              <input
                                type="checkbox"
                                checked={it.checked}
                                onChange={() => toggleChecklistItem(selectedCard.id, cl.id, it.id, it.checked)}
                                className="w-4 h-4 rounded border-white/20 bg-white/[0.04] text-accent-blue focus:ring-accent-blue/20"
                              />
                              <span className={`text-sm transition-colors ${it.checked ? 'line-through text-white/25' : 'text-white/70 group-hover:text-white/90'}`}>
                                {it.text}
                              </span>
                            </label>
                          ))}
                        </div>
                        <div className="flex gap-2 mt-3">
                          <input
                            type="text"
                            placeholder="Add item..."
                            value={checklistItemInputs[cl.id] || ''}
                            onChange={(e) => setChecklistItemInputs((p) => ({ ...p, [cl.id]: e.target.value }))}
                            onKeyDown={(e) => { if (e.key === 'Enter') addChecklistItem(selectedCard.id, cl.id); }}
                            className="flex-1 px-3 py-1.5 bg-white/[0.03] border border-white/[0.06] rounded-lg text-sm text-white placeholder-white/20 outline-none focus:border-accent-blue/30 transition-all"
                          />
                          <button onClick={() => addChecklistItem(selectedCard.id, cl.id)} className="text-accent-blue hover:text-accent-purple text-xs font-medium transition px-2">Add</button>
                        </div>
                      </div>
                    );
                  })}
                  <div className="flex gap-2 mt-2">
                    <input
                      type="text"
                      placeholder="New checklist title..."
                      value={checklistInput}
                      onChange={(e) => setChecklistInput(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') addChecklist(selectedCard.id); }}
                      className="flex-1 px-3.5 py-2.5 rounded-xl text-sm text-white bg-white/[0.03] border border-white/[0.06] placeholder-white/20 outline-none focus:border-accent-blue/30 transition-all"
                    />
                    <button onClick={() => addChecklist(selectedCard.id)} className="btn-primary py-2 px-3">Add</button>
                  </div>
                </div>

                <div>
                  <label className="flex items-center gap-1.5 text-[10px] font-semibold text-white/25 mb-2 uppercase tracking-widest">
                    <MessageSquare size={12} /> Comments
                  </label>
                  <div className="space-y-3">
                    {(selectedCard.comments || []).map((comment) => (
                      <motion.div key={comment.id} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className="flex gap-3">
                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-accent-blue to-accent-purple flex-shrink-0 flex items-center justify-center text-[10px] font-bold text-white mt-0.5">
                          {getInitials(comment.userName || 'U')}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-baseline gap-2">
                            <span className="text-sm font-medium text-white/80">{comment.userName || 'User'}</span>
                            <span className="text-[11px] text-white/20">
                              {comment.createdAt ? format(parseISO(comment.createdAt), 'MMM d, h:mm a') : ''}
                            </span>
                          </div>
                          <p className="text-sm text-white/50 mt-1 break-words">{comment.content}</p>
                        </div>
                      </motion.div>
                    ))}
                    {(selectedCard.comments || []).length === 0 && !loadingDetail && (
                      <p className="text-xs text-white/20 py-2">No comments yet</p>
                    )}
                  </div>
                  <div className="flex gap-2 mt-3">
                    <input
                      type="text"
                      placeholder="Write a comment..."
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') addComment(selectedCard.id); }}
                      className="flex-1 px-3.5 py-2.5 rounded-xl text-sm text-white bg-white/[0.03] border border-white/[0.06] placeholder-white/20 outline-none focus:border-accent-blue/30 transition-all"
                    />
                    <button onClick={() => addComment(selectedCard.id)} className="btn-primary py-2 px-3">
                      <Send size={14} />
                    </button>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="flex items-center gap-1.5 text-[10px] font-semibold text-white/25 uppercase tracking-widest">
                      <Paperclip size={12} /> Attachments ({(selectedCard.attachments || []).length})
                    </label>
                    <button onClick={() => addAttachment(selectedCard.id)} className="flex items-center gap-1 text-xs text-accent-blue hover:text-accent-purple transition">
                      <Plus size={12} /> Add
                    </button>
                  </div>
                  {(selectedCard.attachments || []).length > 0 ? (
                    <div className="space-y-2">
                      {(selectedCard.attachments || []).map((att) => {
                        const isImage = att.type?.startsWith('image/');
                        return (
                          <div key={att.id} className="flex items-center gap-3 p-2.5 bg-white/[0.02] border border-white/[0.06] rounded-lg group">
                            <div className="w-10 h-10 rounded-lg bg-white/[0.04] flex items-center justify-center flex-shrink-0 overflow-hidden">
                              {isImage ? (
                                <img src={att.url} alt={att.name} className="w-full h-full object-cover" />
                              ) : (
                                <FileText size={18} className="text-white/30" />
                              )}
                            </div>
                            <div className="flex-1 min-w-0">
                              <a href={att.url} target="_blank" rel="noopener noreferrer" className="text-sm text-white/70 hover:text-white transition truncate block">{att.name}</a>
                              <span className="text-[10px] text-white/20">{att.size ? `${(att.size / 1024).toFixed(1)} KB` : ''}</span>
                            </div>
                            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition">
                              <a href={att.url} download={att.name} className="p-1 rounded text-white/30 hover:text-white/60 transition"><Download size={14} /></a>
                              <button onClick={() => deleteAttachment(selectedCard.id, att.id)} className="p-1 rounded text-white/30 hover:text-red-400 transition"><Trash2 size={14} /></button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="text-center py-6 border border-dashed border-white/[0.08] rounded-xl">
                      <Paperclip size={20} className="mx-auto text-white/10 mb-2" />
                      <p className="text-xs text-white/20">No attachments</p>
                      <button onClick={() => addAttachment(selectedCard.id)} className="text-xs text-accent-blue hover:text-accent-purple mt-2 transition">Upload a file</button>
                    </div>
                  )}
                </div>

                <div>
                  <label className="flex items-center gap-1.5 text-[10px] font-semibold text-white/25 mb-2 uppercase tracking-widest">
                    <Activity size={12} /> Activity
                  </label>
                  <div className="space-y-2">
                    {(selectedCard.activities || []).map((act) => {
                      const iconMap: Record<string, string> = {
                        created_card: '📋', moved_card: '➡️', updated_card: '✏️',
                        commented: '💬', created_checklist: '☑️', added_checklist_item: '➕',
                        assigned: '👤', unassigned: '👤', added_attachment: '📎',
                        added_label: '🏷️', removed_label: '🏷️',
                      };
                      return (
                        <div key={act.id} className="flex items-start gap-2.5 py-1.5">
                          <span className="text-xs mt-0.5 flex-shrink-0">{iconMap[act.action] || '•'}</span>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm text-white/50">
                              <span className="text-white/70 font-medium">{act.userName}</span>{' '}
                              <span className="text-white/40">{act.details}</span>
                            </p>
                            <span className="text-[10px] text-white/15">{act.createdAt ? format(parseISO(act.createdAt), 'MMM d, h:mm a') : ''}</span>
                          </div>
                        </div>
                      );
                    })}
                    {(selectedCard.activities || []).length === 0 && !loadingDetail && (
                      <p className="text-xs text-white/20 py-2">No activity yet</p>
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
