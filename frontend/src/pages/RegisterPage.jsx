import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import PublicNavbar from '../components/layout/PublicNavbar';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Alert from '../components/ui/Alert';
import AddressAutocompleteInput from '../components/ui/AddressAutocompleteInput';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { extractErrorMessage } from '../utils/formatters';

export default function RegisterPage() {
  const { t } = useLanguage();
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    address: '',
    lat: null,
    lng: null,
    placeId: null,
    role: 'citizen',
    password: '',
    confirmPassword: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { registerLive, backendStatus } = useAuth();
  const navigate = useNavigate();

  const updateField = (key, val) => setForm((f) => ({ ...f, [key]: val }));

  const hasCapturedCoords =
    typeof form.lat === 'number' &&
    Number.isFinite(form.lat) &&
    typeof form.lng === 'number' &&
    Number.isFinite(form.lng);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (form.password.length < 8) {
      setError(t('auth.passwordMinErr'));
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError(t('auth.passwordMatchErr'));
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        address: form.address.trim(),
        role: form.role,
        password: form.password,
      };
      if (hasCapturedCoords) {
        payload.lat = form.lat;
        payload.lng = form.lng;
      }
      if (form.placeId) {
        payload.placeId = form.placeId;
      }

      const user = await registerLive(payload);
      if (user.role === 'admin') navigate('/admin');
      else if (user.role === 'agent') navigate('/agent');
      else navigate('/citizen');
    } catch (err) {
      setError(extractErrorMessage(err, t('auth.regFailedFallback')));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-mint-50">
      <PublicNavbar />

      <div className="flex-1 flex items-center justify-center px-4 py-8 sm:py-10">
        <Card padding="p-5 sm:p-7" className="w-full max-w-lg">
          <div className="text-center mb-6">
            <h1 className="text-2xl font-bold text-forest-950">{t('auth.registerTitle')}</h1>
            <p className="text-sm text-slate-500 mt-1">{t('auth.registerSub')}</p>
          </div>

          {error && (
            <Alert type="error" className="mb-4">
              {error}
            </Alert>
          )}

          {backendStatus.checked && (!backendStatus.online || !backendStatus.dbConnected) && (
            <Alert type="warning" title={t('auth.dbNotReadyTitle')} className="mb-4">
              {!backendStatus.online ? t('auth.backendOfflineMsg') : t('auth.mongoOfflineMsg')}
            </Alert>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t('auth.fullName')}
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => updateField('name', e.target.value)}
                  placeholder={t('auth.fullNamePh')}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t('auth.phoneNumber')}
                </label>
                <input
                  type="tel"
                  required
                  value={form.phone}
                  onChange={(e) => updateField('phone', e.target.value)}
                  placeholder={t('auth.phonePh')}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t('auth.emailLabel')}
                </label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => updateField('email', e.target.value)}
                  placeholder={t('auth.emailPh')}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t('auth.accountRole')}
                </label>
                <select
                  value={form.role}
                  onChange={(e) => updateField('role', e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="citizen">{t('roles.citizen')}</option>
                  <option value="agent">{t('roles.agent')}</option>
                  <option value="admin">{t('roles.admin')}</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t('auth.addressLabel')}
              </label>
              <AddressAutocompleteInput
                id="register-address"
                name="address"
                required
                value={form.address}
                onChange={(val) =>
                  setForm((f) => ({
                    ...f,
                    address: val,
                    lat: null,
                    lng: null,
                    placeId: null,
                  }))
                }
                onPlaceSelect={({ address, lat, lng, placeId }) =>
                  setForm((f) => ({
                    ...f,
                    address,
                    lat: Number.isFinite(lat) ? lat : null,
                    lng: Number.isFinite(lng) ? lng : null,
                    placeId: placeId || null,
                  }))
                }
                placeholder={t('auth.addressPh')}
              />
              {hasCapturedCoords && (
                <p className="mt-1.5 flex items-center gap-1.5 text-[11px] font-medium text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    {t('auth.coordsCaptured', {
                      lat: form.lat.toFixed(4),
                      lng: form.lng.toFixed(4),
                    })}
                  </span>
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t('auth.passwordLabel')}
                </label>
                <input
                  type="password"
                  required
                  value={form.password}
                  onChange={(e) => updateField('password', e.target.value)}
                  placeholder={t('auth.passwordPh')}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t('auth.confirmPassword')}
                </label>
                <input
                  type="password"
                  required
                  value={form.confirmPassword}
                  onChange={(e) => updateField('confirmPassword', e.target.value)}
                  placeholder={t('auth.confirmPasswordPh')}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            <p className="text-[11px] text-slate-500">{t('auth.roleRedirectNote')}</p>

            <Button type="submit" loading={submitting} className="w-full">
              {t('auth.createAccount')}
            </Button>
          </form>

          <p className="text-center text-sm text-slate-600 mt-5">
            {t('auth.alreadyRegistered')}{' '}
            <Link to="/login" className="font-semibold text-forest-700 hover:underline">
              {t('auth.signInLink')}
            </Link>
          </p>
        </Card>
      </div>
    </div>
  );
}
