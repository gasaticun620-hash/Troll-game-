import { soundEngine } from '../audio/soundEngine';
import { TIER_THEMES } from '../levels';
import {
  FakeDoorDef,
  GameMode,
  HudSnapshot,
  InputState,
  LevelDef,
  PlatformDef,
  SawDef,
  SpikeDef,
  SpringDef,
  TriggerAction,
} from '../types/game';

export const VIEWPORT_W = 800;
export const VIEWPORT_H = 450;

export const PLAYER_W = 22;
export const PLAYER_H = 26;
export const MOVE_SPEED = 245;
export const GROUND_ACCEL = 2400;
export const AIR_ACCEL = 1750;
export const BASE_GRAVITY = 1450;
export const MAX_FALL_SPEED = 780;
export const JUMP_VEL = 530;
const COYOTE_TIME = 0.095;
const JUMP_BUFFER_TIME = 0.11;

const DEATH_QUIPS = [
  'Trust issues?',
  'Floor: 1 · You: 0',
  'Classic trap.',
  'Watch your step!',
  'Totally fair.',
  'Did not see that coming?',
  'Skill issue (maybe).',
  'Almost had it!',
];

interface RuntimePlatform extends PlatformDef {
  currX: number;
  currY: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  state: 'idle' | 'shaking' | 'gone' | 'falling';
  timer: number;
  respawnTimer: number;
  revealed: boolean;
  activated: boolean;
  movingForward: boolean;
  stopped: boolean;
}

interface RuntimeSpike extends SpikeDef {
  currX: number;
  currY: number;
  vy: number;
  triggered: boolean;
  popProgress: number;
  delayTimer: number | null;
  fallingState: 'hanging' | 'shaking' | 'dropping' | 'landed';
  timer: number;
  movingForward: boolean;
}

interface RuntimeSaw extends SawDef {
  currX: number;
  currY: number;
  angle: number;
  movingForward: boolean;
}

interface RuntimeSpring extends SpringDef {
  w: number;
  h: number;
  power: number;
  compressTimer: number;
}

interface RuntimeFakeDoor extends FakeDoorDef {
  triggered: boolean;
  gone: boolean;
}

interface RuntimeTrigger {
  x: number;
  y: number;
  w: number;
  h: number;
  once: boolean;
  delay: number;
  pendingTimer: number | null;
  fired: boolean;
  insidePrev: boolean;
  action: TriggerAction;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  gravity: number;
}

export interface EngineCallbacks {
  onLevelComplete: (deathsInAttempt: number, timeMs: number) => void;
  onDeathRecorded: () => void;
  onGameOver: () => void;
  onHudUpdate: (hud: HudSnapshot) => void;
}

export class GameEngine {
  private level: LevelDef;
  private mode: GameMode;
  private callbacks: EngineCallbacks;

  private px = 0;
  private py = 0;
  private vx = 0;
  private vy = 0;
  private facing: 1 | -1 = 1;
  private onGround = false;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private gravityDir: 1 | -1 = 1;
  private zoneGravityScale = 1;
  private controlsReversed = false;
  private squashX = 1;
  private squashY = 1;
  private animTime = 0;
  private blinkTimer = 2.5;

  private dead = false;
  private deathTimer = 0;
  private won = false;
  private winTimer = 0;
  private winDuration = 0.55;

  private respawnPoint: { x: number; y: number };
  private checkpointReached = false;
  private checkpointIndex = -1;
  private hasKey = false;
  private keyAtCheckpoint = false;
  private gravityAtCheckpoint: 1 | -1;
  private reverseAtCheckpoint: boolean;

  private levelDeaths = 0;
  private totalDeaths = 0;
  private livesRemaining = 5;
  private elapsedMs = 0;

  private platforms: RuntimePlatform[] = [];
  private spikes: RuntimeSpike[] = [];
  private saws: RuntimeSaw[] = [];
  private springs: RuntimeSpring[] = [];
  private fakeDoors: RuntimeFakeDoor[] = [];
  private triggers: RuntimeTrigger[] = [];
  private doorPos = { x: 0, y: 0 };
  private doorRanAway = false;
  private doorTarget: { x: number; y: number } | null = null;
  private doorPatrolForward = true;
  private keyCollected = false;

  private particles: Particle[] = [];
  private camX = 0;
  private camY = 0;
  private shakeTimer = 0;
  private shakeIntensity = 0;
  private trollToast: string | null = null;
  private toastTimer = 0;
  private lastHudPush = 0;

  constructor(
    level: LevelDef,
    mode: GameMode,
    initialTotalDeaths: number,
    callbacks: EngineCallbacks
  ) {
    this.level = level;
    this.mode = mode;
    this.totalDeaths = initialTotalDeaths;
    this.callbacks = callbacks;
    this.respawnPoint = { ...level.spawn };
    this.gravityAtCheckpoint = level.initialGravity ?? 1;
    this.reverseAtCheckpoint = Boolean(level.initialReverseControls);
    this.livesRemaining = mode === 'CHALLENGE' ? 5 : 999;
    this.resetWorld(true);
  }

  public getPlayerBounds() {
    return { x: this.px, y: this.py, w: PLAYER_W, h: PLAYER_H };
  }

  public isDead() {
    return this.dead;
  }

  public isWon() {
    return this.won;
  }

  public setMode(mode: GameMode) {
    this.mode = mode;
    this.livesRemaining = mode === 'CHALLENGE' ? 5 : 999;
    this.pushHud(true);
  }

  public restartLevelFull() {
    this.checkpointReached = false;
    this.checkpointIndex = -1;
    this.respawnPoint = { ...this.level.spawn };
    this.keyAtCheckpoint = false;
    this.gravityAtCheckpoint = this.level.initialGravity ?? 1;
    this.reverseAtCheckpoint = Boolean(this.level.initialReverseControls);
    this.levelDeaths = 0;
    this.elapsedMs = 0;
    this.livesRemaining = this.mode === 'CHALLENGE' ? 5 : 999;
    this.resetWorld(true);
  }

  private resetWorld(clearToast: boolean) {
    this.px = this.respawnPoint.x;
    this.py = this.respawnPoint.y;
    this.vx = 0;
    this.vy = 0;
    this.facing = 1;
    this.onGround = false;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.gravityDir = this.gravityAtCheckpoint;
    this.zoneGravityScale = 1;
    this.controlsReversed = this.reverseAtCheckpoint;
    this.squashX = 1;
    this.squashY = 1;
    this.dead = false;
    this.deathTimer = 0;
    this.won = false;
    this.winTimer = 0;
    this.hasKey = this.keyAtCheckpoint;
    this.keyCollected = this.keyAtCheckpoint;

    if (clearToast) {
      this.trollToast = this.level.hint ?? null;
      this.toastTimer = this.level.hint ? 4.5 : 0;
    }

    this.platforms = this.level.platforms.map((p) => ({
      ...p,
      currX: p.x,
      currY: p.y,
      prevX: p.x,
      prevY: p.y,
      vx: 0,
      vy: 0,
      state: 'idle',
      timer: 0,
      respawnTimer: 0,
      revealed: p.kind !== 'invisible' && p.kind !== 'fake',
      activated: !p.waitForTrigger,
      movingForward: true,
      stopped: false,
    }));

    this.spikes = this.level.spikes.map((s) => ({
      ...s,
      currX: s.x,
      currY: s.y,
      vy: 0,
      triggered: s.kind !== 'hidden' && s.kind !== 'falling',
      popProgress: s.kind === 'hidden' ? 0 : 1,
      delayTimer: null,
      fallingState: 'hanging',
      timer: 0,
      movingForward: true,
    }));

    this.saws = (this.level.saws ?? []).map((s) => ({
      ...s,
      currX: s.x,
      currY: s.y,
      angle: 0,
      movingForward: true,
    }));

    this.springs = (this.level.springs ?? []).map((s) => ({
      ...s,
      w: s.w ?? 32,
      h: s.h ?? 14,
      power: s.power ?? -730,
      compressTimer: 0,
    }));

    this.fakeDoors = (this.level.fakeDoors ?? []).map((fd) => ({
      ...fd,
      triggered: false,
      gone: false,
    }));

    this.triggers = (this.level.triggers ?? []).map((t) => ({
      x: t.x,
      y: t.y,
      w: t.w,
      h: t.h,
      once: t.once ?? true,
      delay: t.delay ?? 0,
      pendingTimer: null,
      fired: false,
      insidePrev: false,
      action: t.action,
    }));

    this.doorPos = { x: this.level.door.x, y: this.level.door.y };
    this.doorRanAway = false;
    this.doorTarget = null;
    this.doorPatrolForward = true;
    this.particles = [];

    this.camX = this.clampCamX(this.px + PLAYER_W / 2 - VIEWPORT_W / 2);
    this.camY = 0;
    this.pushHud(true);
  }

  private clampCamX(target: number): number {
    const maxCam = Math.max(0, this.level.width - VIEWPORT_W);
    return Math.max(0, Math.min(maxCam, target));
  }

  public showToast(text: string, duration = 2.0) {
    this.trollToast = text;
    this.toastTimer = duration;
  }

  public update(rawDt: number, input: InputState) {
    const dt = Math.min(rawDt, 0.033);
    this.animTime += dt;

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) {
        this.trollToast = null;
      }
    }

    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    }

    this.updateParticles(dt);

    if (this.won) {
      this.winTimer -= dt;
      // Smoothly pull player into the center of the exit door
      const targetX = this.doorPos.x + 16 - PLAYER_W / 2;
      const targetY = this.doorPos.y + 46 - PLAYER_H;
      this.px += (targetX - this.px) * Math.min(1, dt * 12);
      this.py += (targetY - this.py) * Math.min(1, dt * 12);
      if (this.winTimer <= 0) {
        this.callbacks.onLevelComplete(
          this.levelDeaths,
          Math.round(this.elapsedMs)
        );
      }
      return;
    }

    if (this.dead) {
      this.deathTimer -= dt;
      if (this.deathTimer <= 0) {
        if (this.mode === 'CHALLENGE' && this.livesRemaining <= 0) {
          this.callbacks.onGameOver();
        } else {
          this.resetWorld(false);
        }
      }
      return;
    }

    this.elapsedMs += dt * 1000;

    this.blinkTimer -= dt;
    if (this.blinkTimer <= -0.12) {
      this.blinkTimer = 2.2 + Math.random() * 2.5;
    }

    this.squashX += (1 - this.squashX) * Math.min(1, dt * 14);
    this.squashY += (1 - this.squashY) * Math.min(1, dt * 14);

    // 1. Update platforms & moving hazards
    this.updatePlatforms(dt);
    if (this.resolveMovingPlatformPush()) return;
    this.updateSpikes(dt);
    this.updateSaws(dt);
    this.updateSprings(dt);
    this.updateDoor(dt);

    // 2. Check gravity zones
    this.zoneGravityScale = 1;
    let zoneDirOverride: 1 | -1 | null = null;
    const pCx = this.px + PLAYER_W / 2;
    const pCy = this.py + PLAYER_H / 2;
    if (this.level.gravityZones) {
      for (const gz of this.level.gravityZones) {
        if (
          pCx >= gz.x &&
          pCx <= gz.x + gz.w &&
          pCy >= gz.y &&
          pCy <= gz.y + gz.h
        ) {
          if (gz.gravityScale < 0) {
            zoneDirOverride = -1;
            this.zoneGravityScale = Math.abs(gz.gravityScale);
          } else {
            this.zoneGravityScale = gz.gravityScale;
          }
        }
      }
    }
    const effectiveGravityDir: 1 | -1 = zoneDirOverride ?? this.gravityDir;

    // 3. Player input & movement
    if (input.jumpJustPressed) {
      this.jumpBufferTimer = JUMP_BUFFER_TIME;
    } else if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer -= dt;
    }

    if (this.onGround) {
      this.coyoteTimer = COYOTE_TIME;
    } else if (this.coyoteTimer > 0) {
      this.coyoteTimer -= dt;
    }

    let moveDir = 0;
    if (input.left) moveDir -= 1;
    if (input.right) moveDir += 1;
    if (this.controlsReversed) moveDir *= -1;

    if (moveDir !== 0) {
      this.facing = moveDir > 0 ? 1 : -1;
    }

    const targetVx = moveDir * MOVE_SPEED;
    const accel = this.onGround ? GROUND_ACCEL : AIR_ACCEL;
    if (this.vx < targetVx) {
      this.vx = Math.min(targetVx, this.vx + accel * dt);
    } else if (this.vx > targetVx) {
      this.vx = Math.max(targetVx, this.vx - accel * dt);
    }

    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
      this.vy = -JUMP_VEL * effectiveGravityDir;
      this.onGround = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.squashX = 0.82;
      this.squashY = 1.22;
      soundEngine.playJump();
      this.spawnDust(
        this.px + PLAYER_W / 2,
        effectiveGravityDir === 1 ? this.py + PLAYER_H : this.py,
        5,
        '#F5EFE6'
      );
    }

    if (!input.jump) {
      if (effectiveGravityDir === 1 && this.vy < -140) {
        this.vy *= Math.pow(0.45, dt * 12);
      } else if (effectiveGravityDir === -1 && this.vy > 140) {
        this.vy *= Math.pow(0.45, dt * 12);
      }
    }

    this.vy += BASE_GRAVITY * this.zoneGravityScale * effectiveGravityDir * dt;
    if (effectiveGravityDir === 1) {
      this.vy = Math.min(MAX_FALL_SPEED, this.vy);
    } else {
      this.vy = Math.max(-MAX_FALL_SPEED, this.vy);
    }

    const steps =
      Math.abs(this.vx * dt) > 8 || Math.abs(this.vy * dt) > 8 ? 3 : 2;
    const subDt = dt / steps;
    const wasOnGround = this.onGround;
    this.onGround = false;

    for (let s = 0; s < steps; s++) {
      this.moveAndCollideX(subDt);
      if (this.dead) return;
      this.moveAndCollideY(subDt, effectiveGravityDir);
      if (this.dead) return;
    }

    if (!wasOnGround && this.onGround) {
      this.squashX = 1.2;
      this.squashY = 0.8;
      this.spawnDust(
        this.px + PLAYER_W / 2,
        effectiveGravityDir === 1 ? this.py + PLAYER_H : this.py,
        4,
        '#D6CFC2'
      );
    }

    if (this.py > this.level.height + 40 || this.py < -120) {
      this.killPlayer('Gravity won.');
      return;
    }

    this.evaluateTriggers(dt);
    this.evaluateSprings(effectiveGravityDir);
    this.evaluateCheckpoints(effectiveGravityDir);
    this.evaluateKeys();

    if (this.evaluateHazards()) {
      return;
    }

    this.evaluateDoors();

    const lookAhead = this.facing * 42;
    const targetCamX = this.clampCamX(
      this.px + PLAYER_W / 2 + lookAhead - VIEWPORT_W / 2
    );
    this.camX += (targetCamX - this.camX) * Math.min(1, dt * 8.5);

    this.pushHud(false, effectiveGravityDir === -1);
  }

  private resolveMovingPlatformPush(): boolean {
    for (const p of this.platforms) {
      if (p.kind !== 'moving' || p.state === 'gone') continue;
      if (
        !this.aabb(
          this.px,
          this.py,
          PLAYER_W,
          PLAYER_H,
          p.currX,
          p.currY,
          p.w,
          p.h
        )
      ) {
        continue;
      }

      if (p.lethal) {
        this.killPlayer('Crushed!');
        return true;
      }

      // Compute minimal push-out direction so player never gets stuck inside walls
      const overlapLeft = this.px + PLAYER_W - p.currX;
      const overlapRight = p.currX + p.w - this.px;
      const overlapTop = this.py + PLAYER_H - p.currY;
      const overlapBottom = p.currY + p.h - this.py;

      const minOverlap = Math.min(
        overlapLeft,
        overlapRight,
        overlapTop,
        overlapBottom
      );

      if (minOverlap === overlapTop) {
        this.py = p.currY - PLAYER_H;
        if (this.vy > 0) this.vy = 0;
      } else if (minOverlap === overlapBottom) {
        this.py = p.currY + p.h;
        if (this.vy < 0) this.vy = 0;
      } else if (minOverlap === overlapLeft) {
        this.px = p.currX - PLAYER_W;
      } else {
        this.px = p.currX + p.w;
      }

      // Check if pushed into another solid block (crushed between two solids)
      for (const other of this.platforms) {
        if (other === p || other.state === 'gone' || other.kind === 'fake') {
          continue;
        }
        if (
          this.aabb(
            this.px + 1,
            this.py + 1,
            PLAYER_W - 2,
            PLAYER_H - 2,
            other.currX,
            other.currY,
            other.w,
            other.h
          )
        ) {
          this.killPlayer('Squished!');
          return true;
        }
      }
    }
    return false;
  }

  private moveAndCollideX(dt: number) {
    this.px += this.vx * dt;
    for (const p of this.platforms) {
      if (p.state === 'gone') continue;
      if (p.kind === 'fake') {
        if (
          this.aabb(
            this.px,
            this.py,
            PLAYER_W,
            PLAYER_H,
            p.currX,
            p.currY,
            p.w,
            p.h
          )
        ) {
          p.revealed = true;
        }
        continue;
      }
      if (
        this.aabb(
          this.px,
          this.py,
          PLAYER_W,
          PLAYER_H,
          p.currX,
          p.currY,
          p.w,
          p.h
        )
      ) {
        if (p.lethal) {
          this.killPlayer('Crushed!');
          return;
        }
        if (p.kind === 'invisible') {
          p.revealed = true;
        }
        if (this.vx > 0) {
          this.px = p.currX - PLAYER_W;
          this.vx = 0;
        } else if (this.vx < 0) {
          this.px = p.currX + p.w;
          this.vx = 0;
        } else {
          // Stationary overlap fallback
          const leftPen = this.px + PLAYER_W - p.currX;
          const rightPen = p.currX + p.w - this.px;
          this.px = leftPen < rightPen ? p.currX - PLAYER_W : p.currX + p.w;
        }
      }
    }
  }

  private moveAndCollideY(dt: number, gravDir: 1 | -1) {
    this.py += this.vy * dt;
    for (const p of this.platforms) {
      if (p.state === 'gone') continue;
      if (p.kind === 'fake') {
        if (
          this.aabb(
            this.px,
            this.py,
            PLAYER_W,
            PLAYER_H,
            p.currX,
            p.currY,
            p.w,
            p.h
          )
        ) {
          if (!p.revealed) {
            p.revealed = true;
            this.showToast('Fake floor!', 1.2);
            soundEngine.playCrumble();
          }
        }
        continue;
      }

      if (
        this.aabb(
          this.px,
          this.py,
          PLAYER_W,
          PLAYER_H,
          p.currX,
          p.currY,
          p.w,
          p.h
        )
      ) {
        if (p.lethal) {
          this.killPlayer('Squished!');
          return;
        }
        if (p.kind === 'invisible') {
          if (!p.revealed) {
            p.revealed = true;
            soundEngine.playTrap();
            this.spawnDust(
              p.currX + p.w / 2,
              p.currY + p.h / 2,
              6,
              '#FCD34D'
            );
          }
        }

        if (this.vy > 0) {
          this.py = p.currY - PLAYER_H;
          this.vy = 0;
          if (gravDir === 1) {
            this.onGround = true;
            this.onStandOnPlatform(p);
          }
        } else if (this.vy < 0) {
          this.py = p.currY + p.h;
          this.vy = 0;
          if (gravDir === -1) {
            this.onGround = true;
            this.onStandOnPlatform(p);
          }
        } else {
          const topPen = this.py + PLAYER_H - p.currY;
          const botPen = p.currY + p.h - this.py;
          this.py = topPen < botPen ? p.currY - PLAYER_H : p.currY + p.h;
        }
      }
    }
  }

  private onStandOnPlatform(p: RuntimePlatform) {
    if (p.kind === 'moving') {
      this.px += p.currX - p.prevX;
      this.py += p.currY - p.prevY;
    }
    if ((p.kind === 'crumble' || p.kind === 'falling') && p.state === 'idle') {
      p.state = 'shaking';
      p.timer = p.delay ?? 0.22;
      soundEngine.playCrumble();
    }
  }

  private updatePlatforms(dt: number) {
    for (const p of this.platforms) {
      p.prevX = p.currX;
      p.prevY = p.currY;

      if (p.kind === 'moving' && p.activated && !p.stopped) {
        const targetX = p.movingForward ? (p.endX ?? p.x) : p.x;
        const targetY = p.movingForward ? (p.endY ?? p.y) : p.y;
        const dx = targetX - p.currX;
        const dy = targetY - p.currY;
        const dist = Math.hypot(dx, dy);
        const step = (p.speed ?? 100) * dt;

        if (dist <= step) {
          p.currX = targetX;
          p.currY = targetY;
          if (p.lethal && p.waitForTrigger) {
            p.stopped = true;
            this.shakeScreen(0.18, 4);
          } else {
            p.movingForward = !p.movingForward;
          }
        } else if (dist > 0) {
          p.currX += (dx / dist) * step;
          p.currY += (dy / dist) * step;
        }
      }

      if (p.state === 'shaking') {
        p.timer -= dt;
        if (p.timer <= 0) {
          if (p.kind === 'crumble') {
            p.state = 'gone';
            p.respawnTimer = p.respawnTime ?? 0;
            this.spawnDust(
              p.currX + p.w / 2,
              p.currY + p.h / 2,
              8,
              '#A8A29E'
            );
          } else if (p.kind === 'falling') {
            p.state = 'falling';
            p.vy = 40;
          }
        }
      } else if (p.state === 'falling') {
        p.vy += 1200 * dt;
        p.currY += p.vy * dt;
        if (p.currY > this.level.height + 120) {
          p.state = 'gone';
        }
      } else if (p.state === 'gone' && (p.respawnTime ?? 0) > 0) {
        p.respawnTimer -= dt;
        if (p.respawnTimer <= 0) {
          p.state = 'idle';
          p.currX = p.x;
          p.currY = p.y;
        }
      }
    }
  }

  private updateSpikes(dt: number) {
    const pCx = this.px + PLAYER_W / 2;
    const pCy = this.py + PLAYER_H / 2;

    for (const s of this.spikes) {
      if (s.kind === 'hidden' && !s.triggered) {
        if (s.delayTimer !== null) {
          s.delayTimer -= dt;
          if (s.delayTimer <= 0) {
            s.delayTimer = null;
            s.triggered = true;
            soundEngine.playTrap();
            this.spawnDust(s.currX + s.w / 2, s.currY + s.h / 2, 6, '#F43F5E');
          }
        } else if (!s.tag) {
          const sCx = s.currX + s.w / 2;
          const sCy = s.currY + s.h / 2;
          const dist = Math.hypot(pCx - sCx, pCy - sCy);
          if (dist <= (s.triggerRadius ?? 78)) {
            if ((s.delay ?? 0) > 0) {
              s.delayTimer = s.delay ?? 0;
            } else {
              s.triggered = true;
              soundEngine.playTrap();
              this.spawnDust(sCx, sCy, 6, '#F43F5E');
            }
          }
        }
      }

      if (s.kind === 'hidden' && s.triggered && s.popProgress < 1) {
        s.popProgress = Math.min(1, s.popProgress + dt / 0.08);
      }

      if (s.kind === 'falling') {
        if (s.fallingState === 'hanging') {
          const sCx = s.currX + s.w / 2;
          if (
            Math.abs(pCx - sCx) <= (s.triggerRadius ?? 60) &&
            pCy > s.currY
          ) {
            s.fallingState = 'shaking';
            s.timer = 0.07;
            soundEngine.playTrap();
          }
        } else if (s.fallingState === 'shaking') {
          s.timer -= dt;
          if (s.timer <= 0) {
            s.fallingState = 'dropping';
            s.vy = 320;
          }
        } else if (s.fallingState === 'dropping') {
          s.vy = Math.min(680, s.vy + 1400 * dt);
          s.currY += s.vy * dt;
          for (const p of this.platforms) {
            if (p.state === 'gone' || p.kind === 'fake') continue;
            if (
              s.currX + s.w > p.currX + 2 &&
              s.currX < p.currX + p.w - 2 &&
              s.currY + s.h >= p.currY &&
              s.currY < p.currY + p.h
            ) {
              s.currY = p.currY - s.h;
              s.fallingState = 'landed';
              this.spawnDust(s.currX + s.w / 2, s.currY + s.h, 5, '#E2E8F0');
              break;
            }
          }
          if (s.currY > this.level.height + 50) {
            s.fallingState = 'landed';
          }
        }
      }

      if (s.kind === 'patrol' && s.endX !== undefined && s.endY !== undefined) {
        const tx = s.movingForward ? s.endX : s.x;
        const ty = s.movingForward ? s.endY : s.y;
        const dx = tx - s.currX;
        const dy = ty - s.currY;
        const dist = Math.hypot(dx, dy);
        const step = (s.speed ?? 100) * dt;
        if (dist <= step) {
          s.currX = tx;
          s.currY = ty;
          s.movingForward = !s.movingForward;
        } else if (dist > 0) {
          s.currX += (dx / dist) * step;
          s.currY += (dy / dist) * step;
        }
      }
    }
  }

  private updateSaws(dt: number) {
    for (const s of this.saws) {
      s.angle += dt * 10;
      if (s.endX !== undefined && s.endY !== undefined) {
        const tx = s.movingForward ? s.endX : s.x;
        const ty = s.movingForward ? s.endY : s.y;
        const dx = tx - s.currX;
        const dy = ty - s.currY;
        const dist = Math.hypot(dx, dy);
        const step = (s.speed ?? 120) * dt;
        if (dist <= step) {
          s.currX = tx;
          s.currY = ty;
          s.movingForward = !s.movingForward;
        } else if (dist > 0) {
          s.currX += (dx / dist) * step;
          s.currY += (dy / dist) * step;
        }
      }
    }
  }

  private updateSprings(dt: number) {
    for (const sp of this.springs) {
      if (sp.compressTimer > 0) {
        sp.compressTimer = Math.max(0, sp.compressTimer - dt);
      }
    }
  }

  private updateDoor(dt: number) {
    const d = this.level.door;
    const pCx = this.px + PLAYER_W / 2;
    const pCy = this.py + PLAYER_H / 2;
    const dCx = this.doorPos.x + 16;
    const dCy = this.doorPos.y + 23;

    if (
      d.runAwayTriggerRadius &&
      !this.doorRanAway &&
      d.runAwayTargetX !== undefined &&
      d.runAwayTargetY !== undefined
    ) {
      if (Math.hypot(pCx - dCx, pCy - dCy) <= d.runAwayTriggerRadius) {
        this.doorRanAway = true;
        this.doorTarget = { x: d.runAwayTargetX, y: d.runAwayTargetY };
        soundEngine.playTrap();
        this.showToast('Wait for me!', 1.5);
      }
    }

    if (this.doorTarget) {
      const dx = this.doorTarget.x - this.doorPos.x;
      const dy = this.doorTarget.y - this.doorPos.y;
      const dist = Math.hypot(dx, dy);
      const speed = 520;
      if (dist <= speed * dt) {
        this.doorPos.x = this.doorTarget.x;
        this.doorPos.y = this.doorTarget.y;
        this.doorTarget = null;
      } else if (dist > 0) {
        this.doorPos.x += (dx / dist) * speed * dt;
        this.doorPos.y += (dy / dist) * speed * dt;
      }
    } else if (d.patrolEndX !== undefined && d.patrolEndY !== undefined) {
      const tx = this.doorPatrolForward ? d.patrolEndX : d.x;
      const ty = this.doorPatrolForward ? d.patrolEndY : d.y;
      const dx = tx - this.doorPos.x;
      const dy = ty - this.doorPos.y;
      const dist = Math.hypot(dx, dy);
      const step = (d.patrolSpeed ?? 110) * dt;
      if (dist <= step) {
        this.doorPos.x = tx;
        this.doorPos.y = ty;
        this.doorPatrolForward = !this.doorPatrolForward;
      } else if (dist > 0) {
        this.doorPos.x += (dx / dist) * step;
        this.doorPos.y += (dy / dist) * step;
      }
    }
  }

  private evaluateTriggers(dt: number) {
    for (const tr of this.triggers) {
      if (tr.pendingTimer !== null) {
        tr.pendingTimer -= dt;
        if (tr.pendingTimer <= 0) {
          tr.pendingTimer = null;
          tr.fired = true;
          this.fireAction(tr.action);
        }
      }

      if (tr.once && (tr.fired || tr.pendingTimer !== null)) continue;
      const inside = this.aabb(
        this.px,
        this.py,
        PLAYER_W,
        PLAYER_H,
        tr.x,
        tr.y,
        tr.w,
        tr.h
      );
      if (inside && !tr.insidePrev) {
        if (tr.delay > 0) {
          tr.pendingTimer = tr.delay;
        } else {
          tr.fired = true;
          this.fireAction(tr.action);
        }
      }
      tr.insidePrev = inside;
    }
  }

  private fireAction(action: TriggerAction) {
    switch (action.type) {
      case 'flip_gravity':
        if (this.gravityDir !== action.gravityDir) {
          this.gravityDir = action.gravityDir;
          soundEngine.playGravityFlip();
          this.showToast(
            action.gravityDir === -1 ? 'Gravity Flipped!' : 'Gravity Restored!',
            1.4
          );
        }
        break;
      case 'toggle_gravity':
        this.gravityDir = this.gravityDir === 1 ? -1 : 1;
        soundEngine.playGravityFlip();
        break;
      case 'reverse_controls':
        this.controlsReversed = action.enabled;
        soundEngine.playTrap();
        if (action.enabled) {
          this.showToast('Controls Reversed!', 1.8);
        } else {
          this.showToast('Controls Normal', 1.2);
        }
        break;
      case 'move_door':
        this.doorTarget = { x: action.targetX, y: action.targetY };
        soundEngine.playTrap();
        break;
      case 'activate_tag':
        this.activateByTag(action.tag);
        break;
      case 'toast':
        this.showToast(action.text, 1.8);
        break;
    }
  }

  private activateByTag(tag: string) {
    soundEngine.playTrap();
    for (const p of this.platforms) {
      if (p.tag === tag) {
        p.activated = true;
        if (
          (p.kind === 'crumble' || p.kind === 'falling') &&
          p.state === 'idle'
        ) {
          p.state = 'shaking';
          p.timer = p.delay ?? 0.08;
        }
      }
    }
    for (const s of this.spikes) {
      if (s.tag === tag) {
        s.triggered = true;
      }
    }
  }

  private evaluateSprings(gravDir: 1 | -1) {
    for (const sp of this.springs) {
      if (
        this.aabb(this.px, this.py, PLAYER_W, PLAYER_H, sp.x, sp.y, sp.w, sp.h)
      ) {
        this.vy = sp.power * gravDir;
        this.onGround = false;
        this.coyoteTimer = 0;
        sp.compressTimer = 0.22;
        this.squashX = 0.76;
        this.squashY = 1.3;
        soundEngine.playSpring();
        this.spawnDust(sp.x + sp.w / 2, sp.y, 7, '#34D399');
      }
    }
  }

  private evaluateCheckpoints(gravDir: 1 | -1) {
    if (!this.level.checkpoints) return;
    this.level.checkpoints.forEach((cp, idx) => {
      if (this.checkpointIndex >= idx) return;
      if (
        this.aabb(this.px, this.py, PLAYER_W, PLAYER_H, cp.x, cp.y, 28, 36)
      ) {
        this.checkpointIndex = idx;
        this.checkpointReached = true;
        this.respawnPoint = {
          x: cp.x + 4,
          y: gravDir === 1 ? cp.y + 36 - PLAYER_H : cp.y,
        };
        this.keyAtCheckpoint = this.hasKey;
        this.gravityAtCheckpoint = this.gravityDir;
        this.reverseAtCheckpoint = this.controlsReversed;
        soundEngine.playCheckpoint();
        this.showToast('Checkpoint Saved!', 1.5);
        this.spawnDust(cp.x + 14, cp.y + 10, 12, '#34D399');
      }
    });
  }

  private evaluateKeys() {
    if (!this.level.keys || this.keyCollected) return;
    for (const k of this.level.keys) {
      if (
        this.aabb(this.px, this.py, PLAYER_W, PLAYER_H, k.x, k.y, 24, 24)
      ) {
        this.hasKey = true;
        this.keyCollected = true;
        soundEngine.playKey();
        this.spawnDust(k.x + 12, k.y + 12, 12, '#FBBF24');
        if (k.activateTag) {
          this.activateByTag(k.activateTag);
        }
        if (k.toast) {
          this.showToast(k.toast, 2.2);
        }
      }
    }
  }

  private evaluateHazards(): boolean {
    for (const s of this.spikes) {
      if (s.kind === 'hidden' && (!s.triggered || s.popProgress < 0.35)) {
        continue;
      }
      const padX = 4;
      const padY = 4;
      if (
        this.aabb(
          this.px + 2,
          this.py + 2,
          PLAYER_W - 4,
          PLAYER_H - 4,
          s.currX + padX,
          s.currY + padY,
          Math.max(4, s.w - padX * 2),
          Math.max(4, s.h - padY)
        )
      ) {
        this.killPlayer();
        return true;
      }
    }

    for (const saw of this.saws) {
      const closestX = Math.max(
        this.px + 2,
        Math.min(saw.currX, this.px + PLAYER_W - 2)
      );
      const closestY = Math.max(
        this.py + 2,
        Math.min(saw.currY, this.py + PLAYER_H - 2)
      );
      const dist = Math.hypot(saw.currX - closestX, saw.currY - closestY);
      if (dist < saw.radius - 3) {
        this.killPlayer('Sliced!');
        return true;
      }
    }
    return false;
  }

  private evaluateDoors() {
    for (const fd of this.fakeDoors) {
      if (fd.gone) continue;
      if (
        this.aabb(
          this.px,
          this.py,
          PLAYER_W,
          PLAYER_H,
          fd.x + 4,
          fd.y + 4,
          24,
          40
        )
      ) {
        soundEngine.playFakeDoor();
        if (fd.outcome === 'spikes') {
          fd.triggered = true;
          this.killPlayer(fd.label ?? 'Fake door!');
          return;
        } else if (fd.outcome === 'teleport_start') {
          this.px = this.respawnPoint.x;
          this.py = this.respawnPoint.y;
          this.vx = 0;
          this.vy = 0;
          this.shakeScreen(0.18, 4);
          this.showToast(fd.label ?? 'Nope! Back to start!', 1.8);
          this.spawnDust(fd.x + 16, fd.y + 23, 12, '#FB7185');
          return;
        } else if (fd.outcome === 'vanish_laugh') {
          fd.gone = true;
          this.showToast(fd.label ?? 'NOPE!', 1.6);
          this.spawnDust(fd.x + 16, fd.y + 23, 10, '#A78BFA');
        }
      }
    }

    if (
      this.aabb(
        this.px,
        this.py,
        PLAYER_W,
        PLAYER_H,
        this.doorPos.x + 4,
        this.doorPos.y + 4,
        24,
        40
      )
    ) {
      if (this.level.door.requiresKey && !this.hasKey) {
        this.showToast('Door is locked! Find the key.', 1.4);
        return;
      }
      this.won = true;
      this.winTimer = this.winDuration;
      this.showToast('LEVEL CLEAR!', 1.0);
      soundEngine.playWin();
      const confettiColors = ['#10B981', '#FBBF24', '#F5EFE6', '#38BDF8'];
      for (let i = 0; i < 24; i++) {
        const angle = (Math.PI * 2 * i) / 24;
        const spd = 80 + Math.random() * 180;
        this.particles.push({
          x: this.doorPos.x + 16,
          y: this.doorPos.y + 23,
          vx: Math.cos(angle) * spd,
          vy: Math.sin(angle) * spd - 60,
          size: 4,
          color: confettiColors[i % confettiColors.length],
          life: 0.55,
          maxLife: 0.55,
          gravity: 340,
        });
      }
      this.pushHud(true);
    }
  }

  private killPlayer(customToast?: string) {
    if (this.dead || this.won) return;
    this.dead = true;
    this.deathTimer = 0.52;
    this.levelDeaths += 1;
    this.totalDeaths += 1;
    if (this.mode === 'CHALLENGE') {
      this.livesRemaining = Math.max(0, this.livesRemaining - 1);
    }
    this.callbacks.onDeathRecorded();
    soundEngine.playDeath();
    this.shakeScreen(0.24, 6);

    const quip =
      customToast ?? DEATH_QUIPS[Math.floor(Math.random() * DEATH_QUIPS.length)];
    this.showToast(quip, 1.3);

    const colors = ['#F43F5E', '#FB7185', '#FDE047', '#F5EFE6'];
    for (let i = 0; i < 20; i++) {
      const angle = (Math.PI * 2 * i) / 20 + Math.random() * 0.3;
      const speed = 90 + Math.random() * 210;
      this.particles.push({
        x: this.px + PLAYER_W / 2,
        y: this.py + PLAYER_H / 2,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 60,
        size: 4 + Math.floor(Math.random() * 4),
        color: colors[i % colors.length],
        life: 0.5 + Math.random() * 0.25,
        maxLife: 0.75,
        gravity: 650,
      });
    }
    this.pushHud(true);
  }

  private shakeScreen(duration: number, intensity: number) {
    this.shakeTimer = duration;
    this.shakeIntensity = intensity;
  }

  private spawnDust(x: number, y: number, count: number, color: string) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 14,
        y: y + (Math.random() - 0.5) * 8,
        vx: (Math.random() - 0.5) * 130,
        vy: -30 - Math.random() * 110,
        size: 3 + Math.floor(Math.random() * 3),
        color,
        life: 0.32 + Math.random() * 0.2,
        maxLife: 0.52,
        gravity: 300,
      });
    }
  }

  private updateParticles(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      pt.vy += pt.gravity * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
    }
  }

  private aabb(
    ax: number,
    ay: number,
    aw: number,
    ah: number,
    bx: number,
    by: number,
    bw: number,
    bh: number
  ): boolean {
    return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
  }

  private pushHud(force: boolean, gravInverted = this.gravityDir === -1) {
    const now = typeof performance !== 'undefined' ? performance.now() : 0;
    if (!force && now - this.lastHudPush < 90) return;
    this.lastHudPush = now;
    this.callbacks.onHudUpdate({
      levelId: this.level.id,
      levelName: this.level.name,
      tier: this.level.tier,
      levelDeaths: this.levelDeaths,
      totalDeaths: this.totalDeaths,
      elapsedMs: Math.round(this.elapsedMs),
      livesRemaining: this.livesRemaining,
      mode: this.mode,
      hasKey: this.hasKey,
      needsKey: Boolean(this.level.door.requiresKey),
      checkpointReached: this.checkpointReached,
      gravityInverted: gravInverted,
      controlsReversed: this.controlsReversed,
      trollToast: this.trollToast,
    });
  }

  // =========================================================================
  // MINIMALIST 2D PIXEL RENDERER
  // =========================================================================
  public render(ctx: CanvasRenderingContext2D) {
    const theme = TIER_THEMES[this.level.tier];
    ctx.imageSmoothingEnabled = false;

    const grad = ctx.createLinearGradient(0, 0, 0, VIEWPORT_H);
    grad.addColorStop(0, theme.bgTop);
    grad.addColorStop(1, theme.bgBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEWPORT_W, VIEWPORT_H);

    ctx.fillStyle = 'rgba(255,255,255,0.025)';
    const gridOffset = Math.floor((this.camX * 0.35) % 64);
    for (let gx = -gridOffset; gx < VIEWPORT_W; gx += 64) {
      for (let gy = 0; gy < VIEWPORT_H; gy += 64) {
        ctx.fillRect(gx, gy, 30, 30);
        ctx.fillRect(gx + 32, gy + 32, 30, 30);
      }
    }

    ctx.save();
    let sx = 0;
    let sy = 0;
    if (this.shakeTimer > 0) {
      sx = Math.round((Math.random() - 0.5) * 2 * this.shakeIntensity);
      sy = Math.round((Math.random() - 0.5) * 2 * this.shakeIntensity);
    }
    ctx.translate(Math.round(-this.camX + sx), Math.round(-this.camY + sy));

    if (this.level.gravityZones) {
      for (const gz of this.level.gravityZones) {
        const isInv = gz.gravityScale < 0;
        ctx.fillStyle = isInv
          ? 'rgba(168, 85, 247, 0.14)'
          : 'rgba(56, 189, 248, 0.13)';
        ctx.fillRect(gz.x, gz.y, gz.w, gz.h);

        ctx.strokeStyle = isInv
          ? 'rgba(192, 132, 252, 0.35)'
          : 'rgba(125, 211, 252, 0.35)';
        ctx.setLineDash([6, 6]);
        ctx.strokeRect(gz.x + 1, gz.y + 1, gz.w - 2, gz.h - 2);
        ctx.setLineDash([]);

        ctx.fillStyle = isInv
          ? 'rgba(216, 180, 254, 0.45)'
          : 'rgba(186, 230, 253, 0.45)';
        const offset = (this.animTime * (isInv ? -45 : -22)) % 48;
        for (let x = gz.x + 24; x < gz.x + gz.w - 16; x += 64) {
          for (let y = gz.y + 48; y < gz.y + gz.h - 24; y += 64) {
            const py = y + offset;
            if (py > gz.y + 12 && py < gz.y + gz.h - 12) {
              ctx.fillRect(x - 2, py - 6, 4, 12);
              ctx.fillRect(x - 5, py - (isInv ? 3 : 0), 10, 3);
            }
          }
        }
      }
    }

    for (const p of this.platforms) {
      if (p.kind === 'moving' && p.endX !== undefined && p.endY !== undefined) {
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 6]);
        ctx.beginPath();
        ctx.moveTo(p.x + p.w / 2, p.y + p.h / 2);
        ctx.lineTo(p.endX + p.w / 2, p.endY + p.h / 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.lineWidth = 1;
      }
    }

    for (const p of this.platforms) {
      if (p.state === 'gone') continue;
      if (p.kind === 'invisible' && !p.revealed) continue;

      let jx = 0;
      let jy = 0;
      if (p.state === 'shaking') {
        jx = Math.round((Math.random() - 0.5) * 4);
        jy = Math.round((Math.random() - 0.5) * 3);
      }

      const rx = Math.round(p.currX + jx);
      const ry = Math.round(p.currY + jy);

      if (p.kind === 'fake' && p.revealed) {
        ctx.strokeStyle = 'rgba(255,255,255,0.35)';
        ctx.setLineDash([4, 4]);
        ctx.strokeRect(rx + 1, ry + 1, p.w - 2, p.h - 2);
        ctx.setLineDash([]);
        continue;
      }

      if (p.kind === 'invisible' && p.revealed) {
        ctx.fillStyle = 'rgba(253, 224, 71, 0.22)';
        ctx.fillRect(rx, ry, p.w, p.h);
        ctx.strokeStyle = '#FACC15';
        ctx.lineWidth = 2;
        ctx.strokeRect(rx + 1, ry + 1, p.w - 2, p.h - 2);
        ctx.lineWidth = 1;
        continue;
      }

      if (p.lethal) {
        ctx.fillStyle = '#881337';
        ctx.fillRect(rx, ry, p.w, p.h);
        ctx.fillStyle = '#E11D48';
        ctx.fillRect(rx + 4, ry + 4, p.w - 8, p.h - 8);
        ctx.fillStyle = '#FFE4E6';
        ctx.fillRect(rx + p.w - 18, ry + p.h / 2 - 10, 6, 6);
        ctx.fillRect(rx + p.w - 18, ry + p.h / 2 + 4, 6, 6);
        continue;
      }

      ctx.fillStyle = theme.tileMain;
      ctx.fillRect(rx, ry, p.w, p.h);

      ctx.fillStyle = theme.tileTop;
      ctx.fillRect(rx, ry, p.w, Math.min(6, p.h));

      ctx.fillStyle = theme.tileBorder;
      ctx.fillRect(rx, ry + p.h - 3, p.w, 3);
      ctx.fillRect(rx, ry, 2, p.h);
      ctx.fillRect(rx + p.w - 2, ry, 2, p.h);
      for (let bx = rx + 32; bx < rx + p.w - 4; bx += 32) {
        ctx.fillRect(bx, ry + 6, 2, p.h - 9);
      }

      if (p.kind === 'crumble' && p.state === 'shaking') {
        ctx.fillStyle = '#181412';
        ctx.fillRect(rx + p.w * 0.3, ry, 3, p.h * 0.6);
        ctx.fillRect(rx + p.w * 0.65, ry + 4, 3, p.h * 0.7);
      }
    }

    if (this.level.checkpoints) {
      this.level.checkpoints.forEach((cp, idx) => {
        const active = this.checkpointIndex >= idx;
        ctx.fillStyle = '#D6D3D1';
        ctx.fillRect(cp.x + 4, cp.y, 4, 36);
        ctx.fillStyle = active ? '#10B981' : '#64748B';
        const wave = active ? Math.sin(this.animTime * 8) * 2 : 0;
        ctx.fillRect(cp.x + 8, cp.y + 2 + wave, 18, 12);
        ctx.fillStyle = '#F8FAFC';
        ctx.fillRect(cp.x + 2, cp.y - 2, 8, 4);
      });
    }

    if (this.level.keys && !this.keyCollected) {
      for (const k of this.level.keys) {
        const bob = Math.sin(this.animTime * 4) * 3;
        const kx = Math.round(k.x);
        const ky = Math.round(k.y + bob);
        ctx.fillStyle = '#FBBF24';
        ctx.fillRect(kx + 4, ky + 4, 10, 10);
        ctx.fillStyle = '#FEF3C7';
        ctx.fillRect(kx + 7, ky + 7, 4, 4);
        ctx.fillStyle = '#FBBF24';
        ctx.fillRect(kx + 14, ky + 8, 10, 4);
        ctx.fillRect(kx + 20, ky + 12, 3, 4);
        ctx.fillRect(kx + 16, ky + 12, 3, 3);
      }
    }

    for (const sp of this.springs) {
      const compressed = sp.compressTimer > 0;
      const topOffset = compressed ? 5 : 0;
      ctx.fillStyle = '#475569';
      ctx.fillRect(sp.x + 4, sp.y + 8, sp.w - 8, 6);
      ctx.fillStyle = '#94A3B8';
      ctx.fillRect(sp.x + 8, sp.y + 4 + topOffset, sp.w - 16, 4);
      ctx.fillStyle = '#10B981';
      ctx.fillRect(sp.x, sp.y + topOffset, sp.w, 5);
      ctx.fillStyle = '#A7F3D0';
      ctx.fillRect(sp.x + 2, sp.y + topOffset, sp.w - 4, 2);
    }

    for (const fd of this.fakeDoors) {
      if (fd.gone) continue;
      this.drawDoor(ctx, fd.x, fd.y, false, fd.triggered);
    }
    this.drawDoor(
      ctx,
      Math.round(this.doorPos.x),
      Math.round(this.doorPos.y),
      Boolean(this.level.door.requiresKey && !this.hasKey),
      false
    );

    for (const s of this.spikes) {
      if (s.kind === 'hidden' && !s.triggered) continue;
      const prog = s.kind === 'hidden' ? s.popProgress : 1;
      const shakeX =
        s.kind === 'falling' && s.fallingState === 'shaking'
          ? Math.round((Math.random() - 0.5) * 4)
          : 0;
      this.drawSpikes(ctx, s.currX + shakeX, s.currY, s.w, s.h, s.dir, prog);
    }

    for (const s of this.saws) {
      this.drawSaw(ctx, s.currX, s.currY, s.radius, s.angle);
    }

    if (!this.dead) {
      const winScale = this.won
        ? Math.max(0.1, this.winTimer / this.winDuration)
        : 1;
      this.drawPlayer(ctx, winScale);
    }

    for (const pt of this.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.size, pt.size);
    }
    ctx.globalAlpha = 1;

    if (this.trollToast) {
      ctx.font = 'bold 14px "Pixelify Sans", monospace';
      const textW = ctx.measureText(this.trollToast).width;
      const boxW = textW + 20;
      const boxH = 26;
      const tx = Math.max(
        this.camX + 12,
        Math.min(
          this.camX + VIEWPORT_W - boxW - 12,
          this.px + PLAYER_W / 2 - boxW / 2
        )
      );
      const ty = Math.max(40, this.py - 38);
      ctx.fillStyle = 'rgba(19, 17, 23, 0.9)';
      ctx.fillRect(Math.round(tx), Math.round(ty), Math.round(boxW), boxH);
      ctx.strokeStyle = this.won ? '#10B981' : theme.accent;
      ctx.strokeRect(
        Math.round(tx) + 0.5,
        Math.round(ty) + 0.5,
        Math.round(boxW) - 1,
        boxH - 1
      );
      ctx.fillStyle = '#F5EFE6';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        this.trollToast,
        Math.round(tx + boxW / 2),
        Math.round(ty + boxH / 2 + 1)
      );
    }

    ctx.restore();
  }

  private drawDoor(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    locked: boolean,
    spiked: boolean
  ) {
    ctx.fillStyle = '#292524';
    ctx.fillRect(x, y, 32, 46);
    ctx.fillStyle = locked ? '#64748B' : '#F59E0B';
    ctx.fillRect(x + 3, y + 3, 26, 43);
    ctx.fillStyle = locked ? '#1E293B' : '#18181B';
    ctx.fillRect(x + 6, y + 6, 20, 40);

    if (locked) {
      ctx.fillStyle = '#FBBF24';
      ctx.fillRect(x + 11, y + 20, 10, 10);
      ctx.fillRect(x + 13, y + 16, 6, 4);
    } else {
      const pulse = 0.75 + Math.sin(this.animTime * 5) * 0.25;
      ctx.fillStyle = `rgba(251, 191, 36, ${pulse})`;
      ctx.fillRect(x + 20, y + 24, 4, 4);
      ctx.fillStyle = 'rgba(251, 191, 36, 0.16)';
      ctx.fillRect(x + 8, y + 8, 16, 36);
    }

    if (spiked) {
      this.drawSpikes(ctx, x, y + 30, 32, 16, 'up', 1);
    }
  }

  private drawSpikes(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    dir: SpikeDef['dir'],
    pop: number
  ) {
    const toothW = 16;
    const count = Math.max(1, Math.floor(w / toothW));
    const actualToothW = w / count;

    for (let i = 0; i < count; i++) {
      const sx = x + i * actualToothW;
      ctx.beginPath();
      if (dir === 'up') {
        const base = y + h;
        const tip = base - h * pop;
        ctx.moveTo(sx + 1, base);
        ctx.lineTo(sx + actualToothW / 2, tip);
        ctx.lineTo(sx + actualToothW - 1, base);
      } else if (dir === 'down') {
        const base = y;
        const tip = base + h * pop;
        ctx.moveTo(sx + 1, base);
        ctx.lineTo(sx + actualToothW / 2, tip);
        ctx.lineTo(sx + actualToothW - 1, base);
      } else if (dir === 'left') {
        ctx.moveTo(x + w, y + i * (h / count));
        ctx.lineTo(x + w - w * pop, y + (i + 0.5) * (h / count));
        ctx.lineTo(x + w, y + (i + 1) * (h / count));
      } else {
        ctx.moveTo(x, y + i * (h / count));
        ctx.lineTo(x + w * pop, y + (i + 0.5) * (h / count));
        ctx.lineTo(x, y + (i + 1) * (h / count));
      }
      ctx.closePath();
      ctx.fillStyle = '#E11D48';
      ctx.fill();
      ctx.strokeStyle = '#FFF1F2';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  private drawSaw(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    r: number,
    angle: number
  ) {
    ctx.save();
    ctx.translate(Math.round(cx), Math.round(cy));
    ctx.rotate(angle);

    ctx.fillStyle = '#E2E8F0';
    const teeth = 8;
    for (let i = 0; i < teeth; i++) {
      ctx.save();
      ctx.rotate((Math.PI * 2 * i) / teeth);
      ctx.beginPath();
      ctx.moveTo(-4, -r + 4);
      ctx.lineTo(0, -r - 3);
      ctx.lineTo(4, -r + 4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    ctx.beginPath();
    ctx.arc(0, 0, r - 3, 0, Math.PI * 2);
    ctx.fillStyle = '#475569';
    ctx.fill();
    ctx.strokeStyle = '#E11D48';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#E11D48';
    ctx.fillRect(-3, -3, 6, 6);
    ctx.restore();
  }

  private drawPlayer(ctx: CanvasRenderingContext2D, winScale: number) {
    const cx = Math.round(this.px + PLAYER_W / 2);
    const cy = Math.round(this.py + PLAYER_H / 2);

    ctx.save();
    ctx.translate(cx, cy);
    if (this.gravityDir === -1) {
      ctx.scale(1, -1);
    }
    ctx.scale(this.squashX * winScale, this.squashY * winScale);

    const w = PLAYER_W;
    const h = PLAYER_H;
    const ox = -w / 2;
    const oy = -h / 2;

    const moving = Math.abs(this.vx) > 25 && this.onGround;
    const legShift = moving ? Math.sin(this.animTime * 22) * 3 : 0;
    ctx.fillStyle = '#1E1B24';
    ctx.fillRect(ox + 4, oy + h - 5 + legShift, 5, 5);
    ctx.fillRect(ox + w - 9, oy + h - 5 - legShift, 5, 5);

    ctx.fillStyle = '#1E1B24';
    ctx.fillRect(ox, oy, w, h - 4);
    ctx.fillStyle = '#FFF7ED';
    ctx.fillRect(ox + 2, oy + 2, w - 4, h - 8);

    ctx.fillStyle = '#E11D48';
    ctx.fillRect(ox + 2, oy + 4, w - 4, 4);

    const eyeOff = this.facing === 1 ? 3 : -3;
    const blinking = this.blinkTimer < 0;
    ctx.fillStyle = '#1E1B24';
    if (blinking) {
      ctx.fillRect(ox + 6 + eyeOff, oy + 12, 4, 2);
      ctx.fillRect(ox + 13 + eyeOff, oy + 12, 4, 2);
    } else {
      ctx.fillRect(ox + 6 + eyeOff, oy + 10, 3, 5);
      ctx.fillRect(ox + 13 + eyeOff, oy + 10, 3, 5);
    }

    if (this.controlsReversed && !this.won) {
      ctx.scale(1, this.gravityDir === -1 ? -1 : 1);
      ctx.fillStyle = '#FB7185';
      ctx.font = 'bold 10px "Pixelify Sans", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('⇄ REV', 0, -h / 2 - 6);
    }

    ctx.restore();
  }
}
