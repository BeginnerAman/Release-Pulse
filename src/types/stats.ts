export interface ReleaseAsset {
  id: number;
  name: string;
  platform: string;
  extension: string;
  sizeBytes: number;
  downloadCount: number;
  sharePercent: number;
  contentType: string;
  downloadUrl: string;
  createdAt: string;
  updatedAt: string;
}

export interface ReleaseEntry {
  id: number;
  tagName: string;
  name: string;
  publishedAt: string;
  createdAt: string;
  prerelease: boolean;
  draft: boolean;
  htmlUrl: string;
  totalDownloads: number;
  assetCount: number;
  totalSizeBytes: number;
  platformBreakdown: Record<string, number>;
  assets: ReleaseAsset[];
}

export interface AppStats {
  name: string;
  fullName: string;
  displayName: string;
  description: string;
  url: string;
  homepage: string | null;
  language: string | null;
  topics: string[];
  stars: number;
  forks: number;
  openIssues: number;
  isPrivate: boolean;
  category: string | null;
  icon: string | null;
  pinned: boolean;
  order: number | null;
  pushedAt: string;
  latestVersion: string;
  latestReleaseName: string;
  latestReleaseDate: string;
  latestReleaseUrl: string;
  latestReleaseDownloads: number;
  totalReleases: number;
  totalAssets: number;
  totalSizeBytes: number;
  totalDownloads: number;
  platformBreakdown: Record<string, number>;
  releases: ReleaseEntry[];
}

export interface StatsTotals {
  totalDownloads: number;
  totalApps: number;
  totalReleases: number;
  totalAssets: number;
  totalSizeBytes: number;
  platformBreakdown: Record<string, number>;
  extensionBreakdown: Record<string, number>;
}

export interface StatsData {
  generatedAt: string;
  siteTitle: string;
  owner: string;
  repoName: string;
  mode: string;
  totals: StatsTotals;
  apps: AppStats[];
}

export interface HistorySnapshot {
  date: string;
  totalDownloads: number;
  totalApps: number;
  totalReleases: number;
  apps: Record<string, number>;
}

export interface HistoryData {
  owner: string;
  updatedAt: string;
  snapshots: HistorySnapshot[];
}

export interface DeltaSummary {
  hasHistory: boolean;
  snapshotCount: number;
  delta24h: number | null;
  delta7d: number | null;
}

export interface ActivityEvent {
  assetId: number;
  app: string;
  displayName: string;
  tagName: string;
  assetName: string;
  platform: string;
  extension: string;
  delta: number;
  currentCount: number;
  downloadUrl: string;
  releaseUrl: string;
}

export interface DailyActivityDay {
  date: string;
  totalDelta: number;
  appsCount: number;
  assetsCount: number;
  events: ActivityEvent[];
}

export interface DailyActivityData {
  owner: string;
  timezone: string;
  updatedAt: string;
  baselineDate: string;
  baselineCapturedAt: string;
  today: DailyActivityDay;
  recentDays: DailyActivityDay[];
}
