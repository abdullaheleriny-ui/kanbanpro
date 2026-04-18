import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { fetchAPI } from '../lib/api';
import { Users, AlertTriangle } from 'lucide-react';

interface WorkloadEntry {
  userId: string; name: string; email: string;
  total: number; completed: number; inProgress: number; overdue: number; upcoming: number;
  workloadLevel: string;
}

const levelColors: Record<string, { bg: string; bar: string; text: string }> = {
  low: { bg: 'bg-emerald-500/10', bar: 'bg-emerald-500', text: 'text-emerald-400' },
  medium: { bg: 'bg-amber-500/10', bar: 'bg-amber-500', text: 'text-amber-400' },
  high: { bg: 'bg-red-500/10', bar: 'bg-red-500', text: 'text-red-400' },
};

export default function WorkloadView({ boardId }: { boardId: string }) {
  const [workloads, setWorkloads] = useState<WorkloadEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const data = await fetchAPI(`/boards/${boardId}/workload`);
        setWorkloads(Array.isArray(data) ? data : []);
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

  const maxTasks = Math.max(...workloads.map((w) => w.total), 1);

  return (
    <div className="h-full overflow-y-auto p-4 lg:p-6">
      <div className="flex items-center gap-2 mb-6">
        <Users size={18} className="text-white/30" />
        <h3 className="text-lg font-semibold text-white">Team Workload</h3>
      </div>

      {workloads.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-white/20">
          <Users size={40} className="mb-3 opacity-30" />
          <p>No team members assigned yet</p>
        </div>
      ) : (
        <div className="space-y-4">
          {workloads.map((w, i) => {
            const colors = levelColors[w.workloadLevel] || levelColors.low;
            const pct = Math.round((w.total / maxTasks) * 100);
            return (
              <motion.div
                key={w.userId}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                className={`glass rounded-xl p-5 ${w.overdue > 0 ? 'border-red-500/10' : ''}`}
              >
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-accent-blue to-accent-purple flex items-center justify-center text-sm font-bold text-white">
                      {(w.name || 'U').split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2)}
                    </div>
                    <div>
                      <div className="text-sm font-medium text-white">{w.name}</div>
                      <div className="text-xs text-white/25">{w.email}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${colors.bg} ${colors.text}`}>
                      {w.workloadLevel.toUpperCase()}
                    </span>
                    {w.overdue > 0 && (
                      <span className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-red-500/10 text-red-400">
                        <AlertTriangle size={12} /> {w.overdue} overdue
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex gap-4 text-xs text-white/40 mb-3">
                  <span>{w.total} total</span>
                  <span className="text-emerald-400/60">{w.completed} done</span>
                  <span className="text-amber-400/60">{w.inProgress} active</span>
                  <span className="text-blue-400/60">{w.upcoming} upcoming</span>
                </div>

                <div className="h-2 bg-white/[0.04] rounded-full overflow-hidden">
                  <div className="flex h-full">
                    {w.completed > 0 && <div className="h-full bg-emerald-500" style={{ width: `${(w.completed / w.total) * 100}%` }} />}
                    {w.inProgress > 0 && <div className="h-full bg-amber-500" style={{ width: `${(w.inProgress / w.total) * 100}%` }} />}
                    {w.overdue > 0 && <div className="h-full bg-red-500" style={{ width: `${(w.overdue / w.total) * 100}%` }} />}
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
