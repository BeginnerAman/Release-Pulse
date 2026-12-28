import { AlertCircle, RefreshCw } from 'lucide-react';

export function LoadingSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="h-36 animate-pulse rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5"
          >
            <div className="flex items-center justify-between">
              <div className="h-3 w-24 rounded bg-[var(--surface-muted)]" />
              <div className="h-8 w-8 rounded-lg bg-[var(--surface-muted)]" />
            </div>
            <div className="mt-5 h-8 w-32 rounded bg-[var(--surface-muted)]" />
            <div className="mt-4 h-3 w-40 rounded bg-[var(--surface-muted)]" />
          </div>
        ))}
      </div>
      <div className="h-64 animate-pulse rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)]" />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="h-80 animate-pulse rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] lg:col-span-7" />
        <div className="h-80 animate-pulse rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] lg:col-span-5" />
      </div>
    </div>
  );
}

interface ErrorBannerProps {
  message: string;
  onRetry: () => void;
}

export function ErrorBanner({ message, onRetry }: ErrorBannerProps) {
  return (
    <div
      role="alert"
      className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-rose-500/30 bg-rose-500/5 p-5 sm:flex-row sm:items-center"
    >
      <div className="flex items-start gap-3">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-500" />
        <div>
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            Unable to load analytics data
          </h2>
          <p className="mt-1 font-mono text-xs text-[var(--text-secondary)]">
            {message}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={onRetry}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-rose-500/30 bg-[var(--surface-card)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-muted)]"
      >
        <RefreshCw className="h-3.5 w-3.5" />
        Retry
      </button>
    </div>
  );
}
