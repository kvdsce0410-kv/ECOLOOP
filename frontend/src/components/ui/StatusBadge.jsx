import { STATUS_STYLES } from '../../utils/constants';
import { useLanguage } from '../../context/LanguageContext';

export default function StatusBadge({ status, className = '' }) {
  const { translateStatus } = useLanguage();
  const style = STATUS_STYLES[status] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${style} ${className}`}
    >
      {translateStatus(status)}
    </span>
  );
}
