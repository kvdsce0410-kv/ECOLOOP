export default function StatCard({ title, value, subtitle, icon: Icon, accent = 'emerald' }) {
  const accentMap = {
    emerald: 'bg-emerald-50 text-emerald-700',
    forest: 'bg-forest-100 text-forest-800',
    sky: 'bg-sky-50 text-sky-700',
    amber: 'bg-amber-50 text-amber-700',
  };

  return (
    <div className="bg-white rounded-2xl border border-emerald-100/80 p-4 sm:p-5 shadow-card hover:shadow-soft transition-shadow">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 break-words">
            {title}
          </p>
          <p className="text-xl sm:text-2xl font-bold text-slate-900 mt-1.5 break-words">{value}</p>
          {subtitle && <p className="text-xs text-slate-500 mt-1 break-words">{subtitle}</p>}
        </div>
        {Icon && (
          <div className={`h-11 w-11 rounded-xl flex items-center justify-center shrink-0 ${accentMap[accent] || accentMap.emerald}`}>
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>
    </div>
  );
}
