export default function ProjectsLoading() {
  return (
    <div className="w-full max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-6 sm:py-10 md:py-14 space-y-6 sm:space-y-10 overflow-x-hidden">
      <div className="rounded-2xl sm:rounded-3xl bg-slate-900 p-5 sm:p-8 md:p-12 h-56 sm:h-64 animate-pulse border border-slate-800" />
      <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200 shadow-sm h-32 animate-pulse" />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
        {[1, 2, 3, 4, 5, 6].map((n) => (
          <div
            key={n}
            className="rounded-3xl bg-white border border-slate-200 p-5 h-72 animate-pulse space-y-4"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-slate-100 shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="h-4 bg-slate-100 rounded w-3/4" />
                <div className="h-3 bg-slate-100 rounded w-1/2" />
              </div>
            </div>
            <div className="h-3 bg-slate-100 rounded w-full" />
            <div className="h-3 bg-slate-100 rounded w-5/6" />
          </div>
        ))}
      </div>
    </div>
  );
}
