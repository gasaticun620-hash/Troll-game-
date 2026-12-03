import {
  CheckpointDef,
  DoorDef,
  FakeDoorDef,
  GravityZoneDef,
  KeyDef,
  PlatformDef,
  SawDef,
  SpikeDef,
  SpikeDir,
  SpringDef,
  TriggerAction,
  TriggerDef,
} from '../types/game';

export const TILE = 32;
export const FLOOR_Y = 384;
export const FLOOR_H = 66;
export const CEIL_H = 32;
export const PLAYER_SPAWN_Y = FLOOR_Y - 26;
export const DOOR_Y = FLOOR_Y - 46;

export function solid(x: number, y: number, w: number, h: number): PlatformDef {
  return { x, y, w, h, kind: 'solid' };
}

export function suddenWall(
  x: number,
  y: number,
  w: number,
  h: number,
  endX: number,
  endY: number,
  speed: number,
  tag: string,
  lethal = true
): PlatformDef {
  return {
    x,
    y,
    w,
    h,
    kind: 'moving',
    endX,
    endY,
    speed,
    tag,
    waitForTrigger: true,
    lethal,
  };
}

export function ground(x: number, w: number): PlatformDef {
  return { x, y: FLOOR_Y, w, h: FLOOR_H, kind: 'solid' };
}

export function ceiling(w: number, h = CEIL_H): PlatformDef {
  return { x: 0, y: 0, w, h, kind: 'solid' };
}

export function walls(width: number, height = 450): PlatformDef[] {
  return [
    { x: -32, y: -120, w: 32, h: height + 240, kind: 'solid' },
    { x: width, y: -120, w: 32, h: height + 240, kind: 'solid' },
  ];
}

export function crumble(
  x: number,
  y: number,
  w: number,
  h = 24,
  delay = 0.25,
  respawnTime = 0,
  tag?: string,
  waitForTrigger = false
): PlatformDef {
  return {
    x,
    y,
    w,
    h,
    kind: 'crumble',
    delay,
    respawnTime,
    tag,
    waitForTrigger,
  };
}

export function fallingPlat(
  x: number,
  y: number,
  w: number,
  h = 24,
  delay = 0.14,
  tag?: string,
  waitForTrigger = false
): PlatformDef {
  return {
    x,
    y,
    w,
    h,
    kind: 'falling',
    delay,
    tag,
    waitForTrigger,
  };
}

export function fakePlat(x: number, y: number, w: number, h = 24): PlatformDef {
  return { x, y, w, h, kind: 'fake' };
}

export function invisPlat(x: number, y: number, w: number, h = 24): PlatformDef {
  return { x, y, w, h, kind: 'invisible' };
}

export function movingPlat(
  x: number,
  y: number,
  w: number,
  h: number,
  endX: number,
  endY: number,
  speed = 95,
  opts?: { lethal?: boolean; tag?: string; waitForTrigger?: boolean }
): PlatformDef {
  return {
    x,
    y,
    w,
    h,
    kind: 'moving',
    endX,
    endY,
    speed,
    lethal: opts?.lethal,
    tag: opts?.tag,
    waitForTrigger: opts?.waitForTrigger,
  };
}

export function spike(
  x: number,
  y: number,
  w = 32,
  dir: SpikeDir = 'up',
  h = 16
): SpikeDef {
  return { x, y, w, h, dir, kind: 'static' };
}

export function floorSpikes(x: number, count = 1, y = FLOOR_Y - 16): SpikeDef {
  return { x, y, w: count * 32, h: 16, dir: 'up', kind: 'static' };
}

export function hiddenSpike(
  x: number,
  y = FLOOR_Y - 16,
  w = 32,
  dir: SpikeDir = 'up',
  triggerRadius = 78,
  tag?: string,
  delay = 0
): SpikeDef {
  return {
    x,
    y,
    w,
    h: 16,
    dir,
    kind: 'hidden',
    triggerRadius,
    tag,
    delay,
  };
}

export function fallingSpike(
  x: number,
  y = CEIL_H,
  w = 32,
  triggerRadius = 64
): SpikeDef {
  return {
    x,
    y,
    w,
    h: 20,
    dir: 'down',
    kind: 'falling',
    triggerRadius,
  };
}

export function patrolSpike(
  x: number,
  y: number,
  w: number,
  dir: SpikeDir,
  endX: number,
  endY: number,
  speed = 110
): SpikeDef {
  return {
    x,
    y,
    w,
    h: 16,
    dir,
    kind: 'patrol',
    endX,
    endY,
    speed,
  };
}

export function saw(
  x: number,
  y: number,
  radius = 16,
  endX?: number,
  endY?: number,
  speed = 120
): SawDef {
  return { x, y, radius, endX, endY, speed };
}

export function spring(x: number, y = FLOOR_Y - 14, power = -730): SpringDef {
  return { x, y, w: 32, h: 14, power };
}

export function gravZone(
  x: number,
  y: number,
  w: number,
  h: number,
  gravityScale = -1
): GravityZoneDef {
  return { x, y, w, h, gravityScale };
}

export function trigger(
  x: number,
  y: number,
  w: number,
  h: number,
  action: TriggerAction,
  once = true,
  delay = 0
): TriggerDef {
  return { x, y, w, h, action, once, delay };
}

export function door(
  x: number,
  y = DOOR_Y,
  opts?: Omit<DoorDef, 'x' | 'y'>
): DoorDef {
  return { x, y, ...opts };
}

export function fakeDoor(
  x: number,
  y = DOOR_Y,
  outcome: FakeDoorDef['outcome'] = 'spikes',
  label?: string
): FakeDoorDef {
  return { x, y, outcome, label };
}

export function checkpoint(x: number, y = FLOOR_Y - 36): CheckpointDef {
  return { x, y };
}

export function keyItem(
  x: number,
  y: number,
  activateTag?: string,
  toast?: string
): KeyDef {
  return { x, y, activateTag, toast };
}
