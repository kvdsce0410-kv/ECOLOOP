import { AlertCircle, CheckCircle2, Circle } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { formatDateTime } from '../../utils/formatters';

export default function PickupTimeline({ status, trackingHistory = [], rejectionReason = '' }) {
  const { t, translateStatus, translateRole, localizeRemark } = useLanguage();

  const adminAccepted = trackingHistory.some(
    (h) => h.newStatus === 'Accepted' && h.updatedByRole === 'admin'
  );
  const agentAccepted =
    trackingHistory.some((h) => h.newStatus === 'Accepted' && h.updatedByRole === 'agent') ||
    (status === 'Accepted' && !adminAccepted && trackingHistory.some((h) => h.newStatus === 'Assigned'));

  const progressStages = ['Requested'];
  if (adminAccepted) progressStages.push('Accepted');
  progressStages.push('Assigned');
  if (agentAccepted) progressStages.push('Accepted');
  progressStages.push('On the Way', 'Collected', 'Completed', 'Recycled');

  const currentIdx = progressStages.lastIndexOf(status);
  const lastRejection = [...trackingHistory].reverse().find((h) => h.newStatus === 'Rejected');
  const reasonText = localizeRemark(rejectionReason || lastRejection?.remarks || '');

  return (
    <div className="space-y-5">
      {status === 'Rejected' ? (
        <div className="flex items-start gap-3 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-900">
          <AlertCircle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <p className="text-sm font-bold">{t('timeline.rejectedTitle')}</p>
            {reasonText && (
              <p className="text-xs text-rose-800">
                {t('timeline.rejectedReason', { reason: reasonText })}
              </p>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5">
          {progressStages.map((stage, idx) => {
            const done = currentIdx >= 0 && idx <= currentIdx;
            return (
              <div key={`${stage}-${idx}`} className="flex flex-col items-center text-center">
                <div
                  className={`h-8 w-8 rounded-full flex items-center justify-center border ${
                    done
                      ? 'bg-emerald-600 border-emerald-600 text-white'
                      : 'bg-white border-slate-300 text-slate-400'
                  }`}
                >
                  {done ? <CheckCircle2 className="h-4 w-4" /> : <Circle className="h-4 w-4" />}
                </div>
                <span
                  className={`text-[11px] font-semibold mt-1.5 leading-tight ${
                    done ? 'text-forest-800' : 'text-slate-400'
                  }`}
                >
                  {translateStatus(stage)}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* Audit History */}
      {trackingHistory.length > 0 && (
        <div className="border-t border-slate-100 pt-4 space-y-3">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
            {t('timeline.auditTrail')}
          </p>
          <div className="space-y-2.5">
            {trackingHistory.map((entry, idx) => (
              <div
                key={`${entry.newStatus}-${idx}`}
                className="flex items-start gap-3 text-xs bg-mint-50/60 p-3 rounded-xl border border-emerald-100"
              >
                <div
                  className={`h-2 w-2 rounded-full mt-1.5 shrink-0 ${
                    entry.newStatus === 'Rejected' ? 'bg-rose-600' : 'bg-emerald-600'
                  }`}
                />
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-slate-800">
                      {entry.previousStatus
                        ? `${translateStatus(entry.previousStatus)} → ${translateStatus(
                            entry.newStatus
                          )}`
                        : translateStatus(entry.newStatus)}
                    </span>
                    <span className="text-slate-500">{formatDateTime(entry.timestamp)}</span>
                  </div>
                  {entry.remarks && <p className="text-slate-600 mt-0.5">{localizeRemark(entry.remarks)}</p>}
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {t('timeline.updatedBy', { role: translateRole(entry.updatedByRole) })}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
