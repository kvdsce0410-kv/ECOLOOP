import { X } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export default function Modal({ open, onClose, title, children, maxWidth = 'max-w-lg' }) {
  const { t } = useTranslation();

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 backdrop-blur-sm">
      <div
        className={`w-full ${maxWidth} bg-white rounded-2xl shadow-xl border border-emerald-100 overflow-hidden max-h-[90dvh] flex flex-col`}
      >
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 sm:py-4 border-b border-slate-100 shrink-0">
          <h3 className="text-sm sm:text-base font-bold text-slate-900 min-w-0 break-words">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.closeModal')}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="p-4 sm:p-5 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}
