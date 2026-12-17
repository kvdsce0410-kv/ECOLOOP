export function SkeletonLine({ className = 'h-4 w-full' }) {
  return <div className={`animate-pulse rounded-lg bg-emerald-100/70 ${className}`} />;
}

export function SkeletonCard() {
  return (
    <div className="bg-white rounded-2xl border border-emerald-100 p-5 space-y-3 shadow-card">
      <SkeletonLine className="h-4 w-1/3" />
      <SkeletonLine className="h-8 w-1/2" />
      <SkeletonLine className="h-3 w-2/3" />
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <SkeletonCard key={i} />
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-emerald-100 p-5 h-72 animate-pulse" />
        <div className="bg-white rounded-2xl border border-emerald-100 p-5 h-72 animate-pulse" />
      </div>
    </div>
  );
}
