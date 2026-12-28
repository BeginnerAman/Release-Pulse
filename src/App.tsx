import { useMemo, useState } from 'react';
import { AppDetailDrawer } from './components/AppDetailDrawer';
import { AppsExplorer } from './components/AppsExplorer';
import { BreakdownCharts } from './components/BreakdownCharts';
import { GrowthTrendChart } from './components/GrowthTrendChart';
import { HeaderBar } from './components/HeaderBar';
import { KpiRow } from './components/KpiRow';
import { ErrorBanner, LoadingSkeleton } from './components/StatusViews';
import { TodaysActivityCard } from './components/TodaysActivityCard';
import { useStatsData } from './hooks/useStatsData';
import { useTheme } from './hooks/useTheme';
import { computeDeltas, formatExactTimestamp } from './lib/format';
import type { AppStats } from './types/stats';

export default function App() {
  const { theme, toggleTheme } = useTheme();
  const { stats, history, activity, loading, error, reload } = useStatsData();
  const [selectedApp, setSelectedApp] = useState<AppStats | null>(null);

  const deltas = useMemo(() => computeDeltas(history), [history]);

  const todayByApp = useMemo(() => {
    const map: Record<string, number> = {};
    for (const ev of activity?.today?.events ?? []) {
      map[ev.app] = (map[ev.app] || 0) + ev.delta;
    }
    return map;
  }, [activity]);

  const todayDelta = activity?.today?.totalDelta ?? 0;

  return (
    <div className="bg-analytics-grid flex min-h-screen flex-col">
      <HeaderBar stats={stats} theme={theme} onToggleTheme={toggleTheme} />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        {loading && !stats ? <LoadingSkeleton /> : null}

        {error && !stats ? <ErrorBanner message={error} onRetry={reload} /> : null}

        {stats ? (
          <>
            <KpiRow stats={stats} deltas={deltas} todayDelta={todayDelta} />
            <TodaysActivityCard
              activity={activity}
              apps={stats.apps}
              onSelectApp={setSelectedApp}
            />
            <GrowthTrendChart history={history} apps={stats.apps} theme={theme} />
            <BreakdownCharts
              stats={stats}
              theme={theme}
              onSelectApp={setSelectedApp}
            />
            <AppsExplorer
              stats={stats}
              todayByApp={todayByApp}
              onSelectApp={setSelectedApp}
            />
          </>
        ) : null}
      </main>

      <footer className="border-t border-[var(--border-subtle)] bg-[var(--surface-canvas)]/60">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-2 px-4 py-4 text-xs text-[var(--text-muted)] sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <span>
            <strong className="font-medium text-[var(--text-secondary)]">Release Pulse</strong> ·
            Automated via GitHub Actions · Hosted on GitHub Pages
          </span>
          {stats ? (
            <span className="font-mono tabular-nums">
              Snapshot: {formatExactTimestamp(stats.generatedAt)}
            </span>
          ) : null}
        </div>
      </footer>

      <AppDetailDrawer app={selectedApp} onClose={() => setSelectedApp(null)} />
    </div>
  );
}
