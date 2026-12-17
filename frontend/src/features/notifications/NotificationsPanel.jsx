import { Bell, CheckCheck } from 'lucide-react';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import { formatDateTime } from '../../utils/formatters';

export default function NotificationsPanel({ notifications = [], onMarkRead, onMarkAllRead }) {
  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Notifications</h2>
          <p className="text-xs text-slate-500">{unreadCount} unread updates</p>
        </div>
        {unreadCount > 0 && onMarkAllRead && (
          <Button size="sm" variant="secondary" onClick={onMarkAllRead}>
            <CheckCheck className="h-4 w-4" />
            Mark All Read
          </Button>
        )}
      </div>

      {notifications.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="No notifications yet"
          description="Updates about pickup assignments, weight verification, and Eco-Points will appear here."
        />
      ) : (
        <div className="space-y-2.5">
          {notifications.map((n) => (
            <div
              key={n._id}
              className={`p-3.5 rounded-xl border transition-colors ${
                n.read
                  ? 'bg-white border-slate-100'
                  : 'bg-mint-50 border-emerald-200'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-0.5">
                  <p className="text-sm font-semibold text-slate-900">{n.title}</p>
                  <p className="text-xs text-slate-600">{n.message}</p>
                  <p className="text-[11px] text-slate-400">{formatDateTime(n.createdAt)}</p>
                </div>
                {!n.read && onMarkRead && (
                  <Button size="sm" variant="ghost" onClick={() => onMarkRead(n._id)}>
                    Mark Read
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
