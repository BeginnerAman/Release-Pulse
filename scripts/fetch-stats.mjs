import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const ROOT_DIR = resolve(__dirname, '..');

const CONFIG_PATH = resolve(ROOT_DIR, 'config.json');
const DATA_DIR = resolve(ROOT_DIR, 'public', 'data');
const STATS_PATH = resolve(DATA_DIR, 'stats.json');
const HISTORY_PATH = resolve(DATA_DIR, 'history.json');
const ACTIVITY_PATH = resolve(DATA_DIR, 'daily-activity.json');
const MAX_RECENT_DAYS = 90;

const API_BASE = 'https://api.github.com';
const API_VERSION = '2022-11-28';
const USER_AGENT = 'Release-Pulse-Collector/1.0';
const CONCURRENCY = 6;
const MAX_RETRIES = 3;

function readJson(filePath, fallback = null) {
  if (!existsSync(filePath)) return fallback;
  return JSON.parse(readFileSync(filePath, 'utf8'));
}

function writeJson(filePath, data) {
  mkdirSync(dirname(filePath), { recursive: true });
  writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
}

function resolveToken() {
  const envToken = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
  if (envToken && envToken.trim()) {
    return { token: envToken.trim(), source: 'env' };
  }

  try {
    const cliToken = execFileSync('gh', ['auth', 'token'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim();
    if (cliToken) {
      return { token: cliToken, source: 'gh-cli' };
    }
  } catch (err) {
    throw new Error(
      `Failed to resolve GitHub token. Set GITHUB_TOKEN or authenticate with "gh auth login". Details: ${err.message}`
    );
  }

  throw new Error('No GitHub token found. Set GITHUB_TOKEN or run "gh auth login".');
}

function parseNextLink(linkHeader) {
  if (!linkHeader) return null;
  for (const part of linkHeader.split(',')) {
    const match = part.match(/<([^>]+)>;\s*rel="next"/);
    if (match) return match[1];
  }
  return null;
}

function sleep(ms) {
  return new Promise((resolvePromise) => setTimeout(resolvePromise, ms));
}

async function githubRequest(url, token, attempt = 1) {
  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': API_VERSION,
      'User-Agent': USER_AGENT,
    },
  });

  if (response.ok) {
    const data = await response.json();
    return {
      data,
      nextUrl: parseNextLink(response.headers.get('link')),
      rateRemaining: response.headers.get('x-ratelimit-remaining'),
      rateLimit: response.headers.get('x-ratelimit-limit'),
    };
  }

  const retryable = response.status === 429 || response.status >= 500;
  if (retryable && attempt < MAX_RETRIES) {
    const delayMs = 1000 * 2 ** (attempt - 1);
    await sleep(delayMs);
    return githubRequest(url, token, attempt + 1);
  }

  const body = await response.text().catch(() => '');
  throw new Error(
    `GitHub API error ${response.status} for ${url}: ${body.slice(0, 300)}`
  );
}

async function fetchAllPages(initialUrl, token) {
  const items = [];
  let url = initialUrl;
  let lastMeta = null;

  while (url) {
    const result = await githubRequest(url, token);
    if (!Array.isArray(result.data)) {
      throw new Error(`Expected array response from ${url}`);
    }
    items.push(...result.data);
    url = result.nextUrl;
    lastMeta = result;
  }

  return { items, meta: lastMeta };
}

function buildExtensionMatchers(platformRules) {
  const entries = [];
  for (const rule of platformRules || []) {
    for (const ext of rule.extensions || []) {
      entries.push({
        ext: ext.toLowerCase(),
        platform: rule.platform,
      });
    }
  }
  // Longest extension first so compound suffixes like ".tar.gz" match before ".gz".
  entries.sort((a, b) => b.ext.length - a.ext.length);
  return entries;
}

function classifyAsset(filename, matchers) {
  const lower = (filename || '').toLowerCase();
  for (const matcher of matchers) {
    if (lower.endsWith(matcher.ext)) {
      return {
        platform: matcher.platform,
        extension: matcher.ext,
      };
    }
  }
  const dotIdx = lower.lastIndexOf('.');
  const extension = dotIdx > 0 ? lower.slice(dotIdx) : '';
  return {
    platform: 'Other',
    extension,
  };
}

function addPlatformCounts(target, platform, count) {
  target[platform] = (target[platform] || 0) + count;
}

function sortObjectByValueDesc(obj) {
  return Object.fromEntries(
    Object.entries(obj).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  );
}

async function mapWithConcurrency(items, limit, worker) {
  const results = new Array(items.length);
  let nextIndex = 0;

  async function runWorker() {
    while (nextIndex < items.length) {
      const current = nextIndex++;
      results[current] = await worker(items[current], current);
    }
  }

  const workers = Array.from({ length: Math.min(limit, items.length) }, runWorker);
  await Promise.all(workers);
  return results;
}

function normalizeRepoMeta(repoName, configMeta) {
  const custom = (configMeta && configMeta[repoName]) || {};
  return {
    displayName: custom.name || repoName,
    category: custom.category || null,
    icon: custom.icon || null,
    pinned: Boolean(custom.pinned),
    order: typeof custom.order === 'number' ? custom.order : null,
  };
}

async function fetchTargetRepositories(config, token) {
  const excludeSet = new Set(
    (config.excludeRepos || []).map((name) => name.toLowerCase())
  );
  const mode = (config.mode || 'auto').toLowerCase();

  if (mode === 'explicit') {
    const requested = Array.isArray(config.repos) ? config.repos : [];
    const unique = [...new Set(requested.filter(Boolean))];
    const repos = [];
    for (const entry of unique) {
      const fullName = entry.includes('/') ? entry : `${config.owner}/${entry}`;
      const repoName = fullName.split('/')[1];
      if (excludeSet.has(repoName.toLowerCase()) || excludeSet.has(fullName.toLowerCase())) {
        continue;
      }
      const { data } = await githubRequest(`${API_BASE}/repos/${fullName}`, token);
      if (!config.includePrivate && data.private) continue;
      repos.push(data);
    }
    return repos;
  }

  // Auto mode: list repositories owned by config.owner.
  const endpoint = config.includePrivate
    ? `${API_BASE}/user/repos?affiliation=owner&per_page=100&sort=pushed`
    : `${API_BASE}/users/${encodeURIComponent(config.owner)}/repos?type=owner&per_page=100&sort=pushed`;

  const { items } = await fetchAllPages(endpoint, token);

  return items.filter((repo) => {
    const ownerMatches =
      repo.owner?.login?.toLowerCase() === config.owner.toLowerCase();
    if (!ownerMatches) return false;
    if (excludeSet.has(repo.name.toLowerCase())) return false;
    if (excludeSet.has(repo.full_name.toLowerCase())) return false;
    if (!config.includePrivate && repo.private) return false;
    if (!config.includeForks && repo.fork) return false;
    if (!config.includeArchived && repo.archived) return false;
    return true;
  });
}

async function fetchRepoReleases(repo, config, token, matchers) {
  const releasesUrl = `${API_BASE}/repos/${encodeURIComponent(repo.owner.login)}/${encodeURIComponent(repo.name)}/releases?per_page=100`;
  const { items: rawReleases, meta } = await fetchAllPages(releasesUrl, token);

  const filtered = rawReleases.filter((rel) => {
    if (!config.includeDrafts && rel.draft) return false;
    if (!config.includePrereleases && rel.prerelease) return false;
    if (!config.includeZeroAssetReleases && (!rel.assets || rel.assets.length === 0)) {
      return false;
    }
    return true;
  });

  if (filtered.length === 0) {
    return { app: null, rateMeta: meta };
  }

  const releases = [];
  const appPlatformBreakdown = {};
  let appTotalDownloads = 0;
  let appTotalAssets = 0;
  let appTotalSizeBytes = 0;

  for (const rel of filtered) {
    let rawAssets = Array.isArray(rel.assets) ? rel.assets : [];
    // Safety net: if a single release hits the 100-asset page ceiling, paginate assets_url.
    if (rawAssets.length >= 100 && rel.assets_url) {
      const paginatedAssets = await fetchAllPages(`${rel.assets_url}?per_page=100`, token);
      rawAssets = paginatedAssets.items;
    }

    const releaseDownloads = rawAssets.reduce(
      (sum, asset) => sum + (asset.download_count || 0),
      0
    );
    const releasePlatformBreakdown = {};
    let releaseSizeBytes = 0;

    const assets = rawAssets
      .map((asset) => {
        const { platform, extension } = classifyAsset(asset.name, matchers);
        const downloads = asset.download_count || 0;
        const sizeBytes = asset.size || 0;
        releaseSizeBytes += sizeBytes;
        addPlatformCounts(releasePlatformBreakdown, platform, downloads);
        addPlatformCounts(appPlatformBreakdown, platform, downloads);

        return {
          id: asset.id,
          name: asset.name,
          platform,
          extension,
          sizeBytes,
          downloadCount: downloads,
          sharePercent:
            releaseDownloads > 0
              ? Math.round((downloads / releaseDownloads) * 1000) / 10
              : 0,
          contentType: asset.content_type || 'application/octet-stream',
          downloadUrl: asset.browser_download_url,
          createdAt: asset.created_at,
          updatedAt: asset.updated_at,
        };
      })
      .sort((a, b) => b.downloadCount - a.downloadCount || a.name.localeCompare(b.name));

    appTotalDownloads += releaseDownloads;
    appTotalAssets += assets.length;
    appTotalSizeBytes += releaseSizeBytes;

    releases.push({
      id: rel.id,
      tagName: rel.tag_name,
      name: rel.name && rel.name.trim() ? rel.name.trim() : rel.tag_name,
      publishedAt: rel.published_at || rel.created_at,
      createdAt: rel.created_at,
      prerelease: Boolean(rel.prerelease),
      draft: Boolean(rel.draft),
      htmlUrl: rel.html_url,
      totalDownloads: releaseDownloads,
      assetCount: assets.length,
      totalSizeBytes: releaseSizeBytes,
      platformBreakdown: sortObjectByValueDesc(releasePlatformBreakdown),
      assets,
    });
  }

  releases.sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt));

  // Prefer the most recent stable release as "latest"; fall back to latest prerelease.
  const latestStable = releases.find((r) => !r.prerelease && !r.draft);
  const latestRelease = latestStable || releases[0];
  const customMeta = normalizeRepoMeta(repo.name, config.metadata);

  const app = {
    name: repo.name,
    fullName: repo.full_name,
    displayName: customMeta.displayName,
    description: repo.description || '',
    url: repo.html_url,
    homepage: repo.homepage || null,
    language: repo.language || null,
    topics: Array.isArray(repo.topics) ? repo.topics : [],
    stars: repo.stargazers_count || 0,
    forks: repo.forks_count || 0,
    openIssues: repo.open_issues_count || 0,
    isPrivate: Boolean(repo.private),
    category: customMeta.category,
    icon: customMeta.icon,
    pinned: customMeta.pinned,
    order: customMeta.order,
    pushedAt: repo.pushed_at,
    latestVersion: latestRelease.tagName,
    latestReleaseName: latestRelease.name,
    latestReleaseDate: latestRelease.publishedAt,
    latestReleaseUrl: latestRelease.htmlUrl,
    latestReleaseDownloads: latestRelease.totalDownloads,
    totalReleases: releases.length,
    totalAssets: appTotalAssets,
    totalSizeBytes: appTotalSizeBytes,
    totalDownloads: appTotalDownloads,
    platformBreakdown: sortObjectByValueDesc(appPlatformBreakdown),
    releases,
  };

  return { app, rateMeta: meta };
}

function stripVolatileFields(stats) {
  if (!stats) return null;
  const { generatedAt, ...rest } = stats;
  return JSON.stringify(rest);
}

function getDateInTimeZone(isoString, timeZone = 'UTC') {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date(isoString));
  } catch {
    return isoString.slice(0, 10);
  }
}

function buildCurrentAssetsMap(stats) {
  const map = {};
  for (const app of stats.apps) {
    for (const rel of app.releases) {
      for (const asset of rel.assets) {
        map[String(asset.id)] = asset.downloadCount;
      }
    }
  }
  return map;
}

function computeActivityDay(dateKey, stats, baselineAssets) {
  const events = [];
  const appsSet = new Set();
  let totalDelta = 0;

  for (const app of stats.apps) {
    for (const rel of app.releases) {
      for (const asset of rel.assets) {
        const key = String(asset.id);
        const baselineCount = Object.prototype.hasOwnProperty.call(baselineAssets, key)
          ? baselineAssets[key]
          : 0;
        const delta = asset.downloadCount - baselineCount;
        if (delta > 0) {
          totalDelta += delta;
          appsSet.add(app.name);
          events.push({
            assetId: asset.id,
            app: app.name,
            displayName: app.displayName,
            tagName: rel.tagName,
            assetName: asset.name,
            platform: asset.platform,
            extension: asset.extension,
            delta,
            currentCount: asset.downloadCount,
            downloadUrl: asset.downloadUrl,
            releaseUrl: rel.htmlUrl,
          });
        }
      }
    }
  }

  events.sort(
    (a, b) =>
      b.delta - a.delta ||
      a.displayName.localeCompare(b.displayName) ||
      a.assetName.localeCompare(b.assetName)
  );

  return {
    date: dateKey,
    totalDelta,
    appsCount: appsSet.size,
    assetsCount: events.length,
    events,
  };
}

function updateDailyActivity(existingActivity, stats, timeZone, nowIso) {
  const currentDate = getDateInTimeZone(nowIso, timeZone);
  const currentAssets = buildCurrentAssetsMap(stats);

  // First-ever initialization: start clean baseline from current counts.
  if (!existingActivity || !existingActivity.baselineAssets || !existingActivity.baselineDate) {
    const activity = {
      owner: stats.owner,
      timezone: timeZone,
      updatedAt: nowIso,
      baselineDate: currentDate,
      baselineCapturedAt: nowIso,
      baselineAssets: currentAssets,
      lastAssets: currentAssets,
      today: {
        date: currentDate,
        totalDelta: 0,
        appsCount: 0,
        assetsCount: 0,
        events: [],
      },
      recentDays: [],
    };
    return { changed: true, activity };
  }

  const prevRecent = Array.isArray(existingActivity.recentDays)
    ? existingActivity.recentDays
    : [];

  let baselineDate = existingActivity.baselineDate;
  let baselineCapturedAt = existingActivity.baselineCapturedAt || nowIso;
  let baselineAssets = existingActivity.baselineAssets;
  let recentDays = prevRecent;

  // Rollover when the configured timezone enters a new calendar day.
  if (existingActivity.baselineDate !== currentDate) {
    const finishedDay = existingActivity.today?.date
      ? existingActivity.today
      : {
          date: existingActivity.baselineDate,
          totalDelta: 0,
          appsCount: 0,
          assetsCount: 0,
          events: [],
        };

    recentDays = [
      finishedDay,
      ...prevRecent.filter((day) => day.date !== finishedDay.date),
    ]
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, MAX_RECENT_DAYS);

    // Seed the new day's baseline from the last seen counts so overnight downloads are never dropped.
    baselineDate = currentDate;
    baselineCapturedAt = nowIso;
    baselineAssets = existingActivity.lastAssets || existingActivity.baselineAssets;
  }

  const today = computeActivityDay(currentDate, stats, baselineAssets);

  const prevComparable = JSON.stringify({
    timezone: existingActivity.timezone,
    baselineDate: existingActivity.baselineDate,
    baselineAssets: existingActivity.baselineAssets,
    lastAssets: existingActivity.lastAssets,
    today: existingActivity.today,
    recentDays: prevRecent,
  });

  const nextComparable = JSON.stringify({
    timezone: timeZone,
    baselineDate,
    baselineAssets,
    lastAssets: currentAssets,
    today,
    recentDays,
  });

  const changed = prevComparable !== nextComparable;

  return {
    changed,
    activity: {
      owner: stats.owner,
      timezone: timeZone,
      updatedAt: changed ? nowIso : existingActivity.updatedAt || nowIso,
      baselineDate,
      baselineCapturedAt,
      baselineAssets,
      lastAssets: currentAssets,
      today,
      recentDays,
    },
  };
}

function updateHistory(existingHistory, stats, todayUtc) {
  const prevSnapshots = Array.isArray(existingHistory?.snapshots)
    ? existingHistory.snapshots
    : [];

  const appsMap = {};
  for (const app of stats.apps) {
    appsMap[app.name] = app.totalDownloads;
  }

  const todayEntry = {
    date: todayUtc,
    totalDownloads: stats.totals.totalDownloads,
    totalApps: stats.totals.totalApps,
    totalReleases: stats.totals.totalReleases,
    apps: Object.fromEntries(
      Object.entries(appsMap).sort((a, b) => a[0].localeCompare(b[0]))
    ),
  };

  const nextSnapshots = prevSnapshots.filter((snap) => snap.date !== todayUtc);
  nextSnapshots.push(todayEntry);
  nextSnapshots.sort((a, b) => a.date.localeCompare(b.date));

  const prevComparable = JSON.stringify(prevSnapshots);
  const nextComparable = JSON.stringify(nextSnapshots);
  const changed = prevComparable !== nextComparable;

  return {
    changed,
    history: {
      owner: stats.owner,
      updatedAt: changed ? stats.generatedAt : existingHistory?.updatedAt || stats.generatedAt,
      snapshots: nextSnapshots,
    },
  };
}

async function main() {
  const startTime = Date.now();
  const config = readJson(CONFIG_PATH);
  if (!config || !config.owner) {
    throw new Error(`Invalid config.json at ${CONFIG_PATH}`);
  }

  const { token, source: tokenSource } = resolveToken();
  const matchers = buildExtensionMatchers(config.platformRules);
  const nowIso = new Date().toISOString();
  const todayUtc = nowIso.slice(0, 10);

  console.log(`[Release Pulse] Starting sync for "${config.owner}" (mode: ${config.mode}, auth: ${tokenSource})`);

  const candidateRepos = await fetchTargetRepositories(config, token);
  console.log(`[Release Pulse] Inspecting ${candidateRepos.length} candidate repositories...`);

  const fetchResults = await mapWithConcurrency(
    candidateRepos,
    CONCURRENCY,
    (repo) => fetchRepoReleases(repo, config, token, matchers)
  );

  const apps = [];
  let lastRateMeta = null;
  for (const result of fetchResults) {
    if (result.rateMeta) lastRateMeta = result.rateMeta;
    if (result.app) apps.push(result.app);
  }

  apps.sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    if (a.order !== null && b.order !== null && a.order !== b.order) {
      return a.order - b.order;
    }
    if (b.totalDownloads !== a.totalDownloads) {
      return b.totalDownloads - a.totalDownloads;
    }
    return new Date(b.latestReleaseDate) - new Date(a.latestReleaseDate);
  });

  const globalPlatformBreakdown = {};
  const globalExtensionBreakdown = {};
  let totalReleases = 0;
  let totalAssets = 0;
  let totalDownloads = 0;
  let totalSizeBytes = 0;

  for (const app of apps) {
    totalReleases += app.totalReleases;
    totalAssets += app.totalAssets;
    totalDownloads += app.totalDownloads;
    totalSizeBytes += app.totalSizeBytes;

    for (const [platform, count] of Object.entries(app.platformBreakdown)) {
      addPlatformCounts(globalPlatformBreakdown, platform, count);
    }

    for (const rel of app.releases) {
      for (const asset of rel.assets) {
        const key = asset.extension || '(no ext)';
        addPlatformCounts(globalExtensionBreakdown, key, asset.downloadCount);
      }
    }
  }

  const nextStats = {
    generatedAt: nowIso,
    siteTitle: config.siteTitle || 'Release Pulse',
    owner: config.owner,
    repoName: config.repoName || 'Release-Pulse',
    mode: config.mode || 'auto',
    totals: {
      totalDownloads,
      totalApps: apps.length,
      totalReleases,
      totalAssets,
      totalSizeBytes,
      platformBreakdown: sortObjectByValueDesc(globalPlatformBreakdown),
      extensionBreakdown: sortObjectByValueDesc(globalExtensionBreakdown),
    },
    apps,
  };

  const existingStats = readJson(STATS_PATH);
  const statsChanged = stripVolatileFields(existingStats) !== stripVolatileFields(nextStats);

  if (statsChanged) {
    writeJson(STATS_PATH, nextStats);
  } else {
    console.log('[Release Pulse] stats.json unchanged (preserving existing generatedAt).');
  }

  const effectiveStats = statsChanged ? nextStats : existingStats;
  const existingHistory = readJson(HISTORY_PATH);
  const { changed: historyChanged, history: nextHistory } = updateHistory(
    existingHistory,
    effectiveStats,
    todayUtc
  );

  if (historyChanged) {
    writeJson(HISTORY_PATH, nextHistory);
  } else {
    console.log(`[Release Pulse] history.json unchanged for ${todayUtc}.`);
  }

  const timeZone = config.timezone || 'UTC';
  const existingActivity = readJson(ACTIVITY_PATH);
  const { changed: activityChanged, activity: nextActivity } = updateDailyActivity(
    existingActivity,
    effectiveStats,
    timeZone,
    nowIso
  );

  if (activityChanged) {
    writeJson(ACTIVITY_PATH, nextActivity);
  } else {
    console.log(`[Release Pulse] daily-activity.json unchanged for ${nextActivity.today.date} (${timeZone}).`);
  }

  const elapsedSec = ((Date.now() - startTime) / 1000).toFixed(2);
  console.log('\n--- Sync Summary ---');
  console.log(`Apps with releases : ${apps.length}`);
  console.log(`Total releases     : ${totalReleases}`);
  console.log(`Total assets       : ${totalAssets}`);
  console.log(`Total downloads    : ${totalDownloads.toLocaleString('en-US')}`);
  console.log(`Today (${timeZone})       : +${nextActivity.today.totalDelta} (${nextActivity.today.assetsCount} asset(s) across ${nextActivity.today.appsCount} app(s))`);
  console.log(`Platforms          : ${JSON.stringify(nextStats.totals.platformBreakdown)}`);
  console.log(`History snapshots  : ${nextHistory.snapshots.length} (latest: ${todayUtc})`);
  console.log(`Files written      : stats=${statsChanged ? 'YES' : 'NO'}, history=${historyChanged ? 'YES' : 'NO'}, activity=${activityChanged ? 'YES' : 'NO'}`);
  if (lastRateMeta?.rateRemaining) {
    console.log(`API rate remaining : ${lastRateMeta.rateRemaining}/${lastRateMeta.rateLimit}`);
  }
  console.log(`Elapsed            : ${elapsedSec}s`);
}

main().catch((err) => {
  console.error(`[Release Pulse] ERROR: ${err.message}`);
  process.exit(1);
});
