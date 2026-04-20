import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { fetchAPI } from '../lib/api';
import { ClipboardCheck, ArrowRight, Inbox } from 'lucide-react';

interface PortalBoard {
  id: string;
  title: string;
  description: string;
  background: string;
  workspaceName: string;
  boardRole: string;
  createdAt: string;
}

export default function PortalPage() {
  const navigate = useNavigate();
  const [boards, setBoards] = useState<PortalBoard[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const data = await fetchAPI('/portal/boards');
        setBoards(Array.isArray(data) ? data : []);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full bg-primary">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-accent-violet/30 border-t-accent-violet rounded-full animate-spin" />
          <span className="text-sm text-muted">Loading portal…</span>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto bg-primary">
      <div className="max-w-5xl mx-auto p-6 lg:p-10">
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="mb-10"
        >
          <div className="flex items-center gap-3 mb-1">
            <ClipboardCheck size={24} className="text-accent-violet" />
            <h1 className="text-2xl font-bold text-gradient">Client Review Portal</h1>
          </div>
          <p className="text-sm text-secondary ml-9">
            Review tasks, provide feedback, approve or reject
          </p>
        </motion.div>

        {boards.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
            className="text-center py-24"
          >
            <div className="w-14 h-14 rounded-xl bg-tertiary flex items-center justify-center mx-auto mb-4">
              <Inbox size={28} className="text-muted" />
            </div>
            <h3 className="text-lg font-medium text-secondary mb-1">No boards assigned</h3>
            <p className="text-sm text-muted">
              Boards will appear here when assigned for your review.
            </p>
          </motion.div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {boards.map((board, i) => (
              <motion.div
                key={board.id}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05, duration: 0.2 }}
                onClick={() => navigate(`/portal/boards/${board.id}`)}
                className="card-hover group cursor-pointer rounded-xl overflow-hidden"
              >
                <div
                  className="h-20 bg-gradient-to-r from-accent-violet/80 to-accent-cyan/60"
                  style={{ backgroundColor: board.background || '#7C3AED' }}
                />
                <div className="p-4">
                  <h3 className="font-semibold text-bright text-sm mb-1 flex items-center justify-between">
                    <span className="truncate">{board.title}</span>
                    <ArrowRight
                      size={14}
                      className="text-muted group-hover:text-accent-violet transition flex-shrink-0 ml-2"
                    />
                  </h3>
                  <p className="text-xs text-muted truncate">
                    <span className="badge bg-elevated text-secondary mr-1">{board.workspaceName || 'Workspace'}</span>
                  </p>
                  <button className="mt-3 text-xs font-medium px-3 py-1.5 rounded-lg bg-gradient-brand text-white opacity-0 group-hover:opacity-100 transition-all duration-150">
                    Review
                  </button>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
