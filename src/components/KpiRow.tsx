import {
  ArrowDownToLine,
  Layers,
  Package,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import type { DeltaSummary, StatsData } from '../types/stats';
import {
  formatBytes,
  formatNumber,
  getPlatformStyle,
} from '../lib/format';

interface KpiRowProps {
  stats: StatsData;
  deltas: DeltaSummary;
  todayDelta?: number;
}

function DeltaPill({ label, value }: { label: string; value: number }) {
  const isPositive = value > 0;
  const isZero = value === 0;
  const sign = value > 0 ? '+' : '';
  const colorClass = isPositive
    ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
    : isZero
      ? 'border-[var(--border-subtle)] bg-[var(--surface-muted)] text-[var(--text-muted)]'
      : 'border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-400';

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono text-[11px] font-medium tabular-nums ${colorClass}`}
    >
      <TrendingUp className="h-3 w-3" />
      {sign}
      {formatNumber(value)} {label}
    </span>
  );
}

export function KpiRow({ stats, deltas, todayDelta = 0 }: KpiRowProps) {
  const { totals, apps } = stats;
  const topApp = apps[0] ?? null;
  const topAppShare =
    topApp && totals.totalDownloads > 0
      ? Math.round((topApp.totalDownloads / totals.totalDownloads) * 1000) / 10
      : 0;

  const platformEntries = Object.entries(totals.platformBreakdown).sort(
    (a, b) => b[1] - a[1]
  );
  const topPlatform = platformEntries[0] ?? null;
  const topPlatformShare =
    topPlatform && totals.totalDownloads > 0
      ? Math.round((topPlatform[1] / totals.totalDownloads) * 1000) / 10
      : 0;

  const topPlatformStyle = topPlatform
    ? getPlatformStyle(topPlatform[0])
    : getPlatformStyle('Other');

  const topExtensions = Object.entries(totals.extensionBreakdown)
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3);

  return (
    <section
      aria-label="Key Performance Indicators"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
    >
      {/* 1. Total Downloads */}
      <article className="group rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 transition-colors hover:border-[var(--border-strong)]">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
            Total Downloads
          </span>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-500/20 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
            <ArrowDownToLine className="h-4 w-4" />
          </div>
        </div>

        <div className="mt-3 font-mono text-3xl font-semibold tracking-tight tabular-nums text-[var(--text-primary)]">
          {formatNumber(totals.totalDownloads)}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {todayDelta > 0 ? <DeltaPill label="today" value={todayDelta} /> : null}
          {deltas.hasHistory && deltas.delta24h !== null ? (
            <>
              <DeltaPill label="24h" value={deltas.delta24h} />
              {deltas.delta7d !== null ? (
                <DeltaPill label="7d" value={deltas.delta7d} />
              ) : null}
            </>
          ) : todayDelta === 0 ? (
            <span className="inline-flex items-center rounded-md border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-muted)]">
              Day 1 baseline · tracking daily deltas
            </span>
          ) : null}
        </div>
      </article>

      {/* 2. Top Performing App */}
      <article className="group rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 transition-colors hover:border-[var(--border-strong)]">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
            Top Performing App
          </span>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-amber-500/20 bg-amber-500/10 text-amber-600 dark:text-amber-400">
            <Trophy className="h-4 w-4" />
          </div>
        </div>

        {topApp ? (
          <>
            <div className="mt-3 flex items-baseline justify-between gap-2">
              <div className="truncate text-xl font-semibold tracking-tight text-[var(--text-primary)]">
                {topApp.displayName}
              </div>
              <span className="shrink-0 rounded-md border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[var(--text-secondary)]">
                {topApp.latestVersion}
              </span>
            </div>

            <div className="mt-2.5 flex items-center justify-between text-xs">
              <span className="font-mono font-medium tabular-nums text-[var(--text-secondary)]">
                {formatNumber(topApp.totalDownloads)} downloads
              </span>
              <span className="font-mono tabular-nums text-[var(--text-muted)]">
                {topAppShare}% share
              </span>
            </div>

            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-muted)]">
              <div
                className="h-full rounded-full bg-amber-500 transition-all duration-500"
                style={{ width: `${Math.min(topAppShare, 100)}%` }}
              />
            </div>
          </>
        ) : (
          <div className="mt-3 text-sm text-[var(--text-muted)]">No releases tracked yet</div>
        )}
      </article>

      {/* 3. Active Apps & Releases */}
      <article className="group rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 transition-colors hover:border-[var(--border-strong)]">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
            Apps &amp; Releases
          </span>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-indigo-500/20 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
            <Package className="h-4 w-4" />
          </div>
        </div>

        <div className="mt-3 flex items-baseline gap-2.5">
          <span className="font-mono text-3xl font-semibold tracking-tight tabular-nums text-[var(--text-primary)]">
            {formatNumber(totals.totalApps)}
          </span>
          <span className="text-sm font-medium text-[var(--text-muted)]">apps</span>
          <span className="text-[var(--border-strong)]">/</span>
          <span className="font-mono text-xl font-semibold tabular-nums text-[var(--text-secondary)]">
            {formatNumber(totals.totalReleases)}
          </span>
          <span className="text-xs text-[var(--text-muted)]">releases</span>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-muted)]">
          <span>
            <span className="font-mono font-medium tabular-nums text-[var(--text-secondary)]">
              {formatNumber(totals.totalAssets)}
            </span>{' '}
            assets
          </span>
          <span>·</span>
          <span className="font-mono tabular-nums text-[var(--text-secondary)]">
            {formatBytes(totals.totalSizeBytes)}
          </span>
          <span>total</span>
        </div>
      </article>

      {/* 4. Top Platform */}
      <article className="group rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 transition-colors hover:border-[var(--border-strong)]">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
            Top Platform
          </span>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-sky-500/20 bg-sky-500/10 text-sky-600 dark:text-sky-400">
            <Layers className="h-4 w-4" />
          </div>
        </div>

        {topPlatform ? (
          <>
            <div className="mt-3 flex items-baseline justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className={`h-2.5 w-2.5 rounded-full ${topPlatformStyle.dot}`} />
                <span className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
                  {topPlatform[0]}
                </span>
              </div>
              <span className="font-mono text-sm font-semibold tabular-nums text-[var(--text-secondary)]">
                {topPlatformShare}%
              </span>
            </div>

            <div className="mt-2.5 flex items-center justify-between text-xs text-[var(--text-muted)]">
              <span className="font-mono font-medium tabular-nums text-[var(--text-secondary)]">
                {formatNumber(topPlatform[1])} downloads
              </span>
              <span>{platformEntries.length} platforms</span>
            </div>

            <div className="mt-2 flex flex-wrap gap-1.5">
              {topExtensions.map(([ext, count]) => (
                <span
                  key={ext}
                  className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-[var(--text-secondary)]"
                >
                  {ext} · {formatNumber(count)}
                </span>
              ))}
            </div>
          </>
        ) : (
          <div className="mt-3 text-sm text-[var(--text-muted)]">No asset downloads yet</div>
        )}
      </article>
    </section>
  );
}
