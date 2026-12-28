import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CalendarDays, Info, TrendingUp } from 'lucide-react';
import type { AppStats, HistoryData } from '../types/stats';
import type { Theme } from '../hooks/useTheme';
import { formatCompactNumber, formatNumber } from '../lib/format';

type Timeframe = '7D' | '30D' | 'ALL';

interface GrowthTrendChartProps {
  history: HistoryData | null;
  apps: AppStats[];
  theme: Theme;
}

interface ChartPoint {
  date: string;
  label: string;
  downloads: number;
  dailyDelta: number | null;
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

export function GrowthTrendChart({ history, apps, theme }: GrowthTrendChartProps) {
  const [timeframe, setTimeframe] = useState<Timeframe>('30D');
  const [selectedApp, setSelectedApp] = useState<string>('__ALL__');

  const isDark = theme === 'dark';
  const gridColor = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.08)';
  const tickColor = isDark ? '#71717a' : '#64748b';
  const accentColor = '#10b981';

  const seriesData = useMemo<ChartPoint[]>(() => {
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

  const isSingleSnapshot = seriesData.length <= 1;
  const latestPoint = seriesData[seriesData.length - 1] ?? null;
  const firstPoint = seriesData[0] ?? null;
  const netChange =
    latestPoint && firstPoint && seriesData.length > 1
      ? latestPoint.downloads - firstPoint.downloads
      : null;

  return (
    <section
      aria-label="Download Growth Trend"
      className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-emerald-500" />
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Download Growth Trend
            </h2>
            {netChange !== null ? (
              <span
                className={`rounded-md border px-1.5 py-0.5 font-mono text-[11px] font-medium tabular-nums ${
                  netChange >= 0
                    ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                    : 'border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-400'
                }`}
              >
                {netChange >= 0 ? '+' : ''}
                {formatNumber(netChange)}
              </span>
            ) : null}
          </div>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            Daily cumulative UTC snapshots collected by GitHub Actions
          </p>
        </div>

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

          {/* Timeframe Pills */}
          <div
            role="group"
            aria-label="Trend chart timeframe"
            className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-muted)] p-0.5"
          >
            {(['7D', '30D', 'ALL'] as Timeframe[]).map((tf) => {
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
        </div>
      </div>

      {/* Single-day graceful baseline state */}
      {seriesData.length === 0 ? (
        <div className="mt-5 flex h-56 flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--surface-muted)]/40 px-4 text-center">
          <CalendarDays className="h-8 w-8 text-[var(--text-muted)]" />
          <p className="mt-2 text-sm font-medium text-[var(--text-primary)]">
            No history snapshots yet
          </p>
          <p className="mt-1 max-w-md text-xs text-[var(--text-muted)]">
            Once the collector workflow runs, daily cumulative snapshots will be plotted here automatically.
          </p>
        </div>
      ) : isSingleSnapshot && latestPoint ? (
        <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="flex flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)]/45 p-5 lg:col-span-5">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-md border border-sky-500/25 bg-sky-500/10 px-2 py-0.5 text-[11px] font-medium text-sky-700 dark:text-sky-400">
                <Info className="h-3.5 w-3.5" />
                Day 1 baseline recorded
              </div>
              <div className="mt-4 font-mono text-4xl font-semibold tracking-tight tabular-nums text-[var(--text-primary)]">
                {formatNumber(latestPoint.downloads)}
              </div>
              <div className="mt-1 text-xs text-[var(--text-muted)]">
                Cumulative downloads for{' '}
                <span className="font-medium text-[var(--text-secondary)]">
                  {selectedApp === '__ALL__' ? 'All Apps' : selectedApp}
                </span>{' '}
                on <span className="font-mono text-[var(--text-secondary)]">{latestPoint.date}</span> (UTC)
              </div>
            </div>
            <p className="mt-4 text-xs leading-relaxed text-[var(--text-secondary)]">
              Time-series trend lines and <span className="font-mono">+24h / +7d</span> deltas will activate automatically once day 2+ UTC snapshots accumulate.
            </p>
          </div>

          <div className="h-52 w-full min-w-0 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)]/50 p-3 lg:col-span-7">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <AreaChart data={seriesData} margin={{ top: 18, right: 20, left: 4, bottom: 4 }}>
                <defs>
                  <linearGradient id="rpGrowthGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={accentColor} stopOpacity={0.28} />
                    <stop offset="95%" stopColor={accentColor} stopOpacity={0.02} />
                  </linearGradient>
                </defs>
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
                  width={44}
                  tickFormatter={(v) => formatCompactNumber(Number(v))}
                  domain={[0, Math.max(Math.ceil(latestPoint.downloads * 1.25), 10)]}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const item = payload[0].payload as ChartPoint;
                    return (
                      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs shadow-lg">
                        <div className="font-mono text-[11px] text-[var(--text-muted)]">
                          {item.date} (UTC)
                        </div>
                        <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-[var(--text-primary)]">
                          {formatNumber(item.downloads)} downloads
                        </div>
                        <div className="text-[10px] text-[var(--text-muted)]">
                          Baseline snapshot
                        </div>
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
                  dot={{ r: 5, fill: accentColor, stroke: isDark ? '#111114' : '#ffffff', strokeWidth: 2 }}
                  activeDot={{ r: 6, fill: accentColor }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      ) : (
        <div className="mt-5 h-64 w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <AreaChart data={seriesData} margin={{ top: 12, right: 16, left: 4, bottom: 4 }}>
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
                  const item = payload[0].payload as ChartPoint;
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
                dot={seriesData.length <= 14 ? { r: 3, fill: accentColor } : false}
                activeDot={{ r: 5, fill: accentColor, stroke: isDark ? '#111114' : '#ffffff', strokeWidth: 2 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
