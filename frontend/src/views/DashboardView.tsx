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

const COLORS = ['#7C3AED', '#06B6D4', '#EC4899', '#10B981', '#F59E0B', '#EF4444', '#F97316', '#A78BFA'];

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
        <div className="w-8 h-8 border-2 border-accent-violet/30 border-t-accent-violet rounded-full animate-spin" />
      </div>
    );
  }

  if (!stats) return <div className="h-full flex items-center justify-center text-text-muted">Failed to load stats</div>;

  const completionPct = stats.totalCards > 0 ? Math.round((stats.completedCards / stats.totalCards) * 100) : 0;

  const statCards = [
    { label: 'Total Tasks', value: stats.totalCards, icon: <ListTodo size={20} />, color: 'from-accent-violet to-accent-cyan' },
    { label: 'Completed', value: stats.completedCards, icon: <CheckCircle size={20} />, color: 'from-accent-green to-emerald-400' },
    { label: 'In Progress', value: stats.cardsInProgress, icon: <Clock size={20} />, color: 'from-accent-amber to-amber-400' },
    { label: 'Overdue', value: stats.overdueCards, icon: <AlertTriangle size={20} />, color: 'from-accent-red to-red-400' },
  ];

  return (
    <div className="h-full overflow-y-auto p-4 lg:p-6 space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {statCards.map((s, i) => (
          <motion.div key={s.label} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05, duration: 0.2 }} className="card p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="section-label">{s.label}</span>
              <div className={`w-8 h-8 rounded-lg bg-gradient-to-br ${s.color} flex items-center justify-center text-text-bright/80`}>{s.icon}</div>
            </div>
            <div className="text-2xl font-bold text-text-primary">{s.value}</div>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="card p-5">
          <h3 className="section-label mb-4">Tasks by Label</h3>
          {(stats.cardsByLabel || []).length > 0 ? (
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={stats.cardsByLabel || []}>
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#8888A8' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#555570' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ background: '#1E1E38', border: '1px solid rgba(124,58,237,0.2)', borderRadius: 12, fontSize: 12, color: '#F5F5FF' }} />
                <Bar dataKey="count" fill="#7C3AED" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[200px] flex items-center justify-center text-text-muted text-sm">No label data</div>
          )}
        </div>

        <div className="card p-5">
          <h3 className="section-label mb-4">Tasks by Member</h3>
          {(stats.cardsByMember || []).length > 0 ? (
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie data={stats.cardsByMember || []} dataKey="count" nameKey="name" cx="50%" cy="50%" outerRadius={70} strokeWidth={0}>
                  {(stats.cardsByMember || []).map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11, color: '#8888A8' }} />
                <Tooltip contentStyle={{ background: '#1E1E38', border: '1px solid rgba(124,58,237,0.2)', borderRadius: 12, fontSize: 12, color: '#F5F5FF' }} />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[200px] flex items-center justify-center text-text-muted text-sm">No member data</div>
          )}
        </div>
      </div>

      <div className="card p-5">
        <h3 className="section-label mb-4">Completion Rate</h3>
        <div className="flex items-center gap-4">
          <div className="flex-1 h-3 bg-elevated rounded-full overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${completionPct}%` }}
              transition={{ duration: 0.8, ease: 'easeOut' }}
              className="h-full rounded-full bg-gradient-brand"
            />
          </div>
          <span className="text-lg font-bold text-text-primary">{completionPct}%</span>
        </div>
      </div>

      <div className="card p-5">
        <h3 className="flex items-center gap-2 section-label mb-4">
          <Activity size={14} /> Recent Activity
        </h3>
        <div className="space-y-3 max-h-64 overflow-y-auto">
          {(stats.recentActivities || []).length > 0 ? (stats.recentActivities || []).map((act, i) => (
            <motion.div key={act.id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.03, duration: 0.2 }} className="flex items-start gap-3 text-sm">
              <div className="w-1.5 h-1.5 rounded-full bg-accent-violet mt-1.5 flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <span className="text-text-secondary">{act.userName || 'Someone'}</span>
                <span className="text-text-muted"> {act.action.replace(/_/g, ' ')} </span>
                {act.details && <span className="text-text-secondary">{act.details}</span>}
              </div>
              <span className="text-2xs text-text-muted flex-shrink-0">{act.createdAt ? format(parseISO(act.createdAt), 'MMM d, h:mm a') : ''}</span>
            </motion.div>
          )) : (
            <p className="text-text-muted text-xs">No recent activity</p>
          )}
        </div>
      </div>
    </div>
  );
}
