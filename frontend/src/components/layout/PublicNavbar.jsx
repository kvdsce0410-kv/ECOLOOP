import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import Logo from '../ui/Logo';
import Button from '../ui/Button';
import LanguageSelector from '../ui/LanguageSelector';
import { useAuth } from '../../context/AuthContext';

export default function PublicNavbar() {
  const [open, setOpen] = useState(false);
  const { user } = useAuth();
  const { t } = useTranslation();
  const location = useLocation();

  const dashboardPath =
    user?.role === 'admin'
      ? '/admin'
      : user?.role === 'agent'
      ? '/agent'
      : '/citizen';

  const navLinks = [
    { label: t('nav.home'), href: '/#home' },
    { label: t('nav.about'), href: '/#about' },
    { label: t('nav.howItWorks'), href: '/#how-it-works' },
    { label: t('nav.features'), href: '/#features' },
  ];

  return (
    <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-emerald-100">
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
        <Link to="/" onClick={() => setOpen(false)} className="shrink-0">
          <Logo />
        </Link>

        <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600">
          {navLinks.map((item) => (
            <a
              key={item.href}
              href={location.pathname === '/' ? item.href.replace('/', '') : item.href}
              className="hover:text-forest-700 transition-colors whitespace-nowrap"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="hidden lg:flex items-center gap-3 shrink-0">
          <LanguageSelector />
          {user ? (
            <Link to={dashboardPath}>
              <Button size="sm">{t('common.openDashboard')}</Button>
            </Link>
          ) : (
            <>
              <Link to="/login">
                <Button variant="ghost" size="sm">
                  {t('common.login')}
                </Button>
              </Link>
              <Link to="/register">
                <Button size="sm">{t('common.register')}</Button>
              </Link>
            </>
          )}
        </div>

        <div className="lg:hidden flex items-center gap-2 shrink-0">
          <LanguageSelector compact />
          <button
            type="button"
            className="p-2 rounded-lg text-slate-600 hover:bg-emerald-50"
            onClick={() => setOpen((v) => !v)}
            aria-label={t('common.toggleNav')}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="lg:hidden border-t border-emerald-100 bg-white px-4 py-4 space-y-2.5 shadow-lg">
          {navLinks.map((item) => (
            <a
              key={item.href}
              href={location.pathname === '/' ? item.href.replace('/', '') : item.href}
              onClick={() => setOpen(false)}
              className="block py-2 text-sm font-medium text-slate-700 hover:text-forest-700"
            >
              {item.label}
            </a>
          ))}
          <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row gap-2">
            {user ? (
              <Link to={dashboardPath} className="w-full" onClick={() => setOpen(false)}>
                <Button className="w-full min-h-[42px]" size="sm">
                  {t('common.openDashboard')}
                </Button>
              </Link>
            ) : (
              <>
                <Link to="/login" className="flex-1" onClick={() => setOpen(false)}>
                  <Button variant="secondary" className="w-full min-h-[42px]" size="sm">
                    {t('common.login')}
                  </Button>
                </Link>
                <Link to="/register" className="flex-1" onClick={() => setOpen(false)}>
                  <Button className="w-full min-h-[42px]" size="sm">
                    {t('common.register')}
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
