import { AlertCircle, CheckCircle2, Info, AlertTriangle } from 'lucide-react';

const STYLES = {
  error: {
    box: 'bg-rose-50 border-rose-200 text-rose-800',
    Icon: AlertCircle,
  },
  success: {
    box: 'bg-emerald-50 border-emerald-200 text-emerald-800',
    Icon: CheckCircle2,
  },
  warning: {
    box: 'bg-amber-50 border-amber-200 text-amber-800',
    Icon: AlertTriangle,
  },
  info: {
    box: 'bg-sky-50 border-sky-200 text-sky-800',
    Icon: Info,
  },
};

export default function Alert({ type = 'info', title, children, className = '' }) {
  const { box, Icon } = STYLES[type] || STYLES.info;
  return (
    <div className={`flex items-start gap-3 p-3.5 rounded-xl border text-sm ${box} ${className}`}>
      <Icon className="h-5 w-5 shrink-0 mt-0.5" />
      <div className="space-y-0.5">
        {title && <p className="font-semibold">{title}</p>}
        <div>{children}</div>
      </div>
    </div>
  );
}
