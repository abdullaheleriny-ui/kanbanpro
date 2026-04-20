import { useState, useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X, CheckCircle, AlertCircle, Info } from 'lucide-react';

type ToastType = 'success' | 'error' | 'info' | 'remove';

interface Toast {
  id: number;
  message: string;
  type: ToastType;
}

let toastId = 0;
const listeners: Set<(t: Toast) => void> = new Set();

export function toast(message: string, type: ToastType = 'success') {
  const t = { id: ++toastId, message, type };
  listeners.forEach((fn) => fn(t));
  setTimeout(() => {
    listeners.forEach((fn) => fn({ ...t, type: 'remove' }));
  }, 3500);
}

const icons = {
  success: <CheckCircle size={16} className="text-accent-green" />,
  error: <AlertCircle size={16} className="text-accent-red" />,
  info: <Info size={16} className="text-accent-violet" />,
  remove: null,
};

const borderMap: Record<string, string> = {
  success: 'border-l-accent-green',
  error: 'border-l-accent-red',
  info: 'border-l-accent-violet',
  remove: '',
};

export default function ToastContainer() {
  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => {
    const handler = (t: Toast) => {
      setToasts((prev) => {
        if (t.type === 'remove') return prev.filter((x) => x.id !== t.id);
        return [...prev, t];
      });
    };
    listeners.add(handler);
    return () => { listeners.delete(handler); };
  }, []);

  return (
    <div className="fixed bottom-6 right-6 z-[9999] flex flex-col-reverse gap-2">
      <AnimatePresence mode="popLayout">
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            layout
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, x: 100, scale: 0.95 }}
            transition={{ duration: 0.2 }}
            className={`flex items-center gap-2.5 px-4 py-3 rounded-xl bg-elevated border-l-4 ${borderMap[t.type]} shadow-glow`}
          >
            {icons[t.type]}
            <span className="text-sm text-bright">{t.message}</span>
            <button
              onClick={() => setToasts((p) => p.filter((x) => x.id !== t.id))}
              className="ml-2 text-muted hover:text-accent-violet transition-colors"
            >
              <X size={14} />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
