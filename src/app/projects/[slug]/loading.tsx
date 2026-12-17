export default function ProjectDetailLoading() {
  return (
    <div className="w-full max-w-3xl mx-auto px-3 sm:px-6 py-5 sm:py-8 space-y-5 sm:space-y-6">
      <div className="h-4 bg-slate-200 rounded w-48 animate-pulse" />
      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-4 sm:p-6 space-y-4 animate-pulse">
        <div className="flex items-start gap-3.5 sm:gap-4">
          <div className="w-20 h-20 rounded-2xl bg-slate-100 shrink-0" />
          <div className="flex-1 space-y-2">
            <div className="h-6 bg-slate-100 rounded w-2/3" />
            <div className="h-3 bg-slate-100 rounded w-1/2" />
            <div className="h-5 bg-slate-100 rounded w-1/3" />
          </div>
        </div>
        <div className="h-16 bg-slate-100 rounded-xl" />
        <div className="h-12 bg-slate-200 rounded-xl" />
      </div>
      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm h-64 animate-pulse" />
    </div>
  );
}
