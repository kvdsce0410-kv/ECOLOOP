import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { LogOut, Menu, X, AlertTriangle, ShieldCheck, ExternalLink, RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import Logo from '../ui/Logo';
import LanguageSelector from '../ui/LanguageSelector';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';

export default function DashboardLayout({ title, subtitle, navItems, onRefresh, children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user, isDemo, logout } = useAuth();
  const { t } = useTranslation();
  const { translateRole } = useLanguage();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-dvh flex bg-mint-50 overflow-x-clip">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 h-dvh w-72 sm:w-64 bg-forest-950 text-white flex flex-col transition-transform duration-200 lg:sticky lg:top-0 lg:translate-x-0 shrink-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-forest-800 shrink-0">
          <div className="shrink-0">
            <Logo light size="sm" />
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-2 rounded-lg text-emerald-200 hover:text-white hover:bg-forest-900"
            aria-label={t('common.closeSidebar')}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-4 py-3 border-b border-forest-900 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-full bg-emerald-600/30 border border-emerald-400/40 flex items-center justify-center text-sm font-bold text-emerald-200 shrink-0">
              {user?.name?.charAt(0)?.toUpperCase() || 'U'}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white truncate">{user?.name}</p>
              <p className="text-[11px] uppercase tracking-wider text-emerald-300 font-medium truncate">
                {translateRole(user?.role)}
              </p>
            </div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center justify-between gap-2 px-3.5 py-2.5 min-h-[42px] rounded-xl text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-emerald-100/80 hover:bg-forest-900 hover:text-white'
                  }`
                }
              >
                <span className="flex items-center gap-3 min-w-0">
                  {Icon && <Icon className="h-4 w-4 shrink-0" />}
                  <span className="leading-snug truncate">{item.label}</span>
                </span>
                {Number(item.badge) > 0 && (
                  <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-amber-400 text-forest-950 shrink-0">
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-forest-900 space-y-1 shrink-0">
          <Link
            to="/"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden w-full flex items-center gap-2.5 px-3.5 py-2.5 min-h-[44px] rounded-xl text-sm font-medium text-emerald-200 hover:bg-forest-900 hover:text-white transition-colors"
          >
            <ExternalLink className="h-4 w-4 shrink-0" />
            <span>{t('common.publicSite')}</span>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-2.5 px-3.5 py-2.5 min-h-[44px] rounded-xl text-sm font-medium text-rose-200 hover:bg-rose-500/20 hover:text-white transition-colors"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            <span>{t('common.signOut')}</span>
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        {isDemo ? (
          <div className="bg-amber-500 text-slate-950 px-3 sm:px-4 py-1.5 text-[11px] sm:text-xs font-semibold flex items-center justify-center gap-2 text-center">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{t('common.demoModeBanner')}</span>
          </div>
        ) : (
          <div className="bg-forest-800 text-emerald-100 px-3 sm:px-4 py-1 text-[11px] font-medium flex items-center justify-center gap-1.5 text-center">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-300 shrink-0" />
            <span>{t('common.liveModeBanner')}</span>
          </div>
        )}

        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-emerald-100 px-3 sm:px-6 lg:px-8 min-h-16 py-2 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-slate-600 hover:bg-emerald-50 shrink-0"
              aria-label={t('common.openSidebar')}
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0 flex-1">
              <h1 className="text-sm sm:text-lg font-bold text-slate-900 truncate">{title}</h1>
              {subtitle && (
                <p className="hidden xs:block sm:block text-[11px] sm:text-xs text-slate-500 truncate">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            {onRefresh && (
              <button
                type="button"
                onClick={onRefresh}
                title={t('common.refresh')}
                aria-label={t('common.refresh')}
                className="p-2 min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-slate-600 hover:text-forest-800 hover:bg-emerald-50 transition-colors"
              >
                <RefreshCw className="h-4 w-4" />
              </button>
            )}
            <LanguageSelector compact />
            <Link
              to="/"
              className="hidden sm:inline-block text-xs font-semibold text-forest-700 hover:text-emerald-600 whitespace-nowrap"
            >
              {t('common.publicSite')}
            </Link>
          </div>
        </header>

        <main className="flex-1 p-3.5 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto min-w-0">{children}</main>
      </div>
    </div>
  );
}
