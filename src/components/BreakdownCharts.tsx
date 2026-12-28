import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, PieChart as PieChartIcon } from 'lucide-react';
import type { AppStats, StatsData } from '../types/stats';
import type { Theme } from '../hooks/useTheme';
import {
  formatCompactNumber,
  formatNumber,
  getPlatformStyle,
} from '../lib/format';

interface BreakdownChartsProps {
  stats: StatsData;
  theme: Theme;
  onSelectApp: (app: AppStats) => void;
}

const APP_BAR_COLORS = [
  '#10b981',
  '#0ea5e9',
  '#f59e0b',
  '#8b5cf6',
  '#14b8a6',
  '#6366f1',
  '#f97316',
  '#ec4899',
];

export function BreakdownCharts({ stats, theme, onSelectApp }: BreakdownChartsProps) {
  const isDark = theme === 'dark';
  const gridColor = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.08)';
  const tickColor = isDark ? '#a1a1aa' : '#475569';
  const totalDownloads = stats.totals.totalDownloads;

  const topAppsData = useMemo(() => {
    return [...stats.apps]
      .sort((a, b) => b.totalDownloads - a.totalDownloads)
      .filter((a) => a.totalDownloads > 0)
      .slice(0, 8)
      .map((app) => ({
        name:
          app.displayName.length > 16
            ? `${app.displayName.slice(0, 15)}…`
            : app.displayName,
        fullName: app.displayName,
        downloads: app.totalDownloads,
        share:
          totalDownloads > 0
            ? Math.round((app.totalDownloads / totalDownloads) * 1000) / 10
            : 0,
        version: app.latestVersion,
        app,
      }));
  }, [stats.apps, totalDownloads]);

  const platformData = useMemo(() => {
    return Object.entries(stats.totals.platformBreakdown)
      .filter(([, count]) => count > 0)
      .sort((a, b) => b[1] - a[1])
      .map(([platform, count]) => ({
        name: platform,
        value: count,
        share:
          totalDownloads > 0
            ? Math.round((count / totalDownloads) * 1000) / 10
            : 0,
        color: getPlatformStyle(platform).hex,
      }));
  }, [stats.totals.platformBreakdown, totalDownloads]);

  const extensionsList = useMemo(() => {
    return Object.entries(stats.totals.extensionBreakdown)
      .filter(([, count]) => count > 0)
      .sort((a, b) => b[1] - a[1]);
  }, [stats.totals.extensionBreakdown]);

  return (
    <section
      aria-label="App and Platform Breakdown"
      className="grid grid-cols-1 gap-4 lg:grid-cols-12"
    >
      {/* Top Apps Bar Chart */}
      <article className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 lg:col-span-7">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-sky-500" />
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Top Apps by Downloads
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              Click any bar to inspect releases and asset breakdown
            </p>
          </div>
          <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-2 py-0.5 font-mono text-[10px] font-medium text-[var(--text-muted)]">
            Top {topAppsData.length}
          </span>
        </div>

        <div className="mt-4 h-72 w-full min-w-0">
          {topAppsData.length === 0 ? (
            <div className="flex h-full items-center justify-center text-xs text-[var(--text-muted)]">
              No downloads recorded yet
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart
                data={topAppsData}
                layout="vertical"
                margin={{ top: 4, right: 20, left: 6, bottom: 4 }}
              >
                <CartesianGrid stroke={gridColor} strokeDasharray="3 3" horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fill: tickColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => formatCompactNumber(Number(v))}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={120}
                  tick={{ fill: tickColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.04)' }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const item = payload[0].payload as (typeof topAppsData)[number];
                    return (
                      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs shadow-lg">
                        <div className="font-semibold text-[var(--text-primary)]">
                          {item.fullName}
                        </div>
                        <div className="mt-1 font-mono tabular-nums text-[var(--text-secondary)]">
                          {formatNumber(item.downloads)} downloads ({item.share}%)
                        </div>
                        <div className="mt-0.5 font-mono text-[10px] text-[var(--text-muted)]">
                          Latest: {item.version} · Click to open
                        </div>
                      </div>
                    );
                  }}
                />
                <Bar
                  dataKey="downloads"
                  radius={[0, 6, 6, 0]}
                  maxBarSize={26}
                  className="cursor-pointer"
                  onClick={(barData) => {
                    const payload = (barData as unknown as { payload?: (typeof topAppsData)[number] })
                      ?.payload;
                    if (payload?.app) onSelectApp(payload.app);
                  }}
                >
                  {topAppsData.map((entry, idx) => (
                    <Cell
                      key={entry.fullName}
                      fill={APP_BAR_COLORS[idx % APP_BAR_COLORS.length]}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </article>

      {/* Platform Breakdown Donut Chart */}
      <article className="flex flex-col rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 lg:col-span-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <PieChartIcon className="h-4 w-4 text-amber-500" />
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Platform &amp; File Type Mix
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              Distribution of downloads across release formats
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-1 flex-col items-center justify-between gap-4">
          <div className="relative h-52 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <PieChart>
                <Pie
                  data={platformData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={58}
                  outerRadius={86}
                  paddingAngle={2.5}
                  strokeWidth={0}
                >
                  {platformData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const item = payload[0].payload as (typeof platformData)[number];
                    return (
                      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs shadow-lg">
                        <div className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: item.color }}
                          />
                          {item.name}
                        </div>
                        <div className="mt-1 font-mono tabular-nums text-[var(--text-secondary)]">
                          {formatNumber(item.value)} downloads ({item.share}%)
                        </div>
                      </div>
                    );
                  }}
                />
              </PieChart>
            </ResponsiveContainer>

            {/* Center readout */}
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-mono text-2xl font-semibold tabular-nums text-[var(--text-primary)]">
                {formatCompactNumber(totalDownloads)}
              </span>
              <span className="text-[10px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                Downloads
              </span>
            </div>
          </div>

          {/* Platform Legend */}
          <div className="w-full space-y-2">
            {platformData.map((entry) => (
              <div
                key={entry.name}
                className="flex items-center justify-between text-xs"
              >
                <div className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: entry.color }}
                  />
                  <span className="font-medium text-[var(--text-primary)]">
                    {entry.name}
                  </span>
                </div>
                <div className="flex items-center gap-3 font-mono tabular-nums">
                  <span className="text-[var(--text-secondary)]">
                    {formatNumber(entry.value)}
                  </span>
                  <span className="w-11 text-right text-[var(--text-muted)]">
                    {entry.share}%
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* File extension pills */}
          {extensionsList.length > 0 ? (
            <div className="flex w-full flex-wrap gap-1.5 border-t border-[var(--border-subtle)] pt-3">
              {extensionsList.map(([ext, count]) => (
                <span
                  key={ext}
                  className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-2 py-0.5 font-mono text-[10px] tabular-nums text-[var(--text-secondary)]"
                >
                  {ext} <span className="text-[var(--text-muted)]">·</span>{' '}
                  {formatNumber(count)}
                </span>
              ))}
            </div>
          ) : null}
        </div>
      </article>
    </section>
  );
}
