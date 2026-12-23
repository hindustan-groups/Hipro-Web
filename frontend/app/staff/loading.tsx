export default function StaffLoading() {
  return (
    <div className="space-y-4 sm:space-y-6 animate-pulse">
      <div className="rounded-3xl bg-white border border-slate-200 p-5 sm:p-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-slate-200 shrink-0" />
          <div className="space-y-2 flex-1 max-w-xs">
            <div className="h-4 bg-slate-200 rounded-lg w-3/4" />
            <div className="h-3 bg-slate-100 rounded-lg w-1/2" />
          </div>
        </div>
        <div className="h-10 w-28 rounded-xl bg-slate-200 shrink-0" />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="rounded-2xl bg-white border border-slate-200 p-4 space-y-2.5">
            <div className="w-8 h-8 rounded-xl bg-slate-100" />
            <div className="h-3.5 bg-slate-200 rounded w-2/3" />
            <div className="h-2.5 bg-slate-100 rounded w-1/2" />
          </div>
        ))}
      </div>

      <div className="rounded-3xl bg-white border border-slate-200 p-5 space-y-3">
        <div className="h-4 bg-slate-200 rounded w-40" />
        <div className="h-16 bg-slate-100 rounded-2xl" />
        <div className="h-16 bg-slate-100 rounded-2xl" />
      </div>
    </div>
  );
}
