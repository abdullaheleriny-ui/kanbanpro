import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store';
import { fetchAPI } from '../lib/api';
import { Eye, EyeOff, ArrowRight } from 'lucide-react';

export default function RegisterPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { setAuth, token } = useAuthStore();
  const navigate = useNavigate();

  useEffect(() => { if (token) navigate('/boards'); }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const data = await fetchAPI('/auth/register', { method: 'POST', body: JSON.stringify({ name, email, password }) });
      setAuth(data.user, data.token);
      navigate('/boards');
    } catch (err: any) { setError(err.message); }
    finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen flex">
      <div className="hidden lg:flex w-1/2 bg-gradient-warm items-center justify-center relative overflow-hidden">
        <div className="absolute w-[400px] h-[400px] rounded-full bg-accent-violet/10 -top-20 -left-20" />
        <div className="absolute w-[300px] h-[300px] rounded-full bg-accent-pink/10 -bottom-10 -right-10" />
        <div className="absolute w-[200px] h-[200px] rounded-full bg-accent-violet/5 top-1/3 right-1/4" />
        <div className="relative z-10 flex flex-col items-center">
          <div className="w-20 h-20 rounded-2xl bg-gradient-brand flex items-center justify-center shadow-glow-strong mb-6">
            <span className="text-2xl font-bold text-white">FS</span>
          </div>
          <h1 className="text-4xl font-bold text-bright mb-3">FlowSync</h1>
          <p className="text-lg text-primary/80">Start your journey</p>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center bg-primary px-6">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="w-full max-w-[400px]"
        >
          <div className="text-center mb-8">
            <div className="lg:hidden inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-brand mb-4 shadow-glow">
              <span className="text-lg font-bold text-white">FS</span>
            </div>
            <h2 className="text-2xl font-bold text-bright mb-2">Create account</h2>
            <p className="text-sm text-secondary">Get started with FlowSync</p>
          </div>

          <div className="bg-secondary rounded-2xl border border-default p-8 shadow-card">
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2 }}
                className="mb-5 p-3 rounded-xl bg-accent-red/10 border border-accent-red/20 text-sm text-accent-red"
              >
                {error}
              </motion.div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-secondary mb-1.5">Full Name</label>
                <input type="text" value={name} onChange={(e) => setName(e.target.value)} className="input-field" placeholder="John Doe" required />
              </div>
              <div>
                <label className="block text-xs font-medium text-secondary mb-1.5">Email</label>
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="input-field" placeholder="you@company.com" required />
              </div>
              <div>
                <label className="block text-xs font-medium text-secondary mb-1.5">Password</label>
                <div className="relative">
                  <input type={showPw ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} className="input-field pr-10" placeholder="Min 6 characters" required minLength={6} />
                  <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-primary transition-colors">
                    {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-secondary mb-1.5">Confirm Password</label>
                <input type={showPw ? 'text' : 'password'} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="input-field" placeholder="Confirm your password" required minLength={6} />
              </div>
              <button type="submit" disabled={loading} className="btn-primary w-full py-2.5 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed">
                {loading ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <>Create Account <ArrowRight size={16} /></>}
              </button>
            </form>
          </div>

          <p className="text-center text-sm text-secondary mt-6">
            Already have an account?{' '}
            <Link to="/login" className="text-accent-violet-light hover:text-accent-violet font-medium transition-colors">Login</Link>
          </p>
        </motion.div>
      </div>
    </div>
  );
}
