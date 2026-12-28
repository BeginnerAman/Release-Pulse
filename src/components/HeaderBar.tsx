import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  ChevronDown,
  Clock,
  Download,
  ExternalLink,
  FileJson,
  FileSpreadsheet,
  Moon,
  Sun,
} from 'lucide-react';
import type { StatsData } from '../types/stats';
import type { Theme } from '../hooks/useTheme';
import {
  exportStatsAsCsv,
  exportStatsAsJson,
  formatExactTimestamp,
  formatRelativeTime,
} from '../lib/format';

interface HeaderBarProps {
  stats: StatsData | null;
  theme: Theme;
  onToggleTheme: () => void;
}

export function HeaderBar({ stats, theme, onToggleTheme }: HeaderBarProps) {
  const [exportOpen, setExportOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handlePointerDown(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setExportOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setExportOpen(false);
    }
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const repoUrl = stats
    ? `https://github.com/${stats.owner}/${stats.repoName}`
    : 'https://github.com/BeginnerAman/Release-Pulse';

  const siteTitle = stats?.siteTitle || 'Release Pulse';
  const relativeSync = stats ? formatRelativeTime(stats.generatedAt) : 'Syncing...';
  const exactSync = stats ? formatExactTimestamp(stats.generatedAt) : 'Loading timestamp';

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--surface-canvas)]/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
        {/* Brand */}
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
            <Activity className="h-5 w-5" strokeWidth={2.2} />
          </div>
          <div className="leading-tight">
            <div className="flex items-center gap-2">
              <h1 className="text-base font-semibold tracking-tight text-[var(--text-primary)] sm:text-lg">
                {siteTitle}
              </h1>
              <span className="hidden rounded-md border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-[var(--text-muted)] sm:inline-block">
                Analytics
              </span>
            </div>
            <p className="text-xs text-[var(--text-muted)]">
              GitHub Release Downloads
              {stats ? (
                <>
                  {' '}
                  · <span className="font-mono text-[var(--text-secondary)]">{stats.owner}</span>
                </>
              ) : null}
            </p>
          </div>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-2">
          {/* Last Synced Badge */}
          <div
            title={`Last synced: ${exactSync}`}
            className="flex cursor-default items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs text-[var(--text-secondary)]"
          >
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            </span>
            <Clock className="hidden h-3.5 w-3.5 text-[var(--text-muted)] sm:block" />
            <span className="hidden text-[var(--text-muted)] sm:inline">Synced</span>
            <span className="font-mono font-medium tabular-nums text-[var(--text-primary)]">
              {relativeSync}
            </span>
          </div>

          {/* View Repo */}
          <a
            href={repoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
          >
            <span className="hidden sm:inline">View Repo</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>

          {/* Export Dropdown */}
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              disabled={!stats}
              onClick={() => setExportOpen((prev) => !prev)}
              aria-haspopup="menu"
              aria-expanded={exportOpen}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Export</span>
              <ChevronDown className="h-3 w-3 opacity-70" />
            </button>

            {exportOpen && stats ? (
              <div
                role="menu"
                className="absolute right-0 mt-1.5 w-44 overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-1 shadow-lg shadow-black/10 dark:shadow-black/40"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    exportStatsAsCsv(stats);
                    setExportOpen(false);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-muted)]"
                >
                  <FileSpreadsheet className="h-4 w-4 text-emerald-500" />
                  <div>
                    <div>Export CSV</div>
                    <div className="text-[10px] font-normal text-[var(--text-muted)]">
                      Apps summary table
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    exportStatsAsJson(stats);
                    setExportOpen(false);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-muted)]"
                >
                  <FileJson className="h-4 w-4 text-sky-500" />
                  <div>
                    <div>Export JSON</div>
                    <div className="text-[10px] font-normal text-[var(--text-muted)]">
                      Full release dataset
                    </div>
                  </div>
                </button>
              </div>
            ) : null}
          </div>

          {/* Theme Toggle */}
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
