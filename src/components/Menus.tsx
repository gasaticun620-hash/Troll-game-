import React, { useState } from 'react';
import {
  Award,
  Check,
  ChevronRight,
  Lock,
  Music,
  Play,
  RotateCcw,
  ShieldAlert,
  Skull,
  Trash2,
  Unlock,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ALL_LEVELS, TIER_ORDER, TIER_THEMES } from '../levels';
import { DifficultyTier, GameMode, LevelDef, SaveData } from '../types/game';

interface MainMenuProps {
  save: SaveData;
  onPlayContinue: () => void;
  onOpenLevelSelect: () => void;
  onToggleMode: () => void;
  onToggleSound: () => void;
  onToggleMusic: () => void;
  onResetProgress: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  save,
  onPlayContinue,
  onOpenLevelSelect,
  onToggleMode,
  onToggleSound,
  onToggleMusic,
  onResetProgress,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);
  const completedCount = Object.values(save.levels).filter(
    (l) => l.completed
  ).length;

  return (
    <div className="w-full h-full flex flex-col justify-between bg-[#131117] text-[#F5EFE6] overflow-y-auto">
      {/* Top Bar */}
      <header className="w-full max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-4">
        <span className="font-pixel text-xl font-bold tracking-wide text-[#F59E0B] whitespace-nowrap">
          EVIL LEVELS
        </span>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleSound}
            aria-label="Toggle sound effects"
            className="px-3 py-2 rounded-lg bg-[#1D1924] border border-[#312A3D] text-xs font-medium text-[#E2DCE8] hover:border-[#524A63] flex items-center gap-1.5 whitespace-nowrap"
          >
            {save.soundEnabled ? (
              <Volume2 className="w-4 h-4 text-[#10B981]" />
            ) : (
              <VolumeX className="w-4 h-4 text-[#7B728A]" />
            )}
            <span>SFX</span>
          </button>

          <button
            type="button"
            onClick={onToggleMusic}
            aria-label="Toggle music"
            className="px-3 py-2 rounded-lg bg-[#1D1924] border border-[#312A3D] text-xs font-medium text-[#E2DCE8] hover:border-[#524A63] flex items-center gap-1.5 whitespace-nowrap"
          >
            <Music
              className={`w-4 h-4 ${
                save.musicEnabled ? 'text-[#F59E0B]' : 'text-[#7B728A]'
              }`}
            />
            <span>Music</span>
          </button>
        </div>
      </header>

      {/* Center Hero */}
      <main className="w-full max-w-4xl mx-auto px-6 py-8 flex flex-col items-center text-center">
        {/* Minimalist Pixel Mascot & Trap Preview SVG */}
        <div className="mb-6 flex items-end gap-5">
          {/* Cute Hero */}
          <div className="w-12 h-14 bg-[#FFF7ED] border-4 border-[#1E1B24] relative shadow-lg">
            <div className="absolute top-1 left-0 right-0 h-2 bg-[#E11D48]" />
            <div className="absolute top-5 left-2 w-1.5 h-2.5 bg-[#1E1B24]" />
            <div className="absolute top-5 right-2 w-1.5 h-2.5 bg-[#1E1B24]" />
          </div>
          {/* Pixel Spikes */}
          <svg
            width="48"
            height="24"
            viewBox="0 0 48 24"
            className="pixelated"
            aria-hidden="true"
          >
            <polygon
              points="2,24 12,4 22,24"
              fill="#E11D48"
              stroke="#FFF1F2"
              strokeWidth="1.5"
            />
            <polygon
              points="26,24 36,4 46,24"
              fill="#E11D48"
              stroke="#FFF1F2"
              strokeWidth="1.5"
            />
          </svg>
          {/* Pixel Exit Door */}
          <div className="w-10 h-14 bg-[#F59E0B] border-4 border-[#292524] p-1 flex items-center justify-center">
            <div className="w-full h-full bg-[#18181B] relative">
              <div className="absolute right-1 top-1/2 w-1.5 h-1.5 bg-[#FBBF24]" />
            </div>
          </div>
        </div>

        <h1 className="font-pixel text-5xl sm:text-7xl font-bold tracking-tight text-[#F5EFE6] mb-3">
          EVIL LEVELS
        </h1>
        <p className="text-sm sm:text-base text-[#ACA3BA] max-w-lg mb-8">
          100 deceptive platformer stages packed with hidden spikes, vanishing
          bridges, runaway doors, and sudden gravity twists.
        </p>

        {/* Primary Actions */}
        <div className="flex flex-col sm:flex-row items-center gap-3 w-full max-w-md mb-8">
          <button
            type="button"
            onClick={onPlayContinue}
            className="w-full sm:flex-1 px-6 py-3.5 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white font-pixel text-xl tracking-wide flex items-center justify-center gap-2 transition-colors shadow-lg shadow-[#E11D48]/20 whitespace-nowrap"
          >
            <Play className="w-5 h-5 fill-current" />
            <span>
              {completedCount > 0 && save.unlockedLevel > 1
                ? `Play Level ${save.unlockedLevel}`
                : 'Play Now'}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenLevelSelect}
            className="w-full sm:w-auto px-6 py-3.5 rounded-xl bg-[#221D2B] hover:bg-[#2C2638] border border-[#3B334A] text-[#F5EFE6] font-pixel text-xl tracking-wide whitespace-nowrap transition-colors"
          >
            100 Levels
          </button>
        </div>

        {/* Mode Switch & Quiet Stats */}
        <div className="w-full max-w-xl border-t border-[#292334] pt-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <button
            type="button"
            onClick={onToggleMode}
            className="px-4 py-2 rounded-lg bg-[#1C1824] border border-[#322B3F] hover:border-[#F59E0B]/70 text-xs sm:text-sm flex items-center gap-2 transition-colors whitespace-nowrap"
          >
            <ShieldAlert
              className={`w-4 h-4 ${
                save.mode === 'CHALLENGE' ? 'text-[#FB7185]' : 'text-[#10B981]'
              }`}
            />
            <span>
              Mode:{' '}
              <strong className="text-[#F5EFE6]">
                {save.mode === 'CHALLENGE'
                  ? 'Challenge (5 Lives)'
                  : 'Normal (Unlimited)'}
              </strong>
            </span>
          </button>

          <div className="flex items-center gap-3 text-xs sm:text-sm text-[#9E95AD] font-mono-tabular">
            <span>{completedCount}/100 Cleared</span>
            <span aria-hidden="true">·</span>
            <span>{save.totalDeaths} Deaths</span>
          </div>
        </div>
      </main>

      {/* Subtle Footer with Reset Progress */}
      <footer className="w-full max-w-6xl mx-auto px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#7B728A]">
        <span>Controls: Arrows / A-D + Space · Mobile Touch Ready</span>

        {!confirmReset ? (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="hover:text-[#FB7185] flex items-center gap-1.5 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Reset Local Save</span>
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <span className="text-[#FDA4AF]">Erase all progress?</span>
            <button
              type="button"
              onClick={() => {
                onResetProgress();
                setConfirmReset(false);
              }}
              className="px-2.5 py-1 rounded bg-[#E11D48] text-white font-medium"
            >
              Confirm
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="px-2.5 py-1 rounded bg-[#272230] text-[#E2DCE8]"
            >
              Cancel
            </button>
          </div>
        )}
      </footer>
    </div>
  );
};

// ============================================================================
// LEVEL SELECT SCREEN (All 50 Levels grouped by 5 Difficulty Tiers)
// ============================================================================
interface LevelSelectProps {
  save: SaveData;
  onSelectLevel: (levelId: number) => void;
  onToggleUnlockAll: () => void;
  onBack: () => void;
}

export const LevelSelect: React.FC<LevelSelectProps> = ({
  save,
  onSelectLevel,
  onToggleUnlockAll,
  onBack,
}) => {
  const [activeTier, setActiveTier] = useState<DifficultyTier>('Beginner');
  const tierLevels = ALL_LEVELS.filter((l) => l.tier === activeTier);
  const theme = TIER_THEMES[activeTier];

  return (
    <div className="w-full h-full flex flex-col bg-[#131117] text-[#F5EFE6]">
      {/* Header */}
      <header className="shrink-0 w-full max-w-6xl mx-auto px-4 sm:px-6 py-4 border-b border-[#292334] flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="px-3 py-2 rounded-lg bg-[#221D2B] border border-[#352E42] text-sm font-medium hover:border-[#F59E0B] transition-colors whitespace-nowrap"
          >
            Back
          </button>
          <h2 className="font-pixel text-2xl sm:text-3xl font-bold">
            Select Level
          </h2>
        </div>

        <button
          type="button"
          onClick={onToggleUnlockAll}
          className={`px-3 py-2 rounded-lg border text-xs sm:text-sm font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap ${
            save.unlockAll
              ? 'bg-[#F59E0B]/15 border-[#F59E0B] text-[#FCD34D]'
              : 'bg-[#1D1924] border-[#322B3F] text-[#ACA3BA] hover:text-[#F5EFE6]'
          }`}
        >
          {save.unlockAll ? (
            <Unlock className="w-4 h-4" />
          ) : (
            <Lock className="w-4 h-4" />
          )}
          <span>{save.unlockAll ? 'All Unlocked' : 'Unlock All'}</span>
        </button>
      </header>

      {/* Difficulty Tier Segmented Tabs */}
      <div className="shrink-0 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-4 pb-2 overflow-x-auto">
        <div className="inline-flex items-center gap-1.5 p-1 bg-[#1B1722] rounded-xl border border-[#2C2637]">
          {TIER_ORDER.map((tier) => {
            const active = tier === activeTier;
            const tTheme = TIER_THEMES[tier];
            return (
              <button
                key={tier}
                type="button"
                onClick={() => setActiveTier(tier)}
                className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#2B2536] text-[#F5EFE6]'
                    : 'text-[#8C839B] hover:text-[#E2DCE8]'
                }`}
                style={
                  active ? { borderBottom: `2px solid ${tTheme.accent}` } : undefined
                }
              >
                {tier}
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-xs text-[#9E95AD]">
          {theme.range} · {theme.tier} difficulty
        </p>
      </div>

      {/* 10 Level Cards for Selected Tier */}
      <div className="flex-1 min-h-0 overflow-y-auto w-full max-w-6xl mx-auto px-4 sm:px-6 py-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {tierLevels.map((lvl) => {
            const prog = save.levels[lvl.id];
            const isUnlocked = save.unlockAll || lvl.id <= save.unlockedLevel;
            const completed = Boolean(prog?.completed);

            return (
              <button
                key={lvl.id}
                type="button"
                disabled={!isUnlocked}
                onClick={() => onSelectLevel(lvl.id)}
                className={`text-left p-4 rounded-xl border transition-all flex flex-col justify-between min-h-[124px] ${
                  isUnlocked
                    ? 'bg-[#1C1824] border-[#312A3E] hover:border-[#F59E0B] hover:-translate-y-0.5 cursor-pointer'
                    : 'bg-[#16131C] border-[#241F2E] opacity-55 cursor-not-allowed'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span
                      className="font-pixel text-lg font-bold"
                      style={{ color: isUnlocked ? theme.accent : '#6E667C' }}
                    >
                      #{lvl.id}
                    </span>
                    {completed ? (
                      <Check className="w-4 h-4 text-[#10B981]" />
                    ) : !isUnlocked ? (
                      <Lock className="w-4 h-4 text-[#6E667C]" />
                    ) : null}
                  </div>
                  <h3 className="font-pixel text-base text-[#F5EFE6] leading-snug">
                    {lvl.name}
                  </h3>
                  <p className="text-xs text-[#9E95AD] mt-1 line-clamp-2">
                    {lvl.subtitle}
                  </p>
                </div>

                <div className="mt-3 pt-2 border-t border-[#292334] text-[11px] font-mono-tabular text-[#8C839B] flex items-center justify-between">
                  {completed ? (
                    <>
                      <span>Best: {prog?.bestDeaths ?? 0} deaths</span>
                      <span>
                        {prog?.bestTimeMs
                          ? `${(prog.bestTimeMs / 1000).toFixed(1)}s`
                          : ''}
                      </span>
                    </>
                  ) : isUnlocked ? (
                    <span>Playable</span>
                  ) : (
                    <span>Locked</span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// OVERLAY MODALS: PAUSE, LEVEL COMPLETE, GAME OVER, VICTORY
// ============================================================================
interface PauseModalProps {
  level: LevelDef;
  soundEnabled: boolean;
  musicEnabled: boolean;
  mode: GameMode;
  onResume: () => void;
  onRestart: () => void;
  onToggleSound: () => void;
  onToggleMusic: () => void;
  onLevelSelect: () => void;
  onMainMenu: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  level,
  soundEnabled,
  musicEnabled,
  mode,
  onResume,
  onRestart,
  onToggleSound,
  onToggleMusic,
  onLevelSelect,
  onMainMenu,
}) => (
  <div className="fixed inset-0 z-40 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
    <div className="w-full max-w-sm rounded-2xl bg-[#1A1622] border-2 border-[#362E45] p-6 text-[#F5EFE6] shadow-2xl">
      <h2 className="font-pixel text-3xl font-bold text-center mb-1">Paused</h2>
      <p className="text-xs text-center text-[#9E95AD] mb-6">
        Level {level.id} · {level.name} · {mode === 'CHALLENGE' ? 'Challenge' : 'Normal'}
      </p>

      <div className="flex flex-col gap-2.5">
        <button
          type="button"
          onClick={onResume}
          className="w-full py-3 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white font-pixel text-lg transition-colors"
        >
          Resume
        </button>

        <button
          type="button"
          onClick={onRestart}
          className="w-full py-2.5 rounded-xl bg-[#252030] hover:bg-[#312A3F] border border-[#3B334A] text-sm font-medium flex items-center justify-center gap-2 transition-colors"
        >
          <RotateCcw className="w-4 h-4" />
          <span>Restart Level</span>
        </button>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onToggleSound}
            className="py-2.5 rounded-xl bg-[#252030] border border-[#3B334A] text-xs font-medium flex items-center justify-center gap-1.5"
          >
            {soundEnabled ? (
              <Volume2 className="w-4 h-4 text-[#10B981]" />
            ) : (
              <VolumeX className="w-4 h-4 text-[#7B728A]" />
            )}
            <span>SFX: {soundEnabled ? 'On' : 'Off'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleMusic}
            className="py-2.5 rounded-xl bg-[#252030] border border-[#3B334A] text-xs font-medium flex items-center justify-center gap-1.5"
          >
            <Music
              className={`w-4 h-4 ${
                musicEnabled ? 'text-[#F59E0B]' : 'text-[#7B728A]'
              }`}
            />
            <span>Music: {musicEnabled ? 'On' : 'Off'}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onLevelSelect}
          className="w-full py-2.5 rounded-xl bg-[#252030] hover:bg-[#312A3F] border border-[#3B334A] text-sm font-medium transition-colors"
        >
          Level Select
        </button>

        <button
          type="button"
          onClick={onMainMenu}
          className="w-full py-2.5 rounded-xl bg-transparent hover:bg-[#252030] text-xs text-[#9E95AD] hover:text-[#F5EFE6] transition-colors"
        >
          Main Menu
        </button>
      </div>
    </div>
  </div>
);

interface LevelCompleteModalProps {
  level: LevelDef;
  deaths: number;
  timeMs: number;
  hasNext: boolean;
  onNextLevel: () => void;
  onReplay: () => void;
  onLevelSelect: () => void;
}

export const LevelCompleteModal: React.FC<LevelCompleteModalProps> = ({
  level,
  deaths,
  timeMs,
  hasNext,
  onNextLevel,
  onReplay,
  onLevelSelect,
}) => (
  <div className="fixed inset-0 z-40 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
    <div className="w-full max-w-sm rounded-2xl bg-[#1A1622] border-2 border-[#10B981] p-6 text-[#F5EFE6] shadow-2xl text-center">
      <p className="text-xs text-[#10B981] font-medium mb-1">
        Level {level.id} Cleared
      </p>
      <h2 className="font-pixel text-3xl font-bold mb-4">{level.name}</h2>

      <div className="grid grid-cols-2 gap-3 mb-6 p-3 rounded-xl bg-[#131019] border border-[#2B2537] font-mono-tabular">
        <div>
          <div className="text-[11px] text-[#8C839B]">Deaths</div>
          <div className="text-xl font-bold text-[#FB7185]">{deaths}</div>
        </div>
        <div>
          <div className="text-[11px] text-[#8C839B]">Time</div>
          <div className="text-xl font-bold text-[#FCD34D]">
            {(timeMs / 1000).toFixed(1)}s
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-2.5">
        {hasNext && (
          <button
            type="button"
            onClick={onNextLevel}
            className="w-full py-3 rounded-xl bg-[#10B981] hover:bg-[#059669] text-[#0B1410] font-pixel text-xl font-bold flex items-center justify-center gap-1.5 transition-colors"
          >
            <span>Next Level</span>
            <ChevronRight className="w-5 h-5" />
          </button>
        )}

        <button
          type="button"
          onClick={onReplay}
          className="w-full py-2.5 rounded-xl bg-[#252030] hover:bg-[#312A3F] border border-[#3B334A] text-sm font-medium transition-colors"
        >
          Replay Level
        </button>

        <button
          type="button"
          onClick={onLevelSelect}
          className="w-full py-2.5 rounded-xl bg-transparent hover:bg-[#252030] text-xs text-[#9E95AD] hover:text-[#F5EFE6] transition-colors"
        >
          Level Select
        </button>
      </div>
    </div>
  </div>
);

interface GameOverModalProps {
  level: LevelDef;
  onRetry: () => void;
  onSwitchNormal: () => void;
  onMainMenu: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  level,
  onRetry,
  onSwitchNormal,
  onMainMenu,
}) => (
  <div className="fixed inset-0 z-40 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
    <div className="w-full max-w-sm rounded-2xl bg-[#1A1622] border-2 border-[#E11D48] p-6 text-[#F5EFE6] shadow-2xl text-center">
      <div className="w-12 h-12 mx-auto mb-3 rounded-xl bg-[#E11D48]/15 flex items-center justify-center">
        <Skull className="w-7 h-7 text-[#E11D48]" />
      </div>
      <h2 className="font-pixel text-3xl font-bold text-[#FB7185] mb-1">
        Game Over
      </h2>
      <p className="text-xs text-[#ACA3BA] mb-6">
        Out of lives on Level {level.id} ({level.name}). The traps send their
        regards.
      </p>

      <div className="flex flex-col gap-2.5">
        <button
          type="button"
          onClick={onRetry}
          className="w-full py-3 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white font-pixel text-xl transition-colors"
        >
          Try Again (5 Lives)
        </button>

        <button
          type="button"
          onClick={onSwitchNormal}
          className="w-full py-2.5 rounded-xl bg-[#252030] hover:bg-[#312A3F] border border-[#3B334A] text-sm font-medium transition-colors"
        >
          Switch to Unlimited Lives
        </button>

        <button
          type="button"
          onClick={onMainMenu}
          className="w-full py-2.5 rounded-xl bg-transparent hover:bg-[#252030] text-xs text-[#9E95AD] hover:text-[#F5EFE6] transition-colors"
        >
          Main Menu
        </button>
      </div>
    </div>
  </div>
);

interface VictoryModalProps {
  totalDeaths: number;
  totalTimeMs: number;
  onLevelSelect: () => void;
  onMainMenu: () => void;
}

export const VictoryModal: React.FC<VictoryModalProps> = ({
  totalDeaths,
  totalTimeMs,
  onLevelSelect,
  onMainMenu,
}) => (
  <div className="fixed inset-0 z-40 bg-black/85 backdrop-blur-xs flex items-center justify-center p-4">
    <div className="w-full max-w-md rounded-2xl bg-[#1A1622] border-2 border-[#F59E0B] p-7 text-[#F5EFE6] shadow-2xl text-center">
      <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-[#F59E0B]/15 flex items-center justify-center">
        <Award className="w-8 h-8 text-[#FBBF24]" />
      </div>
      <p className="text-xs text-[#FCD34D] font-medium mb-1">
        All 100 Evil Levels Conquered
      </p>
      <h2 className="font-pixel text-4xl font-bold mb-2">VICTORY!</h2>
      <p className="text-sm text-[#ACA3BA] mb-6">
        You survived hidden spikes, vanishing bridges, runaway doors, and the
        Troll King&apos;s Throne.
      </p>

      <div className="grid grid-cols-2 gap-3 mb-6 p-3.5 rounded-xl bg-[#131019] border border-[#2B2537] font-mono-tabular">
        <div>
          <div className="text-[11px] text-[#8C839B]">Total Deaths</div>
          <div className="text-xl font-bold text-[#FB7185]">{totalDeaths}</div>
        </div>
        <div>
          <div className="text-[11px] text-[#8C839B]">Total Time</div>
          <div className="text-xl font-bold text-[#FCD34D]">
            {(totalTimeMs / 1000).toFixed(1)}s
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-2.5">
        <button
          type="button"
          onClick={onLevelSelect}
          className="w-full py-3 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-[#131117] font-pixel text-xl font-bold transition-colors"
        >
          Replay Any Level
        </button>
        <button
          type="button"
          onClick={onMainMenu}
          className="w-full py-2.5 rounded-xl bg-[#252030] hover:bg-[#312A3F] border border-[#3B334A] text-sm font-medium transition-colors"
        >
          Main Menu
        </button>
      </div>
    </div>
  </div>
);
