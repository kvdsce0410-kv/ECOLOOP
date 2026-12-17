import { CheckCircle2, Circle } from 'lucide-react';
import { PICKUP_STATUSES } from '../../utils/constants';
import { formatDateTime } from '../../utils/formatters';

export default function PickupTimeline({ status, trackingHistory = [] }) {
  const currentIdx = PICKUP_STATUSES.indexOf(status);

  return (
    <div className="space-y-5">
      {/* 4-Stage Progress Bar */}
      <div className="grid grid-cols-4 gap-2">
        {PICKUP_STATUSES.map((stage, idx) => {
          const done = idx <= currentIdx;
          return (
            <div key={stage} className="flex flex-col items-center text-center">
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
                className={`text-xs font-semibold mt-1.5 ${
                  done ? 'text-forest-800' : 'text-slate-400'
                }`}
              >
                {stage}
              </span>
            </div>
          );
        })}
      </div>

      {/* Audit History */}
      {trackingHistory.length > 0 && (
        <div className="border-t border-slate-100 pt-4 space-y-3">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Status Audit Trail
          </p>
          <div className="space-y-2.5">
            {trackingHistory.map((entry, idx) => (
              <div
                key={`${entry.newStatus}-${idx}`}
                className="flex items-start gap-3 text-xs bg-mint-50/60 p-3 rounded-xl border border-emerald-100"
              >
                <div className="h-2 w-2 rounded-full bg-emerald-600 mt-1.5 shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-slate-800">
                      {entry.previousStatus ? `${entry.previousStatus} → ${entry.newStatus}` : entry.newStatus}
                    </span>
                    <span className="text-slate-500">{formatDateTime(entry.timestamp)}</span>
                  </div>
                  {entry.remarks && <p className="text-slate-600 mt-0.5">{entry.remarks}</p>}
                  <p className="text-[11px] text-slate-400 mt-0.5 capitalize">
                    Updated by {entry.updatedByRole}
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
