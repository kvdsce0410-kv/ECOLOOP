import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lock, Mail, PlayCircle } from 'lucide-react';
import PublicNavbar from '../components/layout/PublicNavbar';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Alert from '../components/ui/Alert';
import { useAuth } from '../context/AuthContext';
import { extractErrorMessage } from '../utils/formatters';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { loginLive, loginDemo, backendStatus } = useAuth();
  const navigate = useNavigate();

  const redirectByRole = (role) => {
    if (role === 'admin') navigate('/admin');
    else if (role === 'agent') navigate('/agent');
    else navigate('/citizen');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const loggedUser = await loginLive(email.trim(), password);
      redirectByRole(loggedUser.role);
    } catch (err) {
      setError(extractErrorMessage(err, 'Invalid credentials or backend unavailable.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemo = (role) => {
    const demoUser = loginDemo(role);
    redirectByRole(demoUser.role);
  };

  return (
    <div className="min-h-screen flex flex-col bg-mint-50">
      <PublicNavbar />

      <div className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md space-y-5">
          <Card padding="p-7">
            <div className="text-center mb-6">
              <h1 className="text-2xl font-bold text-forest-950">Welcome Back to EcoLoop</h1>
              <p className="text-sm text-slate-500 mt-1">
                Sign in to access your Citizen, Collection Agent, or Admin portal.
              </p>
            </div>

            {error && (
              <Alert type="error" className="mb-4">
                {error}
              </Alert>
            )}

            {backendStatus.checked && !backendStatus.online && (
              <Alert type="warning" title="Backend Server Offline" className="mb-4">
                Live API is unreachable right now. Start the Express backend or explore with the
                clearly labelled Demo Mode below.
              </Alert>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <Button type="submit" loading={submitting} className="w-full">
                Sign In (Live Mode)
              </Button>
            </form>

            <p className="text-center text-sm text-slate-600 mt-5">
              Don&apos;t have an account?{' '}
              <Link to="/register" className="font-semibold text-forest-700 hover:underline">
                Register here
              </Link>
            </p>
          </Card>

          <Card padding="p-5" className="bg-amber-50/70 border-amber-200">
            <div className="flex items-center gap-2 text-amber-900 font-semibold text-sm mb-2">
              <PlayCircle className="h-4 w-4" />
              <span>Interactive Demo Mode (Simulated Data)</span>
            </div>
            <p className="text-xs text-amber-800 mb-3">
              Explore role-based workflows with isolated sample data without connecting to MongoDB
              Atlas.
            </p>
            <div className="grid grid-cols-3 gap-2">
              <Button size="sm" variant="secondary" onClick={() => handleDemo('citizen')}>
                Demo Citizen
              </Button>
              <Button size="sm" variant="secondary" onClick={() => handleDemo('agent')}>
                Demo Agent
              </Button>
              <Button size="sm" variant="secondary" onClick={() => handleDemo('admin')}>
                Demo Admin
              </Button>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
