import { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Download,
  ExternalLink,
  Package,
  Star,
  Tag,
  X,
} from 'lucide-react';
import type { AppStats } from '../types/stats';
import {
  formatBytes,
  formatExactTimestamp,
  formatNumber,
  formatRelativeTime,
  getPlatformStyle,
} from '../lib/format';

interface AppDetailDrawerProps {
  app: AppStats | null;
  onClose: () => void;
}

export function AppDetailDrawer({ app, onClose }: AppDetailDrawerProps) {
  const [expandedIds, setExpandedIds] = useState<Set<number>>(new Set());

  // Expand the latest release whenever a new app is opened.
  useEffect(() => {
    if (app && app.releases.length > 0) {
      setExpandedIds(new Set([app.releases[0].id]));
    } else {
      setExpandedIds(new Set());
    }
  }, [app]);

  // Escape close & background body scroll lock.
  useEffect(() => {
    if (!app) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [app, onClose]);

  if (!app) return null;

  function toggleRelease(id: number) {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  function expandAll() {
    if (!app) return;
    setExpandedIds(new Set(app.releases.map((r) => r.id)));
  }

  function collapseAll() {
    setExpandedIds(new Set());
  }

  const platforms = Object.entries(app.platformBreakdown).filter(
    ([, count]) => count > 0
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-app-title"
      className="fixed inset-0 z-50 flex justify-end"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-[2px] transition-opacity"
        onClick={onClose}
      />

      {/* Panel */}
      <aside className="relative z-10 flex h-full w-full max-w-2xl flex-col border-l border-[var(--border-subtle)] bg-[var(--surface-canvas)] shadow-2xl">
        {/* Drawer Header */}
        <header className="border-b border-[var(--border-subtle)] bg-[var(--surface-card)] px-5 py-4 sm:px-6">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2
                  id="drawer-app-title"
                  className="truncate text-lg font-semibold tracking-tight text-[var(--text-primary)]"
                >
                  {app.displayName}
                </h2>
                <span className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-1.5 py-0.5 font-mono text-[11px] font-medium text-[var(--text-secondary)]">
                  <Tag className="h-3 w-3" />
                  {app.latestVersion}
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                {app.description || 'No description provided for this repository.'}
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close app details"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Summary Strip */}
          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)]/60 p-2.5">
              <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                Total Downloads
              </div>
              <div className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-[var(--text-primary)]">
                {formatNumber(app.totalDownloads)}
              </div>
            </div>
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)]/60 p-2.5">
              <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                Latest Release
              </div>
              <div className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-[var(--text-primary)]">
                {formatNumber(app.latestReleaseDownloads)}
              </div>
            </div>
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)]/60 p-2.5">
              <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                Releases / Assets
              </div>
              <div className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-[var(--text-primary)]">
                {app.totalReleases}{' '}
                <span className="text-xs font-normal text-[var(--text-muted)]">
                  / {app.totalAssets}
                </span>
              </div>
            </div>
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)]/60 p-2.5">
              <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                Total Size
              </div>
              <div className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-[var(--text-primary)]">
                {formatBytes(app.totalSizeBytes)}
              </div>
            </div>
          </div>

          {/* Action Row */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {platforms.map(([platform, count]) => {
                const style = getPlatformStyle(platform);
                return (
                  <span
                    key={platform}
                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[10px] font-medium tabular-nums ${style.badge}`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
                    {platform}: {formatNumber(count)}
                  </span>
                );
              })}
              {app.stars > 0 ? (
                <span className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-2 py-0.5 font-mono text-[10px] tabular-nums text-[var(--text-secondary)]">
                  <Star className="h-3 w-3 text-amber-500" />
                  {formatNumber(app.stars)}
                </span>
              ) : null}
            </div>

            <a
              href={app.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)]"
            >
              GitHub Repo
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </header>

        {/* Scrollable Releases List */}
        <div className="flex-1 overflow-y-auto px-5 py-4 sm:px-6">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
              <Package className="h-4 w-4 text-emerald-500" />
              Releases ({app.releases.length})
            </div>
            {app.releases.length > 1 ? (
              <div className="flex items-center gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={expandAll}
                  className="text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]"
                >
                  Expand all
                </button>
                <span className="text-[var(--border-strong)]">·</span>
                <button
                  type="button"
                  onClick={collapseAll}
                  className="text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]"
                >
                  Collapse all
                </button>
              </div>
            ) : null}
          </div>

          <div className="space-y-2.5">
            {app.releases.map((rel) => {
              const isExpanded = expandedIds.has(rel.id);
              const dateLabel = rel.publishedAt.slice(0, 10);

              return (
                <div
                  key={rel.id}
                  className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)]"
                >
                  <button
                    type="button"
                    onClick={() => toggleRelease(rel.id)}
                    aria-expanded={isExpanded}
                    className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[var(--surface-muted)]/50"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      {isExpanded ? (
                        <ChevronDown className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                      ) : (
                        <ChevronRight className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                      )}
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-xs font-semibold text-[var(--text-primary)]">
                            {rel.tagName}
                          </span>
                          {rel.name && rel.name !== rel.tagName ? (
                            <span className="truncate text-xs text-[var(--text-secondary)]">
                              · {rel.name}
                            </span>
                          ) : null}
                          {rel.prerelease ? (
                            <span className="rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                              Pre-release
                            </span>
                          ) : null}
                        </div>
                        <div
                          title={formatExactTimestamp(rel.publishedAt)}
                          className="mt-0.5 font-mono text-[10px] text-[var(--text-muted)]"
                        >
                          {dateLabel} ({formatRelativeTime(rel.publishedAt)}) ·{' '}
                          {rel.assetCount} asset{rel.assetCount === 1 ? '' : 's'}
                          {rel.totalSizeBytes > 0 ? ` · ${formatBytes(rel.totalSizeBytes)}` : ''}
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      <div className="font-mono text-sm font-semibold tabular-nums text-[var(--text-primary)]">
                        {formatNumber(rel.totalDownloads)}
                      </div>
                      <div className="text-[10px] text-[var(--text-muted)]">downloads</div>
                    </div>
                  </button>

                  {isExpanded ? (
                    <div className="border-t border-[var(--border-subtle)] bg-[var(--surface-canvas)]/50 px-4 py-3">
                      {rel.assets.length === 0 ? (
                        <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                          <span>No downloadable assets attached to this release.</span>
                          <a
                            href={rel.htmlUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-emerald-600 hover:underline dark:text-emerald-400"
                          >
                            Release page
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {rel.assets.map((asset) => {
                            const style = getPlatformStyle(asset.platform);
                            return (
                              <div
                                key={asset.id}
                                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] p-2.5"
                              >
                                <div className="flex items-start justify-between gap-3">
                                  <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <a
                                        href={asset.downloadUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="break-all font-mono text-[11px] font-medium text-[var(--text-primary)] hover:text-emerald-600 hover:underline dark:hover:text-emerald-400"
                                      >
                                        {asset.name}
                                      </a>
                                      <a
                                        href={asset.downloadUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        aria-label={`Download ${asset.name}`}
                                        className="text-[var(--text-muted)] hover:text-emerald-500"
                                      >
                                        <Download className="h-3 w-3" />
                                      </a>
                                    </div>
                                    <div className="mt-1 flex flex-wrap items-center gap-2 text-[10px]">
                                      <span
                                        className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-medium ${style.badge}`}
                                      >
                                        <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
                                        {asset.platform}
                                      </span>
                                      <span className="font-mono tabular-nums text-[var(--text-muted)]">
                                        {formatBytes(asset.sizeBytes)}
                                      </span>
                                      {asset.extension ? (
                                        <span className="font-mono text-[var(--text-muted)]">
                                          {asset.extension}
                                        </span>
                                      ) : null}
                                    </div>
                                  </div>

                                  <div className="shrink-0 text-right">
                                    <div className="font-mono text-xs font-semibold tabular-nums text-[var(--text-primary)]">
                                      {formatNumber(asset.downloadCount)}
                                    </div>
                                    <div className="font-mono text-[10px] tabular-nums text-[var(--text-muted)]">
                                      {asset.sharePercent}%
                                    </div>
                                  </div>
                                </div>

                                <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-[var(--surface-muted)]">
                                  <div
                                    className="h-full rounded-full"
                                    style={{
                                      width: `${Math.min(asset.sharePercent, 100)}%`,
                                      backgroundColor: style.hex,
                                    }}
                                  />
                                </div>
                              </div>
                            );
                          })}

                          <div className="flex justify-end pt-1">
                            <a
                              href={rel.htmlUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--text-muted)] hover:text-emerald-500"
                            >
                              View release on GitHub
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          </div>
                        </div>
                      )}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      </aside>
    </div>
  );
}
