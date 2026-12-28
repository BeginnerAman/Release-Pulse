# Release Pulse

Production-grade **GitHub App Downloads Analytics Dashboard** hosted live on **GitHub Pages** and kept fresh automatically by **GitHub Actions** - with **zero client-side GitHub API calls** and zero rate-limit issues.

- **Live Dashboard:** https://BeginnerAman.github.io/Release-Pulse/
- **Repository:** https://github.com/BeginnerAman/Release-Pulse

---

## Architecture

```mermaid
flowchart LR
    A["config.json"] --> B["GitHub Actions (update-stats.yml)"]
    B --> C["scripts/fetch-stats.mjs"]
    C --> D["public/data/stats.json"]
    C --> E["public/data/history.json"]
    D --> F["React + Vite Build (deploy.yml)"]
    E --> F
    F --> G["GitHub Pages (Live Static Site)"]
```

- **Collector (`scripts/fetch-stats.mjs`)** runs every 6 hours via GitHub Actions (using `GITHUB_TOKEN`) or locally (using `gh auth token`).
- **`public/data/stats.json`** stores global totals, per-app summaries, and complete release-by-release and asset-by-asset breakdowns.
- **`public/data/history.json`** stores one idempotent daily UTC snapshot (`YYYY-MM-DD`) so the dashboard tracks real `+24h` / `+7d` deltas and cumulative growth curves.
- **No unauthenticated browser API calls:** the frontend reads only static JSON bundled with the site.

---

## Features

- **Dark & Light Theme** persisted in `localStorage` (respects system preference, no flash on load).
- **Header Bar:** Live *Last Synced* badge with exact UTC/local tooltip, repo link, theme toggle, and **CSV / JSON export**.
- **KPI Summary Row:** Total Downloads (with daily/7d delta badge when history accumulates), Top Performing App, Active Apps & Releases (with asset count and total size), and Top Platform.
- **Download Growth Trend Chart:** Timeframe selector (`7D`, `30D`, `All`) and `All Apps` vs single-app dropdown, with a graceful Day 1 baseline state until multi-day snapshots accumulate.
- **App & Platform Breakdown Charts:** Interactive clickable Top Apps bar chart and Platform & File Type donut chart with extension chips.
- **Apps Overview:** Search across app name, tag, topic, or asset filename; filter by platform or extension; sort by downloads, recency, latest version downloads, or name; toggle between **Cards** and **Table** views.
- **App Detail Drawer:** Slide-over panel showing every release (latest auto-expanded, expand/collapse all) and every asset's platform badge, size, download count, share bar, and direct download link.

---

## Configuration (`config.json`)

Edit `config.json` to customize what Release Pulse tracks:

| Field | Description |
|---|---|
| `siteTitle` | Dashboard title shown in the header. |
| `owner` | GitHub username owning the target repositories. |
| `repoName` | This dashboard's repository name (used for GitHub links). |
| `mode` | `"auto"` (all public repos with releases) or `"explicit"` (only `repos`). |
| `includePrivate` | Keep `false` when using default Actions `GITHUB_TOKEN`. To track private repos in Actions, set `true` and pass a PAT secret to `update-stats.yml`. |
| `includeForks` / `includeArchived` | Whether to scan forked or archived repositories in `auto` mode. |
| `includeDrafts` / `includePrereleases` | Control which releases are included. |
| `includeZeroAssetReleases` | Set `false` to hide releases that have zero downloadable assets. |
| `excludeRepos` | Repository names excluded from tracking (self-excluded by default). |
| `repos` | Explicit repo list used when `mode` is `"explicit"`. |
| `metadata` | Optional per-repo overrides (`name`, `category`, `icon`, `pinned`, `order`). |
| `platformRules` | Ordered extension rules (`.apk` → Android, `.exe`/`.msi` → Windows, `.dmg`/`.pkg` → macOS, `.AppImage`/`.deb`/`.rpm` → Linux, `.zip`/`.tar.gz` → Archive, etc.). |

> Pushing changes to `config.json` automatically triggers `update-stats.yml` to re-sync stats and rebuild Pages.

---

## Local Development

```bash
# Install dependencies
npm install

# Fetch fresh release stats locally using GitHub CLI auth (gh auth login)
npm run fetch-stats

# Start development server
npm run dev

# Typecheck & production build
npm run build

# Preview built site locally (at /Release-Pulse/)
npm run preview
```

---

## GitHub Actions Workflows

1. **Data Sync (`.github/workflows/update-stats.yml`)**
   - Triggers every 6 hours UTC, manually (`workflow_dispatch`), or when `config.json` / `scripts/fetch-stats.mjs` changes.
   - Commits `public/data/stats.json` and `public/data/history.json` only if data changed (no empty commits).
   - Automatically dispatches `deploy.yml` after committing fresh data so GitHub Pages updates immediately.
2. **Deploy Pages (`.github/workflows/deploy.yml`)**
   - Triggers on push to `main` and `workflow_dispatch`.
   - Builds the static app with `npm run build` and deploys using official `actions/configure-pages`, `actions/upload-pages-artifact`, and `actions/deploy-pages`.

### Manual Trigger via GitHub CLI

```bash
gh workflow run update-stats.yml
gh workflow run deploy.yml
gh run watch
```

---

## FAQ

**How does Release Pulse avoid GitHub API rate limits?**  
Data is collected inside GitHub Actions using `GITHUB_TOKEN` and saved as static JSON (`public/data/stats.json` and `public/data/history.json`). The dashboard never makes unauthenticated client-side GitHub API calls.

**How often are download stats updated?**  
Every 6 hours (UTC) via `.github/workflows/update-stats.yml`, whenever `config.json` or `scripts/fetch-stats.mjs` changes, or on manual `workflow_dispatch`. It commits and redeploys only when data actually changes.

**How are `+24h` and `+7d` growth deltas calculated?**  
The collector keeps one idempotent daily UTC snapshot per date in `public/data/history.json`. Same-day runs update today's entry in place without creating duplicates.

**Can Release Pulse track private repositories?**  
By default it tracks only public repositories using the built-in `GITHUB_TOKEN`. To include private repos, set `"includePrivate": true` in `config.json` and pass a Personal Access Token (PAT) via repository secrets in `update-stats.yml`.

**Is Release Pulse free to host?**  
Yes. It runs entirely on GitHub Actions and GitHub Pages with no backend server or database required.

---

## Project Structure

```text
.
├── .github/workflows/
│   ├── deploy.yml           # Build & deploy to GitHub Pages
│   └── update-stats.yml     # Scheduled data sync & conditional commit
├── config.json              # Tracking mode, exclusions, metadata & platform rules
├── public/data/
│   ├── stats.json           # Generated full release & asset dataset
│   └── history.json         # Daily UTC cumulative snapshots
├── scripts/
│   └── fetch-stats.mjs      # Zero-dependency GitHub REST API collector
├── src/
│   ├── components/          # Header, KPIs, Charts, Explorer & Detail Drawer
│   ├── hooks/               # useTheme, useStatsData
│   ├── lib/                 # Formatting, deltas, platform styles & export helpers
│   └── types/               # TypeScript definitions
├── index.html
├── vite.config.ts           # base: '/Release-Pulse/'
└── package.json
```
