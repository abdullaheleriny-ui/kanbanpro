import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';
import { fetchAPI } from '../lib/api';
import { CheckCircle, Clock, AlertTriangle, ListTodo, Activity } from 'lucide-react';
import { format, parseISO } from 'date-fns';

interface Stats {
  totalCards: number;
  completedCards: number;
  cardsInProgress: number;
  overdueCards: number;
  cardsByLabel: { label: string; count: number }[];
  cardsByMember: { name: string; userId: string; count: number }[];
  recentActivities: { id: string; action: string; details?: string; userName?: string; createdAt: string }[];
}

const COLORS = ['#6366f1', '#8b5cf6', '#ec4899', '#ef4444', '#f59e0b', '#10b981', '#06b6d4', '#3b82f6'];

export default function DashboardView({ boardId }: { boardId: string }) {
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const data = await fetchAPI(`/boards/${boardId}/stats`);
        setStats(data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    })();
  }, [boardId]);

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-accent-blue/30 border-t-accent-blue rounded-full animate-spin" />
      </div>
    );
  }

  if (!stats) return <div className="h-full flex items-center justify-center text-white/30">Failed to load stats</div>;

  const completionPct = stats.totalCards > 0 ? Math.round((stats.completedCards / stats.totalCards) * 100) : 0;

  const statCards = [
    { label: 'Total Tasks', value: stats.totalCards, icon: <ListTodo size={20} />, color: 'from-accent-blue to-accent-purple' },
    { label: 'Completed', value: stats.completedCards, icon: <CheckCircle size={20} />, color: 'from-emerald-500 to-emerald-400' },
    { label: 'In Progress', value: stats.cardsInProgress, icon: <Clock size={20} />, color: 'from-amber-500 to-amber-400' },
    { label: 'Overdue', value: stats.overdueCards, icon: <AlertTriangle size={20} />, color: 'from-red-500 to-red-400' },
  ];

  return (
    <div className="h-full overflow-y-auto p-4 lg:p-6 space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {statCards.map((s, i) => (
          <motion.div key={s.label} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} className="glass rounded-xl p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-white/30 font-medium uppercase tracking-wider">{s.label}</span>
              <div className={`w-8 h-8 rounded-lg bg-gradient-to-br ${s.color} flex items-center justify-center text-white/80`}>{s.icon}</div>
            </div>
            <div className="text-2xl font-bold text-white">{s.value}</div>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="glass rounded-xl p-5">
          <h3 className="text-sm font-semibold text-white/60 mb-4">Tasks by Label</h3>
          {(stats.cardsByLabel || []).length > 0 ? (
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={stats.cardsByLabel || []}>
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'rgba(255,255,255,0.4)' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: 'rgba(255,255,255,0.3)' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ background: '#1c1f2e', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 8, fontSize: 12 }} />
                <Bar dataKey="count" fill="#6366f1" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[200px] flex items-center justify-center text-white/15 text-sm">No label data</div>
          )}
        </div>

        <div className="glass rounded-xl p-5">
          <h3 className="text-sm font-semibold text-white/60 mb-4">Tasks by Member</h3>
          {(stats.cardsByMember || []).length > 0 ? (
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie data={stats.cardsByMember || []} dataKey="count" nameKey="name" cx="50%" cy="50%" outerRadius={70} strokeWidth={0}>
                  {(stats.cardsByMember || []).map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11, color: 'rgba(255,255,255,0.5)' }} />
                <Tooltip contentStyle={{ background: '#1c1f2e', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 8, fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[200px] flex items-center justify-center text-white/15 text-sm">No member data</div>
          )}
        </div>
      </div>

      <div className="glass rounded-xl p-5">
        <h3 className="text-sm font-semibold text-white/60 mb-4">Completion Rate</h3>
        <div className="flex items-center gap-4">
          <div className="flex-1 h-3 bg-white/[0.06] rounded-full overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${completionPct}%` }}
              transition={{ duration: 1, ease: 'easeOut' }}
              className="h-full rounded-full bg-gradient-to-r from-accent-blue to-accent-purple"
            />
          </div>
          <span className="text-lg font-bold text-white">{completionPct}%</span>
        </div>
      </div>

      <div className="glass rounded-xl p-5">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-white/60 mb-4">
          <Activity size={14} /> Recent Activity
        </h3>
        <div className="space-y-3 max-h-64 overflow-y-auto">
          {(stats.recentActivities || []).length > 0 ? (stats.recentActivities || []).map((act, i) => (
            <motion.div key={act.id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.03 }} className="flex items-start gap-3 text-sm">
              <div className="w-1.5 h-1.5 rounded-full bg-accent-blue mt-1.5 flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <span className="text-white/60">{act.userName || 'Someone'}</span>
                <span className="text-white/30"> {act.action.replace(/_/g, ' ')} </span>
                {act.details && <span className="text-white/40">{act.details}</span>}
              </div>
              <span className="text-[10px] text-white/15 flex-shrink-0">{act.createdAt ? format(parseISO(act.createdAt), 'MMM d, h:mm a') : ''}</span>
            </motion.div>
          )) : (
            <p className="text-white/20 text-xs">No recent activity</p>
          )}
        </div>
      </div>
    </div>
  );
}
