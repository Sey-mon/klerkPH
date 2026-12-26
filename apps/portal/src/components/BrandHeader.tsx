import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';
import { ThemeToggle } from './ThemeToggle';

export function BrandHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-elevated/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5 focus-visible:rounded-md">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 p-1 text-white dark:bg-white dark:text-slate-950">
            <svg viewBox="0 0 64 64" fill="none" className="h-6 w-6" aria-hidden="true">
              <polygon points="24,10 17,17 24,24 12,36 26,50 36,50 22,36 34,24 20,10" fill="currentColor" />
              <polygon points="28,10 38,10 49,21 37,33 32,28 39,21 28,10" fill="currentColor" />
              <polygon points="54,18 54,30 37,47 25,35 32,28 37,33 54,16" fill="#2563EB" />
            </svg>
          </span>
          <span className="flex items-center gap-1.5 text-lg font-bold tracking-tight text-ink">
            <span>Klerk</span>
            <span className="rounded bg-brand px-1.5 py-0.5 font-mono text-[11px] font-semibold tracking-wider text-white">
              PH
            </span>
          </span>
        </Link>

        <nav aria-label="Primary" className="flex items-center gap-1 sm:gap-2">
          <Link
            href="/portal/klerkph_demo_maharlika_2026"
            className="rounded-lg px-3 py-1.5 text-sm font-medium text-subtle transition-colors hover:bg-muted hover:text-ink"
          >
            Client Portal
          </Link>
          <Link
            href="/ops"
            className="rounded-lg px-3 py-1.5 text-sm font-medium text-subtle transition-colors hover:bg-muted hover:text-ink"
          >
            Ops Console
          </Link>
          <Link
            href="/ops/dlq"
            className="rounded-lg px-3 py-1.5 text-sm font-medium text-subtle transition-colors hover:bg-muted hover:text-ink"
          >
            DLQ Replay
          </Link>
          <span className="hidden items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300 md:inline-flex">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            RA 10173 · EOPT
          </span>
          <ThemeToggle />
        </nav>
      </div>
    </header>
  );
}
