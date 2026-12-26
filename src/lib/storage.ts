export interface SavedStats {
  totalPresses: number;
  longestHoldMs: number;
  bestSprintCount: number;
  bestPrecisionDeltaMs: number | null;
  bestPrecisionStreak: number;
  muted: boolean;
}

const STORAGE_KEY = 'green-press-stats-v1';

const DEFAULT_STATS: SavedStats = {
  totalPresses: 0,
  longestHoldMs: 0,
  bestSprintCount: 0,
  bestPrecisionDeltaMs: null,
  bestPrecisionStreak: 0,
  muted: false,
};

export function loadStats(): SavedStats {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {...DEFAULT_STATS};
    const parsed = JSON.parse(raw) as Partial<SavedStats>;
    return {
      totalPresses: typeof parsed.totalPresses === 'number' && Number.isFinite(parsed.totalPresses) ? Math.max(0, Math.floor(parsed.totalPresses)) : 0,
      longestHoldMs: typeof parsed.longestHoldMs === 'number' && Number.isFinite(parsed.longestHoldMs) ? Math.max(0, parsed.longestHoldMs) : 0,
      bestSprintCount: typeof parsed.bestSprintCount === 'number' && Number.isFinite(parsed.bestSprintCount) ? Math.max(0, Math.floor(parsed.bestSprintCount)) : 0,
      bestPrecisionDeltaMs: typeof parsed.bestPrecisionDeltaMs === 'number' && Number.isFinite(parsed.bestPrecisionDeltaMs) ? Math.max(0, parsed.bestPrecisionDeltaMs) : null,
      bestPrecisionStreak: typeof parsed.bestPrecisionStreak === 'number' && Number.isFinite(parsed.bestPrecisionStreak) ? Math.max(0, Math.floor(parsed.bestPrecisionStreak)) : 0,
      muted: Boolean(parsed.muted),
    };
  } catch {
    return {...DEFAULT_STATS};
  }
}

export function saveStats(stats: SavedStats): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}
