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
      <div className="min-h-screen flex items-center justify-center bg-primary">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 border-2 border-accent-violet/30 border-t-accent-violet rounded-full animate-spin" />
          <span className="text-sm text-muted">Joining workspace...</span>
        </div>
      </div>
    );
  }
  return null;
}
