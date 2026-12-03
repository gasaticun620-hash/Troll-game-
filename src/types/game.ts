export type DifficultyTier =
  | 'Beginner'
  | 'Easy'
  | 'Medium'
  | 'Hard'
  | 'Very Hard'
  | 'Extreme'
  | 'Professional Troll';

export type GameScreen =
  | 'MAIN_MENU'
  | 'LEVEL_SELECT'
  | 'PLAYING'
  | 'PAUSED'
  | 'LEVEL_COMPLETE'
  | 'GAME_OVER'
  | 'VICTORY';

export type GameMode = 'NORMAL' | 'CHALLENGE';

export type PlatformKind =
  | 'solid'
  | 'crumble'
  | 'falling'
  | 'fake'
  | 'invisible'
  | 'moving';

export interface PlatformDef {
  id?: string;
  x: number;
  y: number;
  w: number;
  h: number;
  kind: PlatformKind;
  endX?: number;
  endY?: number;
  speed?: number;
  delay?: number;
  respawnTime?: number;
  tag?: string;
  waitForTrigger?: boolean;
  lethal?: boolean;
}

export type SpikeDir = 'up' | 'down' | 'left' | 'right';
export type SpikeKind = 'static' | 'hidden' | 'falling' | 'patrol';

export interface SpikeDef {
  id?: string;
  x: number;
  y: number;
  w: number;
  h: number;
  dir: SpikeDir;
  kind: SpikeKind;
  triggerRadius?: number;
  triggerRect?: { x: number; y: number; w: number; h: number };
  delay?: number; // seconds after trigger before popping/dropping
  endX?: number;
  endY?: number;
  speed?: number;
  tag?: string;
}

export interface SawDef {
  x: number;
  y: number;
  radius: number;
  endX?: number;
  endY?: number;
  speed?: number;
}

export interface SpringDef {
  x: number;
  y: number;
  w?: number;
  h?: number;
  power?: number;
}

export interface GravityZoneDef {
  x: number;
  y: number;
  w: number;
  h: number;
  gravityScale: number;
}

export type TriggerAction =
  | { type: 'flip_gravity'; gravityDir: 1 | -1 }
  | { type: 'toggle_gravity' }
  | { type: 'reverse_controls'; enabled: boolean }
  | { type: 'move_door'; targetX: number; targetY: number }
  | { type: 'activate_tag'; tag: string }
  | { type: 'toast'; text: string };

export interface TriggerDef {
  x: number;
  y: number;
  w: number;
  h: number;
  once?: boolean;
  delay?: number;
  action: TriggerAction;
}

export interface DoorDef {
  x: number;
  y: number;
  requiresKey?: boolean;
  runAwayTriggerRadius?: number;
  runAwayTargetX?: number;
  runAwayTargetY?: number;
  patrolEndX?: number;
  patrolEndY?: number;
  patrolSpeed?: number;
}

export interface FakeDoorDef {
  x: number;
  y: number;
  outcome: 'spikes' | 'teleport_start' | 'vanish_laugh';
  label?: string;
}

export interface CheckpointDef {
  x: number;
  y: number;
}

export interface KeyDef {
  x: number;
  y: number;
  activateTag?: string;
  toast?: string;
}

export interface LevelDef {
  id: number; // 1..100
  name: string;
  subtitle: string;
  tier: DifficultyTier;
  width: number;
  height: number;
  spawn: { x: number; y: number };
  initialGravity?: 1 | -1;
  initialReverseControls?: boolean;
  platforms: PlatformDef[];
  spikes: SpikeDef[];
  saws?: SawDef[];
  springs?: SpringDef[];
  gravityZones?: GravityZoneDef[];
  triggers?: TriggerDef[];
  door: DoorDef;
  fakeDoors?: FakeDoorDef[];
  checkpoints?: CheckpointDef[];
  keys?: KeyDef[];
  hint?: string;
}

export interface LevelProgress {
  completed: boolean;
  bestDeaths: number | null;
  bestTimeMs: number | null;
}

export interface SaveData {
  unlockedLevel: number; // 1..100
  unlockAll: boolean;
  totalDeaths: number;
  totalTimeMs: number;
  mode: GameMode;
  soundEnabled: boolean;
  musicEnabled: boolean;
  levels: Record<number, LevelProgress>;
}

export interface InputState {
  left: boolean;
  right: boolean;
  jump: boolean;
  jumpJustPressed: boolean;
}

export interface HudSnapshot {
  levelId: number;
  levelName: string;
  tier: DifficultyTier;
  levelDeaths: number;
  totalDeaths: number;
  elapsedMs: number;
  livesRemaining: number;
  mode: GameMode;
  hasKey: boolean;
  needsKey: boolean;
  checkpointReached: boolean;
  gravityInverted: boolean;
  controlsReversed: boolean;
  trollToast: string | null;
}
