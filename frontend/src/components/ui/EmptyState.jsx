import { Inbox } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

export default function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action = null,
}) {
  const { t } = useLanguage();
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-4 rounded-2xl border border-dashed border-emerald-200 bg-mint-50/50">
      <div className="h-12 w-12 rounded-2xl bg-emerald-100 text-forest-700 flex items-center justify-center mb-3">
        <Icon className="h-6 w-6" />
      </div>
      <h3 className="text-base font-semibold text-slate-800">{title || t('common.noRecords')}</h3>
      <p className="text-sm text-slate-500 max-w-sm mt-1">
        {description || t('common.nothingYet')}
      </p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
