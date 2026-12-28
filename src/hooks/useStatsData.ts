import { useCallback, useEffect, useState } from 'react';
import type { DailyActivityData, HistoryData, StatsData } from '../types/stats';

interface UseStatsDataResult {
  stats: StatsData | null;
  history: HistoryData | null;
  activity: DailyActivityData | null;
  loading: boolean;
  error: string | null;
  reload: () => void;
}

export function useStatsData(): UseStatsDataResult {
  const [stats, setStats] = useState<StatsData | null>(null);
  const [history, setHistory] = useState<HistoryData | null>(null);
  const [activity, setActivity] = useState<DailyActivityData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const reload = useCallback(() => {
    setAttempt((n) => n + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const base = import.meta.env.BASE_URL;
    const cacheBust = `?v=${Date.now()}`;

    async function load() {
      setLoading(true);
      setError(null);

      try {
        const [statsRes, historyRes, activityRes] = await Promise.all([
          fetch(`${base}data/stats.json${cacheBust}`, { signal: controller.signal }),
          fetch(`${base}data/history.json${cacheBust}`, { signal: controller.signal }),
          fetch(`${base}data/daily-activity.json${cacheBust}`, {
            signal: controller.signal,
          }),
        ]);

        if (!statsRes.ok) {
          throw new Error(`Failed to load stats.json (HTTP ${statsRes.status})`);
        }

        const statsJson = (await statsRes.json()) as StatsData;
        const historyJson = historyRes.ok
          ? ((await historyRes.json()) as HistoryData)
          : null;
        const activityJson = activityRes.ok
          ? ((await activityRes.json()) as DailyActivityData)
          : null;

        setStats(statsJson);
        setHistory(historyJson);
        setActivity(activityJson);
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        setError((err as Error).message || 'Unable to load analytics data.');
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void load();
    return () => controller.abort();
  }, [attempt]);

  return { stats, history, activity, loading, error, reload };
}
