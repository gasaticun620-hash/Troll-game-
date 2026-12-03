import { GameMode, SaveData } from '../types/game';

export const TOTAL_LEVELS = 100;
const STORAGE_KEY = 'evil_levels_save_v2';
const LEGACY_STORAGE_KEY = 'evil_levels_save_v1';

const DEFAULT_SAVE: SaveData = {
  unlockedLevel: 1,
  unlockAll: false,
  totalDeaths: 0,
  totalTimeMs: 0,
  mode: 'NORMAL',
  soundEnabled: true,
  musicEnabled: true,
  levels: {},
};

export function loadSaveData(): SaveData {
  try {
    const raw =
      localStorage.getItem(STORAGE_KEY) ??
      localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SAVE, levels: {} };
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      unlockedLevel: Math.max(
        1,
        Math.min(TOTAL_LEVELS, parsed.unlockedLevel ?? 1)
      ),
      unlockAll: Boolean(parsed.unlockAll),
      totalDeaths: parsed.totalDeaths ?? 0,
      totalTimeMs: parsed.totalTimeMs ?? 0,
      mode: parsed.mode === 'CHALLENGE' ? 'CHALLENGE' : 'NORMAL',
      soundEnabled: parsed.soundEnabled ?? true,
      musicEnabled: parsed.musicEnabled ?? true,
      levels: parsed.levels ?? {},
    };
  } catch {
    return { ...DEFAULT_SAVE, levels: {} };
  }
}

export function persistSaveData(data: SaveData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota/private mode errors
  }
}

export function resetSaveData(): SaveData {
  const fresh: SaveData = { ...DEFAULT_SAVE, levels: {} };
  persistSaveData(fresh);
  return fresh;
}

export function recordLevelCompletion(
  save: SaveData,
  levelId: number,
  deathsInAttempt: number,
  timeMs: number
): SaveData {
  const prev = save.levels[levelId] ?? {
    completed: false,
    bestDeaths: null,
    bestTimeMs: null,
  };

  const nextBestDeaths =
    prev.bestDeaths === null
      ? deathsInAttempt
      : Math.min(prev.bestDeaths, deathsInAttempt);

  const nextBestTime =
    prev.bestTimeMs === null ? timeMs : Math.min(prev.bestTimeMs, timeMs);

  const nextUnlocked = Math.min(
    TOTAL_LEVELS,
    Math.max(save.unlockedLevel, levelId + 1)
  );

  const updated: SaveData = {
    ...save,
    unlockedLevel: nextUnlocked,
    totalTimeMs: save.totalTimeMs + timeMs,
    levels: {
      ...save.levels,
      [levelId]: {
        completed: true,
        bestDeaths: nextBestDeaths,
        bestTimeMs: nextBestTime,
      },
    },
  };
  persistSaveData(updated);
  return updated;
}

export function updateSaveSettings(
  save: SaveData,
  patch: Partial<
    Pick<
      SaveData,
      'soundEnabled' | 'musicEnabled' | 'unlockAll' | 'mode' | 'totalDeaths'
    >
  >
): SaveData {
  const updated: SaveData = { ...save, ...patch };
  persistSaveData(updated);
  return updated;
}

export function getModeLabel(mode: GameMode): string {
  return mode === 'CHALLENGE' ? 'Challenge (5 Lives)' : 'Normal (Unlimited)';
}
