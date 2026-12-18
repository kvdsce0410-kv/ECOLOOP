import { createContext, useContext, useEffect, useState } from 'react';
import api from '../services/api';
import { DEMO_USERS } from '../services/demoStore';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('ecoloop_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [mode, setMode] = useState(() => localStorage.getItem('ecoloop_mode') || 'live');
  const [backendStatus, setBackendStatus] = useState({ checked: false, online: false, aiOnline: false });
  const [loading, setLoading] = useState(true);

  const checkBackendHealth = async (retries = 2) => {
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const healthRes = await api.get('/health');
        const nextStatus = {
          checked: true,
          online: true,
          dbConnected: Boolean(healthRes.data?.data?.database?.connected),
          aiOnline: Boolean(healthRes.data?.data?.aiService?.reachable),
        };
        setBackendStatus(nextStatus);
        return nextStatus;
      } catch {
        if (attempt < retries) {
          await new Promise((r) => setTimeout(r, 900));
        }
      }
    }
    const offlineStatus = { checked: true, online: false, dbConnected: false, aiOnline: false };
    setBackendStatus(offlineStatus);
    return offlineStatus;
  };

  useEffect(() => {
    let active = true;
    async function bootstrap() {
      await checkBackendHealth(2);

      const token = localStorage.getItem('ecoloop_token');
      const savedMode = localStorage.getItem('ecoloop_mode') || 'live';
      if (token && savedMode === 'live') {
        try {
          const res = await api.get('/auth/me');
          if (active && res.data?.data?.user) {
            setUser(res.data.data.user);
            localStorage.setItem('ecoloop_user', JSON.stringify(res.data.data.user));
          }
        } catch {
          if (active) {
            localStorage.removeItem('ecoloop_token');
            localStorage.removeItem('ecoloop_user');
            setUser(null);
          }
        }
      }
      if (active) setLoading(false);
    }
    bootstrap();

    const handleFocus = () => {
      checkBackendHealth(0);
    };
    window.addEventListener('focus', handleFocus);

    return () => {
      active = false;
      window.removeEventListener('focus', handleFocus);
    };
  }, []);

  const loginLive = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    const { token, user: loggedInUser } = res.data.data;
    localStorage.setItem('ecoloop_mode', 'live');
    localStorage.setItem('ecoloop_token', token);
    localStorage.setItem('ecoloop_user', JSON.stringify(loggedInUser));
    setMode('live');
    setUser(loggedInUser);
    return loggedInUser;
  };

  const registerLive = async (payload) => {
    const res = await api.post('/auth/register', payload);
    const { token, user: newUser } = res.data.data;
    localStorage.setItem('ecoloop_mode', 'live');
    localStorage.setItem('ecoloop_token', token);
    localStorage.setItem('ecoloop_user', JSON.stringify(newUser));
    setMode('live');
    setUser(newUser);
    return newUser;
  };

  const loginDemo = (role = 'citizen') => {
    const demoUser = DEMO_USERS.find((u) => u.role === role) || DEMO_USERS[0];
    localStorage.setItem('ecoloop_mode', 'demo');
    localStorage.removeItem('ecoloop_token');
    localStorage.setItem('ecoloop_user', JSON.stringify(demoUser));
    setMode('demo');
    setUser(demoUser);
    return demoUser;
  };

  const refreshUser = async () => {
    if (mode !== 'live') return user;
    const res = await api.get('/auth/me');
    const refreshed = res.data?.data?.user;
    if (refreshed) {
      setUser(refreshed);
      localStorage.setItem('ecoloop_user', JSON.stringify(refreshed));
    }
    return refreshed;
  };

  const logout = () => {
    localStorage.removeItem('ecoloop_token');
    localStorage.removeItem('ecoloop_user');
    localStorage.setItem('ecoloop_mode', 'live');
    setMode('live');
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        mode,
        isDemo: mode === 'demo',
        backendStatus,
        loading,
        loginLive,
        registerLive,
        loginDemo,
        refreshUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
