import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  LayoutGrid,
  List,
  Search,
  Star,
  Tag,
  X,
} from 'lucide-react';
import type { AppStats, StatsData } from '../types/stats';
import {
  formatNumber,
  formatRelativeTime,
  getPlatformStyle,
} from '../lib/format';

type SortKey = 'downloads' | 'recent' | 'latestDownloads' | 'name';
type ViewMode = 'cards' | 'table';

interface AppsExplorerProps {
  stats: StatsData;
  todayByApp?: Record<string, number>;
  onSelectApp: (app: AppStats) => void;
}

export function AppsExplorer({ stats, todayByApp = {}, onSelectApp }: AppsExplorerProps) {
  const [query, setQuery] = useState('');
  const [platformFilter, setPlatformFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState<SortKey>('downloads');
  const [viewMode, setViewMode] = useState<ViewMode>('cards');

  const filterOptions = useMemo(() => {
    const platforms = Object.keys(stats.totals.platformBreakdown);
    const extensions = Object.keys(stats.totals.extensionBreakdown).filter(
      (ext) => ext !== '(no ext)'
    );
    return { platforms, extensions };
  }, [stats.totals]);

  const filteredApps = useMemo(() => {
    const q = query.trim().toLowerCase();

    const list = stats.apps.filter((app) => {
      if (platformFilter !== 'ALL') {
        if (platformFilter.startsWith('ext:')) {
          const targetExt = platformFilter.slice(4).toLowerCase();
          const hasExt = app.releases.some((rel) =>
            rel.assets.some((asset) => asset.extension.toLowerCase() === targetExt)
          );
          if (!hasExt) return false;
        } else {
          const hasPlatform =
            Object.prototype.hasOwnProperty.call(app.platformBreakdown, platformFilter) ||
            app.releases.some((rel) =>
              rel.assets.some((asset) => asset.platform === platformFilter)
            );
          if (!hasPlatform) return false;
        }
      }

      if (!q) return true;

      if (app.displayName.toLowerCase().includes(q)) return true;
      if (app.name.toLowerCase().includes(q)) return true;
      if (app.description.toLowerCase().includes(q)) return true;
      if (app.latestVersion.toLowerCase().includes(q)) return true;
      if (app.topics.some((t) => t.toLowerCase().includes(q))) return true;
      return app.releases.some(
        (rel) =>
          rel.tagName.toLowerCase().includes(q) ||
          rel.assets.some((asset) => asset.name.toLowerCase().includes(q))
      );
    });

    list.sort((a, b) => {
      if (sortBy === 'downloads') {
        return b.totalDownloads - a.totalDownloads || a.displayName.localeCompare(b.displayName);
      }
      if (sortBy === 'recent') {
        return new Date(b.latestReleaseDate).getTime() - new Date(a.latestReleaseDate).getTime();
      }
      if (sortBy === 'latestDownloads') {
        return b.latestReleaseDownloads - a.latestReleaseDownloads || b.totalDownloads - a.totalDownloads;
      }
      return a.displayName.localeCompare(b.displayName);
    });

    return list;
  }, [stats.apps, query, platformFilter, sortBy]);

  const totalDownloads = stats.totals.totalDownloads;
  const hasActiveFilters = query.trim() !== '' || platformFilter !== 'ALL';

  function resetFilters() {
    setQuery('');
    setPlatformFilter('ALL');
  }

  return (
    <section
      aria-label="Applications Overview"
      className="space-y-4"
    >
      {/* Header & Controls */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Apps Overview
            </h2>
            <p className="font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
              Showing {filteredApps.length} of {stats.apps.length} tracked apps
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
          {/* Search */}
          <div className="relative flex-1 sm:w-64 sm:flex-initial">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search app, tag, or asset..."
              aria-label="Search apps by name, tag, or asset filename"
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-muted)] py-1.5 pr-7 pl-8 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none transition-colors focus:border-emerald-500"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute top-1/2 right-2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>

          {/* Platform / Extension Filter */}
          <select
            aria-label="Filter by platform or file extension"
            value={platformFilter}
            onChange={(e) => setPlatformFilter(e.target.value)}
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] outline-none transition-colors hover:border-[var(--border-strong)] focus:border-emerald-500"
          >
            <option value="ALL">All Platforms</option>
            <optgroup label="Platforms">
              {filterOptions.platforms.map((platform) => (
                <option key={platform} value={platform}>
                  {platform}
                </option>
              ))}
            </optgroup>
            {filterOptions.extensions.length > 0 ? (
              <optgroup label="File Extensions">
                {filterOptions.extensions.map((ext) => (
                  <option key={ext} value={`ext:${ext}`}>
                    {ext}
                  </option>
                ))}
              </optgroup>
            ) : null}
          </select>

          {/* Sort */}
          <select
            aria-label="Sort apps"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] outline-none transition-colors hover:border-[var(--border-strong)] focus:border-emerald-500"
          >
            <option value="downloads">Most Downloads</option>
            <option value="recent">Recently Released</option>
            <option value="latestDownloads">Latest Version Downloads</option>
            <option value="name">Name (A–Z)</option>
          </select>

          {/* Cards / Table View Toggle */}
          <div
            role="group"
            aria-label="View mode"
            className="inline-flex self-start rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-muted)] p-0.5 sm:self-auto"
          >
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              aria-pressed={viewMode === 'cards'}
              title="Cards view"
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition-colors ${
                viewMode === 'cards'
                  ? 'bg-[var(--surface-card)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Cards</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-pressed={viewMode === 'table'}
              title="Table view"
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition-colors ${
                viewMode === 'table'
                  ? 'bg-[var(--surface-card)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Table</span>
            </button>
          </div>
        </div>
      </div>

      {/* Empty state */}
      {filteredApps.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface-card)] px-6 py-12 text-center">
          <Search className="h-8 w-8 text-[var(--text-muted)]" />
          <h3 className="mt-3 text-sm font-semibold text-[var(--text-primary)]">
            No matching apps found
          </h3>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Try clearing your search query or switching the platform filter.
          </p>
          {hasActiveFilters ? (
            <button
              type="button"
              onClick={resetFilters}
              className="mt-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)]"
            >
              Clear filters
            </button>
          ) : null}
        </div>
      ) : viewMode === 'cards' ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredApps.map((app) => {
            const share =
              totalDownloads > 0
                ? Math.round((app.totalDownloads / totalDownloads) * 1000) / 10
                : 0;
            const platforms = Object.entries(app.platformBreakdown).filter(
              ([, count]) => count > 0
            );

            return (
              <button
                key={app.name}
                type="button"
                onClick={() => onSelectApp(app)}
                className="group flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 text-left transition-all hover:border-emerald-500/40 hover:shadow-md hover:shadow-black/5 dark:hover:shadow-black/30"
              >
                <div>
                  {/* Card Top */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="truncate text-base font-semibold tracking-tight text-[var(--text-primary)] group-hover:text-emerald-600 dark:group-hover:text-emerald-400">
                          {app.displayName}
                        </h3>
                        <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)] opacity-0 transition-all group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100" />
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-muted)]">
                        <span className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-1.5 py-0.5 font-mono font-medium text-[var(--text-secondary)]">
                          <Tag className="h-2.5 w-2.5" />
                          {app.latestVersion}
                        </span>
                        <span>{formatRelativeTime(app.latestReleaseDate)}</span>
                        {app.stars > 0 ? (
                          <span className="inline-flex items-center gap-0.5 font-mono tabular-nums">
                            <Star className="h-3 w-3 text-amber-500" />
                            {formatNumber(app.stars)}
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      <div className="font-mono text-2xl font-semibold leading-none tabular-nums text-[var(--text-primary)]">
                        {formatNumber(app.totalDownloads)}
                      </div>
                      <div className="mt-1 flex items-center justify-end gap-1.5">
                        {todayByApp[app.name] > 0 ? (
                          <span className="rounded border border-emerald-500/25 bg-emerald-500/10 px-1 py-0.5 font-mono text-[9px] font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                            +{formatNumber(todayByApp[app.name])} today
                          </span>
                        ) : (
                          <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                            downloads
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Description */}
                  <p className="mt-3 line-clamp-2 min-h-[2.25rem] text-xs leading-relaxed text-[var(--text-secondary)]">
                    {app.description || 'No description provided for this repository.'}
                  </p>
                </div>

                {/* Card Footer */}
                <div className="mt-4 space-y-3 border-t border-[var(--border-subtle)] pt-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      {platforms.length > 0 ? (
                        platforms.map(([platform]) => {
                          const style = getPlatformStyle(platform);
                          return (
                            <span
                              key={platform}
                              className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${style.badge}`}
                            >
                              <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
                              {platform}
                            </span>
                          );
                        })
                      ) : (
                        <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-1.5 py-0.5 text-[10px] text-[var(--text-muted)]">
                          No release assets
                        </span>
                      )}
                    </div>

                    <span className="font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                      Latest:{' '}
                      <span className="font-medium text-[var(--text-secondary)]">
                        {formatNumber(app.latestReleaseDownloads)}
                      </span>
                    </span>
                  </div>

                  {/* Share Progress Bar */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[10px] text-[var(--text-muted)]">
                      <span className="font-mono tabular-nums">
                        {app.totalReleases} release{app.totalReleases === 1 ? '' : 's'} ·{' '}
                        {app.totalAssets} asset{app.totalAssets === 1 ? '' : 's'}
                      </span>
                      <span className="font-mono tabular-nums">{share}% of total</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-muted)]">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                        style={{ width: `${Math.min(share, 100)}%` }}
                      />
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)]">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-muted)]/60 text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                  <th className="px-4 py-3">App</th>
                  <th className="px-4 py-3">Latest</th>
                  <th className="px-4 py-3">Released</th>
                  <th className="px-4 py-3 text-right">Latest DL</th>
                  <th className="px-4 py-3 text-right">Total DL</th>
                  <th className="px-4 py-3">Share</th>
                  <th className="px-4 py-3">Platforms</th>
                  <th className="px-4 py-3 text-right">Releases</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {filteredApps.map((app) => {
                  const share =
                    totalDownloads > 0
                      ? Math.round((app.totalDownloads / totalDownloads) * 1000) / 10
                      : 0;
                  const platforms = Object.entries(app.platformBreakdown).filter(
                    ([, count]) => count > 0
                  );

                  return (
                    <tr
                      key={app.name}
                      onClick={() => onSelectApp(app)}
                      className="cursor-pointer transition-colors hover:bg-[var(--surface-muted)]/60"
                    >
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[var(--text-primary)]">
                          {app.displayName}
                        </div>
                        {app.language ? (
                          <div className="text-[10px] text-[var(--text-muted)]">
                            {app.language}
                          </div>
                        ) : null}
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--text-secondary)]">
                          {app.latestVersion}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-[var(--text-secondary)]">
                        {formatRelativeTime(app.latestReleaseDate)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-[var(--text-secondary)]">
                        {formatNumber(app.latestReleaseDownloads)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-[var(--text-primary)]">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {todayByApp[app.name] > 0 ? (
                            <span className="rounded border border-emerald-500/25 bg-emerald-500/10 px-1 py-0.5 font-mono text-[9px] font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                              +{formatNumber(todayByApp[app.name])}
                            </span>
                          ) : null}
                          <span>{formatNumber(app.totalDownloads)}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 w-16 overflow-hidden rounded-full bg-[var(--surface-muted)]">
                            <div
                              className="h-full rounded-full bg-emerald-500"
                              style={{ width: `${Math.min(share, 100)}%` }}
                            />
                          </div>
                          <span className="font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                            {share}%
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {platforms.length > 0 ? (
                            platforms.map(([platform]) => {
                              const style = getPlatformStyle(platform);
                              return (
                                <span
                                  key={platform}
                                  className={`rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${style.badge}`}
                                >
                                  {platform}
                                </span>
                              );
                            })
                          ) : (
                            <span className="text-[10px] text-[var(--text-muted)]">—</span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-[var(--text-secondary)]">
                        {formatNumber(app.totalReleases)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
