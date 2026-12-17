export default function TutorialDetailLoading() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-14 space-y-10 animate-pulse">
      <div className="h-4 bg-slate-200 rounded w-64" />
      <div className="space-y-4 max-w-4xl">
        <div className="h-6 bg-slate-200 rounded w-48" />
        <div className="h-10 bg-slate-200 rounded w-3/4" />
        <div className="h-5 bg-slate-100 rounded w-full" />
      </div>
      <div className="max-w-4xl aspect-video bg-slate-200 rounded-2xl" />
    </div>
  );
}
