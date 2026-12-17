export default function TutorialsLoading() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-16 space-y-10">
      <div className="space-y-4 max-w-3xl animate-pulse">
        <div className="h-4 bg-slate-200 rounded w-36" />
        <div className="h-10 bg-slate-200 rounded w-3/4" />
        <div className="h-5 bg-slate-100 rounded w-full" />
      </div>
      <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-xs h-44 animate-pulse" />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {[1, 2, 3, 4, 5, 6].map((n) => (
          <div
            key={n}
            className="rounded-2xl bg-white border border-slate-200 shadow-2xs overflow-hidden animate-pulse space-y-4 p-4"
          >
            <div className="w-full aspect-video bg-slate-100 rounded-xl" />
            <div className="h-4 bg-slate-100 rounded w-3/4" />
            <div className="h-3 bg-slate-100 rounded w-full" />
            <div className="h-3 bg-slate-100 rounded w-1/2" />
          </div>
        ))}
      </div>
    </div>
  );
}
