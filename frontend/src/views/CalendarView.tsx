import { useMemo, useState } from 'react';
import { format, startOfMonth, endOfMonth, startOfWeek, endOfWeek, addDays, isSameMonth, isSameDay, parseISO, isPast } from 'date-fns';
import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, GripVertical } from 'lucide-react';
import { fetchAPI } from '../lib/api';
import { toast } from '../components/ToastContainer';

interface Card {
  id: string; title: string; due_date: string | null; labels: { id: string; name: string; color: string }[];
  list_id: string;
}
interface List { id: string; title: string; cards: Card[]; }

export default function CalendarView({ lists, boardId, onUpdate }: { lists: List[]; boardId: string; onUpdate: () => void }) {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDay, setSelectedDay] = useState<Date | null>(null);
  const [dragCard, setDragCard] = useState<(Card & { listTitle: string }) | null>(null);

  const allCards = useMemo(() => {
    const cards: (Card & { listTitle: string })[] = [];
    for (const list of lists) {
      for (const card of list.cards || []) {
        cards.push({ ...card, listTitle: list.title });
      }
    }
    return cards;
  }, [lists]);

  const cardsByDate = useMemo(() => {
    const map: Record<string, (Card & { listTitle: string })[]> = {};
    for (const card of allCards) {
      if (!card.due_date) continue;
      const key = (card.due_date || '').split('T')[0];
      if (!map[key]) map[key] = [];
      map[key].push(card);
    }
    return map;
  }, [allCards]);

  const days = useMemo(() => {
    const monthStart = startOfMonth(currentMonth);
    const monthEnd = endOfMonth(currentMonth);
    const calStart = startOfWeek(monthStart, { weekStartsOn: 0 });
    const calEnd = endOfWeek(monthEnd, { weekStartsOn: 0 });
    const result: Date[] = [];
    let day = calStart;
    while (day <= calEnd) { result.push(day); day = addDays(day, 1); }
    return result;
  }, [currentMonth]);

  const selectedDayKey = selectedDay ? format(selectedDay, 'yyyy-MM-dd') : null;
  const selectedCards = selectedDayKey ? (cardsByDate[selectedDayKey] || []) : [];

  const handleDrop = async (targetDate: Date) => {
    if (!dragCard) return;
    const dateStr = format(targetDate, 'yyyy-MM-dd');
    try {
      await fetchAPI(`/boards/${boardId}/cards/${dragCard.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ dueDate: dateStr }),
      });
      toast(`Moved "${dragCard.title}" to ${format(targetDate, 'MMM d')}`);
      onUpdate();
    } catch (err: any) {
      toast(err.message, 'error');
    }
    setDragCard(null);
  };

  return (
    <div className="h-full flex flex-col p-4">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-white">{format(currentMonth, 'MMMM yyyy')}</h3>
        <div className="flex items-center gap-1">
          <button onClick={() => setCurrentMonth((m) => new Date(m.getFullYear(), m.getMonth() - 1))} className="p-1.5 rounded-lg text-white/40 hover:text-white/70 hover:bg-white/[0.04] transition"><ChevronLeft size={18} /></button>
          <button onClick={() => setCurrentMonth(new Date())} className="px-3 py-1.5 rounded-lg text-xs text-white/50 hover:text-white/80 hover:bg-white/[0.04] transition">Today</button>
          <button onClick={() => setCurrentMonth((m) => new Date(m.getFullYear(), m.getMonth() + 1))} className="p-1.5 rounded-lg text-white/40 hover:text-white/70 hover:bg-white/[0.04] transition"><ChevronRight size={18} /></button>
        </div>
      </div>

      <div className="flex-1 flex gap-4 min-h-0">
        <div className="flex-1 grid grid-cols-7 border border-white/[0.06] rounded-xl overflow-hidden"
          onDragOver={(e) => e.preventDefault()}
        >
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
            <div key={d} className="p-2 text-center text-xs font-semibold text-white/30 bg-surface-2 border-b border-white/[0.06]">{d}</div>
          ))}
          {days.map((day, i) => {
            const key = format(day, 'yyyy-MM-dd');
            const dayCards = cardsByDate[key] || [];
            const isCurrent = isSameMonth(day, currentMonth);
            const isToday = isSameDay(day, new Date());
            const isSelected = selectedDay ? isSameDay(day, selectedDay) : false;
            const isDragOver = dragCard && isSelected;
            return (
              <div
                key={i}
                onClick={() => setSelectedDay(day)}
                onDragOver={(e) => { e.preventDefault(); setSelectedDay(day); }}
                onDrop={() => handleDrop(day)}
                className={`min-h-[80px] p-1.5 border-b border-r border-white/[0.04] cursor-pointer transition-colors ${
                  isDragOver ? 'bg-accent-blue/[0.08] ring-1 ring-accent-blue/20' :
                  isSelected ? 'bg-accent-blue/[0.04]' :
                  isCurrent ? 'hover:bg-white/[0.02]' : 'opacity-30'
                }`}
              >
                <span className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-medium ${
                  isToday ? 'bg-accent-blue text-white' : isCurrent ? 'text-white/60' : 'text-white/20'
                }`}>{format(day, 'd')}</span>
                <div className="mt-1 space-y-0.5">
                  {dayCards.slice(0, 3).map((card) => {
                    const overdue = card.due_date && isPast(parseISO(card.due_date));
                    return (
                      <div
                        key={card.id}
                        draggable
                        onDragStart={() => setDragCard(card)}
                        onDragEnd={() => setDragCard(null)}
                        className={`px-1.5 py-0.5 rounded text-[10px] truncate font-medium cursor-grab active:cursor-grabbing flex items-center gap-0.5 ${
                          overdue ? 'bg-red-500/20 text-red-300' : 'bg-white/[0.06] text-white/60'
                        }`}
                      >
                        <GripVertical size={8} className="opacity-30 flex-shrink-0" />
                        {card.title}
                      </div>
                    );
                  })}
                  {dayCards.length > 3 && <div className="text-[10px] text-white/20 px-1.5">+{dayCards.length - 3} more</div>}
                </div>
              </div>
            );
          })}
        </div>

        {selectedDay && (
          <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="w-64 flex-shrink-0 glass rounded-xl p-4 overflow-y-auto">
            <h4 className="text-sm font-semibold text-white mb-3">{format(selectedDay, 'EEEE, MMM d')}</h4>
            {selectedCards.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-xs text-white/20 mb-2">No tasks due</p>
                <p className="text-[10px] text-white/10">Drag a task here to set its due date</p>
              </div>
            ) : (
              <div className="space-y-2">
                {selectedCards.map((card) => (
                  <div key={card.id} className="p-2.5 bg-white/[0.03] rounded-lg border border-white/[0.06]">
                    <div className="text-sm text-white/80 font-medium">{card.title}</div>
                    <div className="text-xs text-white/30 mt-1">{card.listTitle}</div>
                    {card.labels?.length > 0 && (
                      <div className="flex gap-1 mt-1.5">
                        {card.labels.map((l) => (
                          <span key={l.id} className="px-1.5 py-0.5 rounded text-[9px] text-white font-medium" style={{ backgroundColor: l.color + 'cc' }}>{l.name}</span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </div>
    </div>
  );
}
