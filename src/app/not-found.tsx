import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: '404 — Page Not Found',
  description: "We can't find that page.",
};

export default function NotFound() {
  return (
    <section
      data-not-found-page="true"
      className="relative w-full min-h-[calc(100dvh-4rem)] overflow-hidden bg-[#050a14] flex flex-col items-center justify-center px-6 text-center"
    >
      {/* Subtle Decorative Orbital Arc — Bottom-Left */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-[240px] -left-[220px] w-[480px] h-[480px] sm:w-[680px] sm:h-[680px] sm:-bottom-[320px] sm:-left-[280px] rounded-full border border-white/[0.06]"
      >
        <span
          className="absolute w-1.5 h-1.5 rounded-full bg-white/25 -translate-x-1/2 -translate-y-1/2"
          style={{ left: '88.3%', top: '17.86%' }}
        />
      </div>

      {/* Subtle Decorative Orbital Arc — Right Edge */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 -translate-y-1/2 -right-[300px] sm:-right-[380px] w-[540px] h-[540px] sm:w-[760px] sm:h-[760px] rounded-full border border-white/[0.06]"
      >
        <span
          className="absolute w-1.5 h-1.5 rounded-full bg-white/25 -translate-x-1/2 -translate-y-1/2"
          style={{ left: '6.7%', top: '25%' }}
        />
      </div>

      {/* Minimal Centered Content */}
      <div className="relative z-10 flex flex-col items-center">
        <h1 className="text-7xl sm:text-8xl md:text-9xl font-bold tracking-tight text-white leading-none select-none">
          404
        </h1>
        <p className="text-slate-400 text-lg sm:text-xl mt-3">
          We can&apos;t find that page
        </p>
        <Link
          href="/"
          className="mt-8 inline-flex items-center justify-center rounded-full bg-[#007ea7] hover:bg-[#006b8f] px-7 py-3 text-sm sm:text-base font-medium text-white transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-[#007ea7]/60 focus:ring-offset-2 focus:ring-offset-[#050a14]"
        >
          Back to Homepage
        </Link>
      </div>
    </section>
  );
}
