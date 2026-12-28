import { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CalendarDays, Info, TrendingUp } from 'lucide-react';
import type { AppStats, HistoryData } from '../types/stats';
import type { Theme } from '../hooks/useTheme';
import { formatCompactNumber, formatNumber } from '../lib/format';

type ChartMode = 'timeline' | 'daily';
type DailyTimeframe = '7D' | '30D' | 'ALL';

interface GrowthTrendChartProps {
  history: HistoryData | null;
  apps: AppStats[];
  theme: Theme;
}

interface DailyPoint {
  date: string;
  label: string;
  downloads: number;
  dailyDelta: number | null;
}

interface TimelinePoint {
  month: string;
  label: string;
  monthDownloads: number;
  cumulativeDownloads: number;
  releasesCount: number;
}

function formatShortDate(dateStr: string): string {
  const parsed = new Date(`${dateStr}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(parsed);
}

function formatMonthLabel(monthKey: string): string {
  const parsed = new Date(`${monthKey}-01T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return monthKey;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    year: '2-digit',
    timeZone: 'UTC',
  }).format(parsed);
}

function getNextMilestone(value: number): number {
  if (value < 100) return 100;
  if (value < 500) return 500;
  if (value < 1000) return 1000;
  if (value < 2500) return 2500;
  if (value < 5000) return 5000;
  if (value < 10000) return 10000;
  return Math.ceil((value + 1) / 5000) * 5000;
}

export function GrowthTrendChart({ history, apps, theme }: GrowthTrendChartProps) {
  const hasMultiDayHistory = (history?.snapshots?.length ?? 0) >= 2;

  const [mode, setMode] = useState<ChartMode>(() =>
    hasMultiDayHistory ? 'daily' : 'timeline'
  );
  const [userSwitchedMode, setUserSwitchedMode] = useState(false);
  const [timeframe, setTimeframe] = useState<DailyTimeframe>('30D');
  const [selectedApp, setSelectedApp] = useState<string>('__ALL__');

  // Auto-switch default tab to Daily Trend once Day 2+ history arrives (unless user manually toggled).
  useEffect(() => {
    if (!userSwitchedMode) {
      setMode(hasMultiDayHistory ? 'daily' : 'timeline');
    }
  }, [hasMultiDayHistory, userSwitchedMode]);

  const isDark = theme === 'dark';
  const gridColor = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.08)';
  const tickColor = isDark ? '#71717a' : '#64748b';
  const accentColor = '#10b981';
  const barColor = isDark ? 'rgba(14,165,233,0.45)' : 'rgba(14,165,233,0.55)';
  const barStroke = '#0ea5e9';

  const dailyData = useMemo<DailyPoint[]>(() => {
    const rawSnapshots = history?.snapshots ?? [];
    if (rawSnapshots.length === 0) return [];

    const sorted = [...rawSnapshots].sort((a, b) => a.date.localeCompare(b.date));
    let filtered = sorted;

    if (timeframe !== 'ALL' && sorted.length > 1) {
      const days = timeframe === '7D' ? 7 : 30;
      const latestTime = new Date(`${sorted[sorted.length - 1].date}T00:00:00Z`).getTime();
      const cutoff = latestTime - (days - 1) * 86400 * 1000;
      const within = sorted.filter(
        (snap) => new Date(`${snap.date}T00:00:00Z`).getTime() >= cutoff
      );
      if (within.length > 0) filtered = within;
    }

    return filtered.map((snap, index) => {
      const value =
        selectedApp === '__ALL__'
          ? snap.totalDownloads
          : snap.apps?.[selectedApp] ?? 0;
      const prevValue =
        index > 0
          ? selectedApp === '__ALL__'
            ? filtered[index - 1].totalDownloads
            : filtered[index - 1].apps?.[selectedApp] ?? 0
          : null;

      return {
        date: snap.date,
        label: formatShortDate(snap.date),
        downloads: value,
        dailyDelta: prevValue === null ? null : value - prevValue,
      };
    });
  }, [history, timeframe, selectedApp]);

  const timelineData = useMemo<TimelinePoint[]>(() => {
    const sourceApps =
      selectedApp === '__ALL__'
        ? apps
        : apps.filter((app) => app.name === selectedApp);

    const monthMap = new Map<string, { downloads: number; releases: number }>();

    for (const app of sourceApps) {
      for (const rel of app.releases) {
        if (!rel.publishedAt || rel.publishedAt.length < 7) continue;
        const key = rel.publishedAt.slice(0, 7);
        const existing = monthMap.get(key) || { downloads: 0, releases: 0 };
        existing.downloads += rel.totalDownloads;
        existing.releases += 1;
        monthMap.set(key, existing);
      }
    }

    const sortedKeys = Array.from(monthMap.keys()).sort((a, b) => a.localeCompare(b));
    let runningTotal = 0;

    return sortedKeys.map((key) => {
      const entry = monthMap.get(key)!;
      runningTotal += entry.downloads;
      return {
        month: key,
        label: formatMonthLabel(key),
        monthDownloads: entry.downloads,
        cumulativeDownloads: runningTotal,
        releasesCount: entry.releases,
      };
    });
  }, [apps, selectedApp]);

  const latestDaily = dailyData[dailyData.length - 1] ?? null;
  const firstDaily = dailyData[0] ?? null;
  const netDailyChange =
    latestDaily && firstDaily && dailyData.length > 1
      ? latestDaily.downloads - firstDaily.downloads
      : null;

  const timelineTotal =
    timelineData.length > 0
      ? timelineData[timelineData.length - 1].cumulativeDownloads
      : 0;
  const timelineReleases = timelineData.reduce((sum, p) => sum + p.releasesCount, 0);

  const selectedLabel =
    selectedApp === '__ALL__'
      ? 'All Apps'
      : apps.find((a) => a.name === selectedApp)?.displayName || selectedApp;

  const milestoneTarget = getNextMilestone(latestDaily?.downloads ?? timelineTotal);
  const milestoneCurrent = latestDaily?.downloads ?? timelineTotal;
  const milestonePercent =
    milestoneTarget > 0 ? Math.min(Math.round((milestoneCurrent / milestoneTarget) * 1000) / 10, 100) : 0;
  const milestoneRemaining = Math.max(milestoneTarget - milestoneCurrent, 0);

  function handleModeChange(next: ChartMode) {
    setUserSwitchedMode(true);
    setMode(next);
  }

  return (
    <section
      aria-label="Download Growth and Release Timeline"
      className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5"
    >
      {/* Header */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <TrendingUp className="h-4 w-4 text-emerald-500" />
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              {mode === 'timeline' ? 'Release Timeline & Growth' : 'Download Growth Trend'}
            </h2>
            {mode === 'daily' && netDailyChange !== null ? (
              <span
                className={`rounded-md border px-1.5 py-0.5 font-mono text-[11px] font-medium tabular-nums ${
                  netDailyChange >= 0
                    ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                    : 'border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-400'
                }`}
              >
                {netDailyChange >= 0 ? '+' : ''}
                {formatNumber(netDailyChange)}
              </span>
            ) : null}
            {mode === 'timeline' && timelineData.length > 0 ? (
              <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-1.5 py-0.5 font-mono text-[10px] font-medium tabular-nums text-[var(--text-secondary)]">
                {timelineReleases} release{timelineReleases === 1 ? '' : 's'} ·{' '}
                {timelineData.length} mo
              </span>
            ) : null}
          </div>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            {mode === 'timeline'
              ? 'Downloads grouped by release publish month (bars) with cumulative total (line)'
              : 'Daily cumulative UTC snapshots collected by GitHub Actions'}
          </p>
        </div>

        {/* Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* App Selector */}
          <select
            aria-label="Filter trend chart by app"
            value={selectedApp}
            onChange={(e) => setSelectedApp(e.target.value)}
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] outline-none transition-colors hover:border-[var(--border-strong)] focus:border-emerald-500"
          >
            <option value="__ALL__">All Apps</option>
            {apps.map((app) => (
              <option key={app.name} value={app.name}>
                {app.displayName} ({formatNumber(app.totalDownloads)})
              </option>
            ))}
          </select>

          {/* Chart Mode Tabs */}
          <div
            role="group"
            aria-label="Chart view mode"
            className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-muted)] p-0.5"
          >
            <button
              type="button"
              onClick={() => handleModeChange('timeline')}
              aria-pressed={mode === 'timeline'}
              className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                mode === 'timeline'
                  ? 'bg-[var(--surface-card)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              Release Timeline
            </button>
            <button
              type="button"
              onClick={() => handleModeChange('daily')}
              aria-pressed={mode === 'daily'}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                mode === 'daily'
                  ? 'bg-[var(--surface-card)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              Daily Trend
              {!hasMultiDayHistory ? (
                <span className="rounded bg-sky-500/15 px-1 py-0.2 font-mono text-[9px] text-sky-600 dark:text-sky-400">
                  D1
                </span>
              ) : null}
            </button>
          </div>

          {/* Timeframe Pills (Daily Trend mode) */}
          {mode === 'daily' && hasMultiDayHistory ? (
            <div
              role="group"
              aria-label="Trend chart timeframe"
              className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-muted)] p-0.5"
            >
              {(['7D', '30D', 'ALL'] as DailyTimeframe[]).map((tf) => {
                const active = timeframe === tf;
                return (
                  <button
                    key={tf}
                    type="button"
                    onClick={() => setTimeframe(tf)}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      active
                        ? 'bg-[var(--surface-card)] text-[var(--text-primary)] shadow-xs'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {tf === 'ALL' ? 'All' : tf}
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>
      </div>

      {/* RELEASE TIMELINE VIEW */}
      {mode === 'timeline' ? (
        timelineData.length === 0 ? (
          <div className="mt-5 flex h-56 flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--surface-muted)]/40 px-4 text-center">
            <CalendarDays className="h-8 w-8 text-[var(--text-muted)]" />
            <p className="mt-2 text-sm font-medium text-[var(--text-primary)]">
              No release history available
            </p>
            <p className="mt-1 max-w-md text-xs text-[var(--text-muted)]">
              Publish a release on GitHub to populate the timeline chart.
            </p>
          </div>
        ) : (
          <div className="mt-5 space-y-3">
            <div className="h-64 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <ComposedChart
                  data={timelineData}
                  margin={{ top: 14, right: 18, left: 4, bottom: 4 }}
                >
                  <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: tickColor, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: tickColor, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={46}
                    tickFormatter={(v) => formatCompactNumber(Number(v))}
                  />
                  <Tooltip
                    cursor={{
                      fill: isDark ? 'rgba(255,255,255,0.035)' : 'rgba(15,23,42,0.035)',
                    }}
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const item = payload[0].payload as TimelinePoint;
                      return (
                        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2.5 text-xs shadow-lg">
                          <div className="font-mono text-[11px] font-medium text-[var(--text-muted)]">
                            {item.label} ({item.releasesCount} release
                            {item.releasesCount === 1 ? '' : 's'})
                          </div>
                          <div className="mt-1.5 flex items-center justify-between gap-4">
                            <span className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                              <span className="h-2 w-2 rounded-sm bg-sky-500" />
                              Month releases
                            </span>
                            <span className="font-mono font-semibold tabular-nums text-[var(--text-primary)]">
                              {formatNumber(item.monthDownloads)}
                            </span>
                          </div>
                          <div className="mt-1 flex items-center justify-between gap-4">
                            <span className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                              <span className="h-2 w-2 rounded-full bg-emerald-500" />
                              Cumulative
                            </span>
                            <span className="font-mono font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                              {formatNumber(item.cumulativeDownloads)}
                            </span>
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Bar
                    dataKey="monthDownloads"
                    fill={barColor}
                    stroke={barStroke}
                    strokeWidth={1}
                    radius={[6, 6, 0, 0]}
                    maxBarSize={44}
                  />
                  <Line
                    type="monotone"
                    dataKey="cumulativeDownloads"
                    stroke={accentColor}
                    strokeWidth={2.5}
                    dot={{
                      r: 4,
                      fill: accentColor,
                      stroke: isDark ? '#111114' : '#ffffff',
                      strokeWidth: 2,
                    }}
                    activeDot={{
                      r: 6,
                      fill: accentColor,
                      stroke: isDark ? '#111114' : '#ffffff',
                      strokeWidth: 2,
                    }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>

            {/* Subtle legend & status bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3 text-[11px] text-[var(--text-muted)]">
              <div className="flex flex-wrap items-center gap-4">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm border border-sky-500 bg-sky-500/50" />
                  Downloads per release month
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                  Cumulative total ({selectedLabel}:{' '}
                  <span className="font-mono font-medium tabular-nums text-[var(--text-secondary)]">
                    {formatNumber(timelineTotal)}
                  </span>
                  )
                </span>
              </div>

              {!hasMultiDayHistory ? (
                <span className="inline-flex items-center gap-1 text-sky-600 dark:text-sky-400">
                  <Info className="h-3.5 w-3.5" />
                  Daily Trend auto-activates on Day 2 UTC
                </span>
              ) : null}
            </div>
          </div>
        )
      ) : dailyData.length === 0 ? (
        <div className="mt-5 flex h-56 flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--surface-muted)]/40 px-4 text-center">
          <CalendarDays className="h-8 w-8 text-[var(--text-muted)]" />
          <p className="mt-2 text-sm font-medium text-[var(--text-primary)]">
            No history snapshots yet
          </p>
          <p className="mt-1 max-w-md text-xs text-[var(--text-muted)]">
            Once the collector workflow runs, daily cumulative snapshots will be plotted here automatically.
          </p>
        </div>
      ) : !hasMultiDayHistory && latestDaily ? (
        /* Clean Day 1 Baseline + Next Milestone Card (no lonely floating dot!) */
        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)]/40 p-5">
            <div className="inline-flex items-center gap-1.5 rounded-md border border-sky-500/25 bg-sky-500/10 px-2 py-0.5 text-[11px] font-medium text-sky-700 dark:text-sky-400">
              <Info className="h-3.5 w-3.5" />
              Day 1 baseline locked
            </div>
            <div className="mt-3 font-mono text-4xl font-semibold tracking-tight tabular-nums text-[var(--text-primary)]">
              {formatNumber(latestDaily.downloads)}
            </div>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Baseline for{' '}
              <span className="font-medium text-[var(--text-secondary)]">
                {selectedLabel}
              </span>{' '}
              recorded on{' '}
              <span className="font-mono text-[var(--text-secondary)]">
                {latestDaily.date}
              </span>{' '}
              (UTC)
            </p>
            <p className="mt-3 text-xs leading-relaxed text-[var(--text-secondary)]">
              Daily growth curve unlocks automatically on day 2. Switch to{' '}
              <button
                type="button"
                onClick={() => handleModeChange('timeline')}
                className="font-semibold text-emerald-600 underline-offset-2 hover:underline dark:text-emerald-400"
              >
                Release Timeline
              </button>{' '}
              for the multi-month chart right now.
            </p>
          </div>

          <div className="flex flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)]/40 p-5">
            <div>
              <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                Next Milestone Progress
              </div>
              <div className="mt-3 flex items-baseline justify-between gap-2">
                <div className="font-mono text-2xl font-semibold tabular-nums text-[var(--text-primary)]">
                  {formatNumber(milestoneCurrent)}{' '}
                  <span className="text-sm font-normal text-[var(--text-muted)]">
                    / {formatNumber(milestoneTarget)}
                  </span>
                </div>
                <span className="font-mono text-sm font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                  {milestonePercent}%
                </span>
              </div>

              <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[var(--surface-card)]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-sky-500 to-emerald-500 transition-all duration-500"
                  style={{ width: `${milestonePercent}%` }}
                />
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between text-xs text-[var(--text-secondary)]">
              <span>
                <span className="font-mono font-semibold tabular-nums text-[var(--text-primary)]">
                  {formatNumber(milestoneRemaining)}
                </span>{' '}
                downloads to {formatCompactNumber(milestoneTarget)} milestone
              </span>
              <span className="font-mono text-[10px] text-[var(--text-muted)]">
                6h auto-sync
              </span>
            </div>
          </div>
        </div>
      ) : (
        <div className="mt-5 h-64 w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <AreaChart data={dailyData} margin={{ top: 12, right: 16, left: 4, bottom: 4 }}>
              <defs>
                <linearGradient id="rpGrowthGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={accentColor} stopOpacity={0.3} />
                  <stop offset="95%" stopColor={accentColor} stopOpacity={0.0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fill: tickColor, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                minTickGap={24}
              />
              <YAxis
                tick={{ fill: tickColor, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={48}
                tickFormatter={(v) => formatCompactNumber(Number(v))}
              />
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const item = payload[0].payload as DailyPoint;
                  return (
                    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs shadow-lg">
                      <div className="font-mono text-[11px] text-[var(--text-muted)]">
                        {item.date} (UTC)
                      </div>
                      <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-[var(--text-primary)]">
                        {formatNumber(item.downloads)} downloads
                      </div>
                      {item.dailyDelta !== null ? (
                        <div
                          className={`mt-0.5 font-mono text-[11px] tabular-nums ${
                            item.dailyDelta >= 0 ? 'text-emerald-500' : 'text-rose-500'
                          }`}
                        >
                          {item.dailyDelta >= 0 ? '+' : ''}
                          {formatNumber(item.dailyDelta)} vs previous snapshot
                        </div>
                      ) : null}
                    </div>
                  );
                }}
              />
              <Area
                type="monotone"
                dataKey="downloads"
                stroke={accentColor}
                strokeWidth={2.5}
                fill="url(#rpGrowthGrad)"
                dot={dailyData.length <= 14 ? { r: 3, fill: accentColor } : false}
                activeDot={{
                  r: 5,
                  fill: accentColor,
                  stroke: isDark ? '#111114' : '#ffffff',
                  strokeWidth: 2,
                }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
