import { DEFAULT_SETTINGS, GameSettings, PlayerStats, RaceResults } from '../types/game';

const SETTINGS_KEY = 'mathspace_racing_settings_v1';
const STATS_KEY = 'mathspace_racing_stats_v1';

const DEFAULT_STATS: PlayerStats = {
  totalRaces: 0,
  bestScore: 0,
  highestSpeed: 0,
  totalCorrect: 0,
  totalIncorrect: 0,
  bestStreak: 0,
  totalDistanceKm: 0,
};

export function loadSettings(): GameSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return { ...DEFAULT_SETTINGS, ...parsed };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota or private mode failures
  }
}

export function loadStats(): PlayerStats {
  try {
    const raw = window.localStorage.getItem(STATS_KEY);
    if (!raw) return { ...DEFAULT_STATS };
    const parsed = JSON.parse(raw) as Partial<PlayerStats>;
    return { ...DEFAULT_STATS, ...parsed };
  } catch {
    return { ...DEFAULT_STATS };
  }
}

export function recordRaceStats(results: RaceResults): { stats: PlayerStats; isNewBestScore: boolean } {
  const prev = loadStats();
  const isNewBestScore = results.finalScore > prev.bestScore && results.finalScore > 0;
  const updated: PlayerStats = {
    totalRaces: prev.totalRaces + 1,
    bestScore: Math.max(prev.bestScore, results.finalScore),
    highestSpeed: Math.max(prev.highestSpeed, Math.round(results.maxSpeed)),
    totalCorrect: prev.totalCorrect + results.correctAnswers,
    totalIncorrect: prev.totalIncorrect + results.incorrectAnswers,
    bestStreak: Math.max(prev.bestStreak, results.bestStreak),
    totalDistanceKm: Number((prev.totalDistanceKm + results.distanceMeters / 1000).toFixed(2)),
  };
  try {
    window.localStorage.setItem(STATS_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage failures
  }
  return { stats: updated, isNewBestScore };
}

export function clearStats(): PlayerStats {
  try {
    window.localStorage.removeItem(STATS_KEY);
  } catch {
    // Ignore
  }
  return { ...DEFAULT_STATS };
}
