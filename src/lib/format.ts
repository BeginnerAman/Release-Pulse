import type { DeltaSummary, HistoryData, StatsData } from '../types/stats';

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('en-US').format(value);
}

export function formatCompactNumber(value: number): string {
  if (value < 1000) return String(value);
  return new Intl.NumberFormat('en-US', {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(value);
}

export function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** idx;
  return `${value >= 100 || idx === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[idx]}`;
}

export function formatRelativeTime(isoString: string): string {
  const timestamp = new Date(isoString).getTime();
  if (Number.isNaN(timestamp)) return 'Unknown';

  const diffSeconds = Math.floor((Date.now() - timestamp) / 1000);
  if (diffSeconds < 0) return 'Just now';
  if (diffSeconds < 45) return 'Just now';
  if (diffSeconds < 3600) {
    const mins = Math.floor(diffSeconds / 60);
    return `${mins}m ago`;
  }
  if (diffSeconds < 86400) {
    const hours = Math.floor(diffSeconds / 3600);
    return `${hours}h ago`;
  }
  const days = Math.floor(diffSeconds / 86400);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo ago`;
  const years = Math.floor(months / 12);
  return `${years}y ago`;
}

export function formatExactTimestamp(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  const local = new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
  const utc = date.toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
  return `${local} (${utc})`;
}

export function computeDeltas(history: HistoryData | null): DeltaSummary {
  const snapshots = history?.snapshots ?? [];
  if (snapshots.length < 2) {
    return {
      hasHistory: false,
      snapshotCount: snapshots.length,
      delta24h: null,
      delta7d: null,
    };
  }

  const sorted = [...snapshots].sort((a, b) => a.date.localeCompare(b.date));
  const latest = sorted[sorted.length - 1];
  const latestTime = new Date(`${latest.date}T00:00:00Z`).getTime();

  const prev = sorted[sorted.length - 2];
  const delta24h = latest.totalDownloads - prev.totalDownloads;

  // Find snapshot closest to >= 7 days ago, or earliest available if < 7d span.
  let baseline7d = sorted[0];
  const target7dTime = latestTime - 7 * 86400 * 1000;
  for (const snap of sorted) {
    const snapTime = new Date(`${snap.date}T00:00:00Z`).getTime();
    if (snapTime <= target7dTime) {
      baseline7d = snap;
    }
  }
  const delta7d = latest.totalDownloads - baseline7d.totalDownloads;

  return {
    hasHistory: true,
    snapshotCount: sorted.length,
    delta24h,
    delta7d,
  };
}

export interface PlatformStyle {
  dot: string;
  badge: string;
  hex: string;
}

export function getPlatformStyle(platform: string): PlatformStyle {
  const key = platform.toLowerCase();
  if (key === 'android') {
    return {
      dot: 'bg-emerald-500',
      badge: 'bg-emerald-500/10 text-emerald-700 border-emerald-500/20 dark:text-emerald-400',
      hex: '#10b981',
    };
  }
  if (key === 'windows') {
    return {
      dot: 'bg-sky-500',
      badge: 'bg-sky-500/10 text-sky-700 border-sky-500/20 dark:text-sky-400',
      hex: '#0ea5e9',
    };
  }
  if (key === 'archive') {
    return {
      dot: 'bg-amber-500',
      badge: 'bg-amber-500/10 text-amber-700 border-amber-500/20 dark:text-amber-400',
      hex: '#f59e0b',
    };
  }
  if (key === 'macos') {
    return {
      dot: 'bg-violet-500',
      badge: 'bg-violet-500/10 text-violet-700 border-violet-500/20 dark:text-violet-400',
      hex: '#8b5cf6',
    };
  }
  if (key === 'linux') {
    return {
      dot: 'bg-orange-500',
      badge: 'bg-orange-500/10 text-orange-700 border-orange-500/20 dark:text-orange-400',
      hex: '#f97316',
    };
  }
  if (key === 'ios') {
    return {
      dot: 'bg-pink-500',
      badge: 'bg-pink-500/10 text-pink-700 border-pink-500/20 dark:text-pink-400',
      hex: '#ec4899',
    };
  }
  return {
    dot: 'bg-zinc-500',
    badge: 'bg-zinc-500/10 text-zinc-700 border-zinc-500/20 dark:text-zinc-300',
    hex: '#71717a',
  };
}

function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function triggerDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function exportStatsAsJson(stats: StatsData): void {
  const dateStamp = stats.generatedAt.slice(0, 10);
  triggerDownload(
    `release-pulse-${stats.owner.toLowerCase()}-${dateStamp}.json`,
    JSON.stringify(stats, null, 2),
    'application/json;charset=utf-8'
  );
}

export function exportStatsAsCsv(stats: StatsData): void {
  const headers = [
    'App',
    'Repository',
    'Latest Version',
    'Latest Release Date',
    'Total Downloads',
    'Latest Release Downloads',
    'Total Releases',
    'Total Assets',
    'Total Size (Bytes)',
    'Stars',
    'Platforms',
    'Repository URL',
  ];

  const rows = stats.apps.map((app) => [
    app.displayName,
    app.name,
    app.latestVersion,
    app.latestReleaseDate,
    app.totalDownloads,
    app.latestReleaseDownloads,
    app.totalReleases,
    app.totalAssets,
    app.totalSizeBytes,
    app.stars,
    Object.entries(app.platformBreakdown)
      .map(([platform, count]) => `${platform}:${count}`)
      .join(' | '),
    app.url,
  ]);

  const csv = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ].join('\n');

  const dateStamp = stats.generatedAt.slice(0, 10);
  triggerDownload(
    `release-pulse-${stats.owner.toLowerCase()}-${dateStamp}.csv`,
    csv,
    'text/csv;charset=utf-8'
  );
}
