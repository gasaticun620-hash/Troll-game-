import React, { useEffect, useRef, useState } from 'react';
import {
  Gamepad2,
  Heart,
  KeyRound,
  Pause,
  RotateCcw,
  Skull,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { GameEngine, VIEWPORT_H, VIEWPORT_W } from '../engine/gameEngine';
import { TIER_THEMES } from '../levels';
import { GameMode, HudSnapshot, InputState, LevelDef } from '../types/game';
import { MobileControls } from './MobileControls';

interface GameCanvasProps {
  level: LevelDef;
  mode: GameMode;
  paused: boolean;
  totalDeaths: number;
  soundEnabled: boolean;
  restartNonce: number;
  onToggleSound: () => void;
  onPause: () => void;
  onRestartRequested: () => void;
  onDeathRecorded: () => void;
  onLevelComplete: (deathsInAttempt: number, timeMs: number) => void;
  onGameOver: () => void;
}

export const GameCanvas: React.FC<GameCanvasProps> = ({
  level,
  mode,
  paused,
  totalDeaths,
  soundEnabled,
  restartNonce,
  onToggleSound,
  onPause,
  onRestartRequested,
  onDeathRecorded,
  onLevelComplete,
  onGameOver,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const keyInputRef = useRef({ left: false, right: false, jump: false });
  const touchInputRef = useRef({ left: false, right: false, jump: false });
  const prevJumpRef = useRef(false);

  const [showTouchControls, setShowTouchControls] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      'ontouchstart' in window ||
      navigator.maxTouchPoints > 0 ||
      window.innerWidth < 900
    );
  });

  const [hud, setHud] = useState<HudSnapshot>({
    levelId: level.id,
    levelName: level.name,
    tier: level.tier,
    levelDeaths: 0,
    totalDeaths,
    elapsedMs: 0,
    livesRemaining: mode === 'CHALLENGE' ? 5 : 999,
    mode,
    hasKey: false,
    needsKey: Boolean(level.door.requiresKey),
    checkpointReached: false,
    gravityInverted: (level.initialGravity ?? 1) === -1,
    controlsReversed: Boolean(level.initialReverseControls),
    trollToast: level.hint ?? null,
  });

  // Store latest callbacks in refs to avoid recreating engine on callback prop identity changes
  const cbRef = useRef({ onDeathRecorded, onLevelComplete, onGameOver });
  cbRef.current = { onDeathRecorded, onLevelComplete, onGameOver };

  // Initialize engine when level or restartNonce changes
  useEffect(() => {
    const engine = new GameEngine(level, mode, totalDeaths, {
      onLevelComplete: (deaths, timeMs) =>
        cbRef.current.onLevelComplete(deaths, timeMs),
      onDeathRecorded: () => cbRef.current.onDeathRecorded(),
      onGameOver: () => cbRef.current.onGameOver(),
      onHudUpdate: (snapshot) => setHud(snapshot),
    });
    engineRef.current = engine;
    keyInputRef.current = { left: false, right: false, jump: false };
    touchInputRef.current = { left: false, right: false, jump: false };
    prevJumpRef.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [level.id, restartNonce]);

  useEffect(() => {
    engineRef.current?.setMode(mode);
  }, [mode]);

  // Keyboard handlers
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        keyInputRef.current.left = true;
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        keyInputRef.current.right = true;
      } else if (
        e.code === 'Space' ||
        e.code === 'ArrowUp' ||
        e.code === 'KeyW'
      ) {
        if (e.code === 'Space' || e.code === 'ArrowUp') {
          e.preventDefault();
        }
        keyInputRef.current.jump = true;
      } else if (e.code === 'KeyR' && !paused) {
        onRestartRequested();
      } else if (e.code === 'Escape' || e.code === 'KeyP') {
        onPause();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        keyInputRef.current.left = false;
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        keyInputRef.current.right = false;
      } else if (
        e.code === 'Space' ||
        e.code === 'ArrowUp' ||
        e.code === 'KeyW'
      ) {
        keyInputRef.current.jump = false;
      }
    };

    const handleBlur = () => {
      keyInputRef.current = { left: false, right: false, jump: false };
      touchInputRef.current = { left: false, right: false, jump: false };
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, [paused, onPause, onRestartRequested]);

  // Main animation loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const frame = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;

      const engine = engineRef.current;
      const canvas = canvasRef.current;
      if (engine && canvas) {
        if (!paused) {
          const jumpHeld =
            keyInputRef.current.jump || touchInputRef.current.jump;
          const input: InputState = {
            left: keyInputRef.current.left || touchInputRef.current.left,
            right: keyInputRef.current.right || touchInputRef.current.right,
            jump: jumpHeld,
            jumpJustPressed: jumpHeld && !prevJumpRef.current,
          };
          prevJumpRef.current = jumpHeld;
          engine.update(dt, input);
        }

        const ctx = canvas.getContext('2d');
        if (ctx) {
          engine.render(ctx);
        }
      }
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [paused]);

  const theme = TIER_THEMES[hud.tier];
  const seconds = (hud.elapsedMs / 1000).toFixed(1);

  return (
    <div className="relative w-full h-full flex flex-col bg-[#131117] overflow-hidden">
      {/* Compact Unobtrusive Top HUD */}
      <header className="w-full shrink-0 px-3 sm:px-5 py-2 bg-[#1A1721] border-b border-[#2D2738] flex items-center justify-between gap-3">
        {/* Level Title & Tier */}
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className="font-pixel text-sm sm:text-base font-bold whitespace-nowrap"
            style={{ color: theme.accent }}
          >
            LVL {hud.levelId}/100
          </span>
          <span className="text-[#4B445C]" aria-hidden="true">
            ·
          </span>
          <span className="font-pixel text-sm sm:text-base text-[#F5EFE6] truncate">
            {hud.levelName}
          </span>
          <span className="hidden md:inline text-xs text-[#9E95AD] whitespace-nowrap">
            / {hud.tier}
          </span>
        </div>

        {/* Live Metrics & Action Buttons */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {hud.needsKey && (
            <div
              className={`flex items-center gap-1 text-xs font-pixel ${
                hud.hasKey ? 'text-[#FBBF24]' : 'text-[#7B728A]'
              }`}
              title={hud.hasKey ? 'Key collected' : 'Find key'}
            >
              <KeyRound className="w-4 h-4" />
              <span className="hidden sm:inline">
                {hud.hasKey ? 'Key' : 'Locked'}
              </span>
            </div>
          )}

          {hud.mode === 'CHALLENGE' && (
            <div
              className="flex items-center gap-1 text-xs sm:text-sm font-mono-tabular text-[#FB7185]"
              title="Lives remaining"
            >
              <Heart className="w-4 h-4 fill-current" />
              <span>{hud.livesRemaining}</span>
            </div>
          )}

          <div
            className="flex items-center gap-1 text-xs sm:text-sm font-mono-tabular text-[#E2DCE8]"
            title="Deaths on this level"
          >
            <Skull className="w-4 h-4 text-[#F43F5E]" />
            <span>{hud.levelDeaths}</span>
          </div>

          <span className="hidden sm:inline text-xs font-mono-tabular text-[#9E95AD]">
            {seconds}s
          </span>

          <button
            type="button"
            onClick={() => setShowTouchControls((prev) => !prev)}
            title="Toggle on-screen touch controls"
            aria-label="Toggle touch controls"
            className={`w-11 h-11 sm:w-10 sm:h-10 rounded-lg border flex items-center justify-center transition-colors ${
              showTouchControls
                ? 'bg-[#2B2536] border-[#F59E0B]/60 text-[#FCD34D]'
                : 'bg-[#221E2B] border-[#352F42] text-[#9E95AD] hover:text-[#F5EFE6]'
            }`}
          >
            <Gamepad2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            title={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
            aria-label={soundEnabled ? 'Mute sound' : 'Unmute sound'}
            className="w-11 h-11 sm:w-10 sm:h-10 rounded-lg bg-[#221E2B] border border-[#352F42] text-[#E2DCE8] hover:border-[#524A63] flex items-center justify-center transition-colors"
          >
            {soundEnabled ? (
              <Volume2 className="w-4 h-4" />
            ) : (
              <VolumeX className="w-4 h-4 text-[#7B728A]" />
            )}
          </button>

          <button
            type="button"
            onClick={onRestartRequested}
            title="Restart level (R)"
            aria-label="Restart level"
            className="w-11 h-11 sm:w-10 sm:h-10 rounded-lg bg-[#221E2B] border border-[#352F42] text-[#E2DCE8] hover:border-[#F43F5E] flex items-center justify-center transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onPause}
            title="Pause (Esc / P)"
            aria-label="Pause game"
            className="w-11 h-11 sm:w-10 sm:h-10 rounded-lg bg-[#221E2B] border border-[#352F42] text-[#E2DCE8] hover:border-[#F59E0B] flex items-center justify-center transition-colors"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Responsive Canvas Viewport */}
      <div className="flex-1 min-h-0 w-full flex items-center justify-center p-2 sm:p-4 bg-[#110F15]">
        <div
          className="relative w-full h-full max-w-[1120px] flex items-center justify-center"
          style={{ aspectRatio: '16 / 9' }}
        >
          <canvas
            ref={canvasRef}
            width={VIEWPORT_W}
            height={VIEWPORT_H}
            className="w-full h-full max-h-full object-contain pixelated rounded-lg border-2 border-[#2D2738] shadow-2xl bg-[#181412]"
          />
        </div>
      </div>

      {/* Controls Bar: Mobile Touch Buttons OR Subtle PC Shortcut Legend */}
      {showTouchControls ? (
        <div className="shrink-0 bg-[#17141D] border-t border-[#2D2738]">
          <MobileControls
            onLeftChange={(p) => {
              touchInputRef.current.left = p;
            }}
            onRightChange={(p) => {
              touchInputRef.current.right = p;
            }}
            onJumpChange={(p) => {
              touchInputRef.current.jump = p;
            }}
          />
        </div>
      ) : (
        <footer className="shrink-0 px-4 py-2 bg-[#17141D] border-t border-[#2D2738] flex items-center justify-center gap-6 text-xs text-[#9E95AD]">
          <span>Move: A / D or Arrows</span>
          <span aria-hidden="true">·</span>
          <span>Jump: Space / W / Up</span>
          <span aria-hidden="true">·</span>
          <span>Restart: R</span>
          <span aria-hidden="true">·</span>
          <span>Pause: P / Esc</span>
        </footer>
      )}
    </div>
  );
};
