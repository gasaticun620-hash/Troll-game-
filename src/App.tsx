import { useCallback, useEffect, useState } from 'react';
import { soundEngine } from './audio/soundEngine';
import { GameCanvas } from './components/GameCanvas';
import {
  GameOverModal,
  LevelCompleteModal,
  LevelSelect,
  MainMenu,
  PauseModal,
  VictoryModal,
} from './components/Menus';
import { getLevelById } from './levels';
import {
  TOTAL_LEVELS,
  loadSaveData,
  recordLevelCompletion,
  resetSaveData,
  updateSaveSettings,
} from './storage/saveSystem';
import { GameScreen, SaveData } from './types/game';

export default function App() {
  const [save, setSave] = useState<SaveData>(() => loadSaveData());
  const [screen, setScreen] = useState<GameScreen>('MAIN_MENU');
  const [currentLevelId, setCurrentLevelId] = useState<number>(() =>
    loadSaveData().unlockedLevel
  );
  const [restartNonce, setRestartNonce] = useState(0);
  const [lastClearStats, setLastClearStats] = useState({
    deaths: 0,
    timeMs: 0,
  });

  // Sync audio engine settings with save data
  useEffect(() => {
    soundEngine.setSoundEnabled(save.soundEnabled);
    soundEngine.setMusicEnabled(save.musicEnabled);
  }, [save.soundEnabled, save.musicEnabled]);

  // Manage background music playback based on screen
  useEffect(() => {
    if (screen === 'PLAYING') {
      soundEngine.startMusic();
    } else if (screen === 'MAIN_MENU' || screen === 'LEVEL_SELECT') {
      soundEngine.pauseMusic();
    }
  }, [screen]);

  // Quick keyboard continue/retry on end-of-level modals
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (screen === 'LEVEL_COMPLETE' && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        if (currentLevelId < TOTAL_LEVELS) {
          soundEngine.playClick();
          setCurrentLevelId((id) => Math.min(TOTAL_LEVELS, id + 1));
          setRestartNonce((n) => n + 1);
          setScreen('PLAYING');
        }
      } else if (screen === 'GAME_OVER' && (e.code === 'Enter' || e.code === 'KeyR')) {
        e.preventDefault();
        soundEngine.playClick();
        setRestartNonce((n) => n + 1);
        setScreen('PLAYING');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen, currentLevelId]);

  const startLevel = useCallback((levelId: number) => {
    soundEngine.unlock();
    soundEngine.playClick();
    setCurrentLevelId(levelId);
    setRestartNonce((n) => n + 1);
    setScreen('PLAYING');
  }, []);

  const handleToggleSound = useCallback(() => {
    soundEngine.unlock();
    setSave((prev) =>
      updateSaveSettings(prev, { soundEnabled: !prev.soundEnabled })
    );
  }, []);

  const handleToggleMusic = useCallback(() => {
    soundEngine.unlock();
    setSave((prev) =>
      updateSaveSettings(prev, { musicEnabled: !prev.musicEnabled })
    );
  }, []);

  const handleToggleMode = useCallback(() => {
    soundEngine.unlock();
    soundEngine.playClick();
    setSave((prev) =>
      updateSaveSettings(prev, {
        mode: prev.mode === 'NORMAL' ? 'CHALLENGE' : 'NORMAL',
      })
    );
  }, []);

  const handleToggleUnlockAll = useCallback(() => {
    soundEngine.unlock();
    soundEngine.playClick();
    setSave((prev) =>
      updateSaveSettings(prev, { unlockAll: !prev.unlockAll })
    );
  }, []);

  const handleResetProgress = useCallback(() => {
    soundEngine.playClick();
    const fresh = resetSaveData();
    setSave(fresh);
    setCurrentLevelId(1);
  }, []);

  const handleDeathRecorded = useCallback(() => {
    setSave((prev) =>
      updateSaveSettings(prev, { totalDeaths: prev.totalDeaths + 1 })
    );
  }, []);

  const handleLevelComplete = useCallback(
    (deathsInAttempt: number, timeMs: number) => {
      setLastClearStats({ deaths: deathsInAttempt, timeMs });
      setSave((prev) =>
        recordLevelCompletion(prev, currentLevelId, deathsInAttempt, timeMs)
      );
      if (currentLevelId >= TOTAL_LEVELS) {
        setScreen('VICTORY');
      } else {
        setScreen('LEVEL_COMPLETE');
      }
    },
    [currentLevelId]
  );

  const handleGameOver = useCallback(() => {
    setScreen('GAME_OVER');
  }, []);

  const handleRestartLevel = useCallback(() => {
    soundEngine.playClick();
    setRestartNonce((n) => n + 1);
    setScreen('PLAYING');
  }, []);

  const handlePauseToggle = useCallback(() => {
    setScreen((prev) => {
      if (prev === 'PLAYING') return 'PAUSED';
      if (prev === 'PAUSED') return 'PLAYING';
      return prev;
    });
  }, []);

  const activeLevel = getLevelById(currentLevelId);

  return (
    <div className="w-full h-full bg-[#131117] overflow-hidden">
      {screen === 'MAIN_MENU' && (
        <MainMenu
          save={save}
          onPlayContinue={() => startLevel(save.unlockedLevel)}
          onOpenLevelSelect={() => {
            soundEngine.unlock();
            soundEngine.playClick();
            setScreen('LEVEL_SELECT');
          }}
          onToggleMode={handleToggleMode}
          onToggleSound={handleToggleSound}
          onToggleMusic={handleToggleMusic}
          onResetProgress={handleResetProgress}
        />
      )}

      {screen === 'LEVEL_SELECT' && (
        <LevelSelect
          save={save}
          onSelectLevel={(id) => startLevel(id)}
          onToggleUnlockAll={handleToggleUnlockAll}
          onBack={() => {
            soundEngine.playClick();
            setScreen('MAIN_MENU');
          }}
        />
      )}

      {(screen === 'PLAYING' ||
        screen === 'PAUSED' ||
        screen === 'LEVEL_COMPLETE' ||
        screen === 'GAME_OVER' ||
        screen === 'VICTORY') && (
        <GameCanvas
          level={activeLevel}
          mode={save.mode}
          paused={screen !== 'PLAYING'}
          totalDeaths={save.totalDeaths}
          soundEnabled={save.soundEnabled}
          restartNonce={restartNonce}
          onToggleSound={handleToggleSound}
          onPause={handlePauseToggle}
          onRestartRequested={handleRestartLevel}
          onDeathRecorded={handleDeathRecorded}
          onLevelComplete={handleLevelComplete}
          onGameOver={handleGameOver}
        />
      )}

      {screen === 'PAUSED' && (
        <PauseModal
          level={activeLevel}
          soundEnabled={save.soundEnabled}
          musicEnabled={save.musicEnabled}
          mode={save.mode}
          onResume={() => {
            soundEngine.playClick();
            setScreen('PLAYING');
          }}
          onRestart={handleRestartLevel}
          onToggleSound={handleToggleSound}
          onToggleMusic={handleToggleMusic}
          onLevelSelect={() => {
            soundEngine.playClick();
            setScreen('LEVEL_SELECT');
          }}
          onMainMenu={() => {
            soundEngine.playClick();
            setScreen('MAIN_MENU');
          }}
        />
      )}

      {screen === 'LEVEL_COMPLETE' && (
        <LevelCompleteModal
          level={activeLevel}
          deaths={lastClearStats.deaths}
          timeMs={lastClearStats.timeMs}
          hasNext={currentLevelId < TOTAL_LEVELS}
          onNextLevel={() => startLevel(Math.min(TOTAL_LEVELS, currentLevelId + 1))}
          onReplay={handleRestartLevel}
          onLevelSelect={() => {
            soundEngine.playClick();
            setScreen('LEVEL_SELECT');
          }}
        />
      )}

      {screen === 'GAME_OVER' && (
        <GameOverModal
          level={activeLevel}
          onRetry={handleRestartLevel}
          onSwitchNormal={() => {
            setSave((prev) => updateSaveSettings(prev, { mode: 'NORMAL' }));
            handleRestartLevel();
          }}
          onMainMenu={() => {
            soundEngine.playClick();
            setScreen('MAIN_MENU');
          }}
        />
      )}

      {screen === 'VICTORY' && (
        <VictoryModal
          totalDeaths={save.totalDeaths}
          totalTimeMs={save.totalTimeMs}
          onLevelSelect={() => {
            soundEngine.playClick();
            setScreen('LEVEL_SELECT');
          }}
          onMainMenu={() => {
            soundEngine.playClick();
            setScreen('MAIN_MENU');
          }}
        />
      )}
    </div>
  );
}
