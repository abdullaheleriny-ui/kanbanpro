import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuthStore, useWorkspaceStore } from '../store';
import { toast } from '../components/ToastContainer';

export default function JoinPage() {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const { loadFromStorage } = useAuthStore();
  const { joinWorkspace } = useWorkspaceStore();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadFromStorage();
  }, [loadFromStorage]);

  useEffect(() => {
    const savedToken = localStorage.getItem('token');
    if (!savedToken || !token) {
      if (token) {
        localStorage.setItem('pendingJoinUrl', `/join/${token}`);
      }
      navigate('/login');
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const ws = await joinWorkspace(token);
        if (cancelled) return;
        toast(`Joined "${ws.name || 'workspace'}" successfully!`);
      } catch (err: any) {
        if (cancelled) return;
        toast(err.message || 'Invalid or expired invite link', 'error');
      } finally {
        if (!cancelled) {
          localStorage.removeItem('pendingJoinUrl');
          setLoading(false);
          navigate('/boards');
        }
      }
    })();
    return () => { cancelled = true; };
  }, [token]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface-0">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-accent-blue/30 border-t-accent-blue rounded-full animate-spin" />
          <span className="text-sm text-white/30">Joining workspace...</span>
        </div>
      </div>
    );
  }
  return null;
}
