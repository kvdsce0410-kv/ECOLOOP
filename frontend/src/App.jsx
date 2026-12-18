import { useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { APIProvider } from '@vis.gl/react-google-maps';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import ProtectedRoute from './routes/ProtectedRoute';
import CitizenDashboard from './dashboards/citizen/CitizenDashboard';
import AgentDashboard from './dashboards/agent/AgentDashboard';
import AdminDashboard from './dashboards/admin/AdminDashboard';
import { GoogleMapsEnabledContext } from './hooks/useAutocompleteSuggestions';

const rawMapsKey = typeof import.meta.env.VITE_GOOGLE_MAPS_API_KEY === 'string'
  ? import.meta.env.VITE_GOOGLE_MAPS_API_KEY.trim()
  : '';
const GOOGLE_MAPS_API_KEY = rawMapsKey && rawMapsKey !== '50' && rawMapsKey.length >= 15 ? rawMapsKey : '';

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />

      <Route
        path="/citizen/*"
        element={
          <ProtectedRoute allowedRoles={['citizen']}>
            <CitizenDashboard />
          </ProtectedRoute>
        }
      />

      <Route
        path="/agent/*"
        element={
          <ProtectedRoute allowedRoles={['agent']}>
            <AgentDashboard />
          </ProtectedRoute>
        }
      />

      <Route
        path="/admin/*"
        element={
          <ProtectedRoute allowedRoles={['admin']}>
            <AdminDashboard />
          </ProtectedRoute>
        }
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  useEffect(() => {
    const handleQuota = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuota);
  }, []);

  const content = (
    <GoogleMapsEnabledContext.Provider value={Boolean(GOOGLE_MAPS_API_KEY)}>
      {quotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}
      <AppRoutes />
    </GoogleMapsEnabledContext.Provider>
  );

  if (!GOOGLE_MAPS_API_KEY) {
    return content;
  }

  return (
    <APIProvider apiKey={GOOGLE_MAPS_API_KEY} region="IN" libraries={['places', 'marker']}>
      {content}
    </APIProvider>
  );
}
