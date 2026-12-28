import { useMemo, useState } from 'react';
import {
  Activity,
  CalendarClock,
  Download,
  Tag,
} from 'lucide-react';
import type {
  ActivityEvent,
  AppStats,
  DailyActivityData,
  DailyActivityDay,
} from '../types/stats';
import {
  formatExactTimestamp,
  formatNumber,
  getPlatformStyle,
} from '../lib/format';

type ActivityTab = 'today' | 'yesterday' | '7d';

interface TodaysActivityCardProps {
  activity: DailyActivityData | null;
  apps: AppStats[];
  onSelectApp: (app: AppStats) => void;
}

function aggregateDays(days: DailyActivityDay[]): {
  totalDelta: number;
  appsCount: number;
  assetsCount: number;
  events: ActivityEvent[];
} {
  const byAsset = new Map<number, ActivityEvent>();
  const appsSet = new Set<string>();
  let totalDelta = 0;

  for (const day of days) {
    for (const ev of day.events) {
      totalDelta += ev.delta;
      appsSet.add(ev.app);
      const existing = byAsset.get(ev.assetId);
      if (existing) {
        existing.delta += ev.delta;
        existing.currentCount = Math.max(existing.currentCount, ev.currentCount);
      } else {
        byAsset.set(ev.assetId, { ...ev });
      }
    }
  }

  const events = Array.from(byAsset.values()).sort(
    (a, b) =>
      b.delta - a.delta ||
      a.displayName.localeCompare(b.displayName) ||
      a.assetName.localeCompare(b.assetName)
  );

  return {
    totalDelta,
    appsCount: appsSet.size,
    assetsCount: events.length,
    events,
  };
}

export function TodaysActivityCard({
  activity,
  apps,
  onSelectApp,
}: TodaysActivityCardProps) {
  const [tab, setTab] = useState<ActivityTab>('today');

  const appLookup = useMemo(() => {
    const map = new Map<string, AppStats>();
    for (const app of apps) map.set(app.name, app);
    return map;
  }, [apps]);

  const activeView = useMemo(() => {
    if (!activity) return null;

    if (tab === 'today') {
      return {
        label: activity.today.date,
        totalDelta: activity.today.totalDelta,
        appsCount: activity.today.appsCount,
        assetsCount: activity.today.assetsCount,
        events: activity.today.events,
        emptyTitle: `No new downloads yet for ${activity.today.date} (${activity.timezone})`,
        emptySub:
          'Baseline is active. Any download detected on the next 6-hour sync (or manual run) will appear here with exact app, release, and file details.',
      };
    }

    if (tab === 'yesterday') {
      const prev = activity.recentDays[0] ?? null;
      if (!prev) {
        return {
          label: 'Previous day',
          totalDelta: 0,
          appsCount: 0,
          assetsCount: 0,
          events: [] as ActivityEvent[],
          emptyTitle: 'No previous day log yet',
          emptySub:
            'Once the first daily UTC rollover finishes, yesterday\'s full download breakdown will appear here automatically.',
        };
      }
      return {
        label: prev.date,
        totalDelta: prev.totalDelta,
        appsCount: prev.appsCount,
        assetsCount: prev.assetsCount,
        events: prev.events,
        emptyTitle: `No downloads recorded on ${prev.date} (${activity.timezone})`,
        emptySub: 'No release asset download counts increased during that day.',
      };
    }

    // Last 7 days (today + up to 6 most recent archived days)
    const windowDays = [activity.today, ...activity.recentDays.slice(0, 6)];
    const agg = aggregateDays(windowDays);
    return {
      label: `${windowDays.length} day${windowDays.length === 1 ? '' : 's'} tracked`,
      ...agg,
      emptyTitle: 'No download increases in the tracked 7-day window yet',
      emptySub:
        'As daily snapshots accumulate, the most downloaded files over the last 7 days will be summarized here.',
    };
  }, [activity, tab]);

  if (!activity || !activeView) return null;

  const hasPreviousDay = activity.recentDays.length > 0;
  const previousDay = activity.recentDays[0] ?? null;

  return (
    <section
      aria-label="Recent Download Activity"
      className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5"
    >
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-emerald-500" />
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Download Activity
            </h2>
          </div>

          <span
            className={`inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${
              activeView.totalDelta > 0
                ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                : 'border-[var(--border-subtle)] bg-[var(--surface-muted)] text-[var(--text-muted)]'
            }`}
          >
            +{formatNumber(activeView.totalDelta)}
          </span>

          <span
            title={`Baseline captured: ${formatExactTimestamp(activity.baselineCapturedAt)}`}
            className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)]"
          >
            <CalendarClock className="h-3 w-3" />
            {activeView.label} · {activity.timezone}
          </span>
        </div>

        {/* Tabs */}
        <div
          role="group"
          aria-label="Activity timeframe"
          className="inline-flex self-start rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-muted)] p-0.5 sm:self-auto"
        >
          {(
            [
              { key: 'today', label: 'Today' },
              { key: 'yesterday', label: 'Yesterday' },
              { key: '7d', label: '7 Days' },
            ] as { key: ActivityTab; label: string }[]
          ).map((item) => {
            const active = tab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key)}
                aria-pressed={active}
                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  active
                    ? 'bg-[var(--surface-card)] text-[var(--text-primary)] shadow-xs'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Body */}
      {activeView.events.length === 0 ? (
        <div className="mt-4 flex flex-col items-start justify-between gap-3 rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--surface-muted)]/35 px-4 py-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-medium text-[var(--text-primary)]">
              {activeView.emptyTitle}
            </p>
            <p className="mt-0.5 max-w-2xl text-xs text-[var(--text-muted)]">
              {activeView.emptySub}
            </p>
          </div>
          {tab === 'today' && hasPreviousDay && previousDay ? (
            <button
              type="button"
              onClick={() => setTab('yesterday')}
              className="shrink-0 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1 font-mono text-[11px] tabular-nums text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
            >
              Yesterday: +{formatNumber(previousDay.totalDelta)}
            </button>
          ) : null}
        </div>
      ) : (
        <div className="mt-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
            <span>
              <span className="font-mono font-medium tabular-nums text-[var(--text-secondary)]">
                {formatNumber(activeView.assetsCount)}
              </span>{' '}
              file{activeView.assetsCount === 1 ? '' : 's'} downloaded across{' '}
              <span className="font-mono font-medium tabular-nums text-[var(--text-secondary)]">
                {formatNumber(activeView.appsCount)}
              </span>{' '}
              app{activeView.appsCount === 1 ? '' : 's'}
            </span>
            <span>Click an app to open release details</span>
          </div>

          <div className="divide-y divide-[var(--border-subtle)] overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)]/45">
            {activeView.events.map((event) => {
              const style = getPlatformStyle(event.platform);
              const matchedApp = appLookup.get(event.app);

              return (
                <div
                  key={`${event.assetId}-${event.app}`}
                  className="flex flex-col gap-2 px-3.5 py-2.5 transition-colors hover:bg-[var(--surface-muted)]/50 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {matchedApp ? (
                        <button
                          type="button"
                          onClick={() => onSelectApp(matchedApp)}
                          className="text-xs font-semibold text-[var(--text-primary)] hover:text-emerald-600 hover:underline dark:hover:text-emerald-400"
                        >
                          {event.displayName}
                        </button>
                      ) : (
                        <span className="text-xs font-semibold text-[var(--text-primary)]">
                          {event.displayName}
                        </span>
                      )}

                      <span className="inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]">
                        <Tag className="h-2.5 w-2.5" />
                        {event.tagName}
                      </span>

                      <span
                        className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-medium ${style.badge}`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
                        {event.platform}
                      </span>
                    </div>

                    <div className="mt-1 flex items-center gap-1.5">
                      <a
                        href={event.downloadUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="truncate font-mono text-[11px] text-[var(--text-secondary)] hover:text-emerald-600 hover:underline dark:hover:text-emerald-400"
                        title={event.assetName}
                      >
                        {event.assetName}
                      </a>
                      <a
                        href={event.downloadUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Download ${event.assetName}`}
                        className="shrink-0 text-[var(--text-muted)] hover:text-emerald-500"
                      >
                        <Download className="h-3 w-3" />
                      </a>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-3 self-end sm:self-center">
                    <span className="font-mono text-[10px] tabular-nums text-[var(--text-muted)]">
                      Total: {formatNumber(event.currentCount)}
                    </span>
                    <span className="inline-flex min-w-[3.25rem] items-center justify-center rounded-md border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 font-mono text-xs font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                      +{formatNumber(event.delta)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
