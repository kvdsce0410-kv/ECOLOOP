import { Bell, CheckCheck } from 'lucide-react';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import { useLanguage } from '../../context/LanguageContext';
import { formatDateTime } from '../../utils/formatters';

export default function NotificationsPanel({ notifications = [], onMarkRead, onMarkAllRead }) {
  const { t, localizeNotification } = useLanguage();
  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">{t('notifications.title')}</h2>
          <p className="text-xs text-slate-500">
            {t('notifications.unreadCount', { count: unreadCount })}
          </p>
        </div>
        {unreadCount > 0 && onMarkAllRead && (
          <Button size="sm" variant="secondary" onClick={onMarkAllRead}>
            <CheckCheck className="h-4 w-4" />
            {t('notifications.markAllRead')}
          </Button>
        )}
      </div>

      {notifications.length === 0 ? (
        <EmptyState
          icon={Bell}
          title={t('notifications.emptyTitle')}
          description={t('notifications.emptyDesc')}
        />
      ) : (
        <div className="space-y-2.5">
          {notifications.map((n) => {
            const localized = localizeNotification(n);
            return (
              <div
                key={n._id}
                className={`p-3.5 rounded-xl border transition-colors ${
                  n.read ? 'bg-white border-slate-100' : 'bg-mint-50 border-emerald-200'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5 sm:gap-3">
                  <div className="space-y-0.5 min-w-0">
                    <p className="text-sm font-semibold text-slate-900">{localized.title}</p>
                    <p className="text-xs text-slate-600">{localized.message}</p>
                    <p className="text-[11px] text-slate-400">{formatDateTime(n.createdAt)}</p>
                  </div>
                  {!n.read && onMarkRead && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="self-start shrink-0"
                      onClick={() => onMarkRead(n._id)}
                    >
                      {t('notifications.markRead')}
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
