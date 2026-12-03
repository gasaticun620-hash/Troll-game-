import {
  BASE_GRAVITY,
  GameEngine,
  JUMP_VEL,
  MOVE_SPEED,
  PLAYER_H,
  PLAYER_W,
} from '../src/engine/gameEngine';
import { ALL_LEVELS } from '../src/levels';
import { DifficultyTier, LevelDef, PlatformDef } from '../src/types/game';

function expectedTier(id: number): DifficultyTier {
  if (id <= 10) return 'Beginner';
  if (id <= 20) return 'Easy';
  if (id <= 35) return 'Medium';
  if (id <= 50) return 'Hard';
  if (id <= 70) return 'Very Hard';
  if (id <= 90) return 'Extreme';
  return 'Professional Troll';
}

function rectsOverlap(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number
) {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

interface ReachNode {
  x: number;
  y: number;
  w: number;
  h: number;
  isCeiling?: boolean;
  isMoon?: boolean;
}

function canJump(a: ReachNode, b: ReachNode, level: LevelDef): boolean {
  // Check if A or B overlaps a low-gravity zone
  const inMoon = (n: ReachNode) =>
    (level.gravityZones ?? []).some(
      (gz) =>
        gz.gravityScale > 0 &&
        gz.gravityScale < 1 &&
        n.x + n.w > gz.x &&
        n.x < gz.x + gz.w
    );

  // Horizontal gap between intervals [a.x, a.x+a.w] and [b.x, b.x+b.w]
  const gapX = Math.max(0, b.x - (a.x + a.w), a.x - (b.x + b.w));

  // If either is a ceiling node (inverted gravity section)
  if (a.isCeiling || b.isCeiling) {
    // Player flips between floor and ceiling vertically anywhere inside horizontal overlap + air drift
    return gapX <= 155;
  }

  // Check if there is a spring on platform A
  const hasSpring = (level.springs ?? []).some(
    (sp) =>
      sp.x + (sp.w ?? 32) > a.x &&
      sp.x < a.x + a.w &&
      Math.abs(sp.y + (sp.h ?? 14) - a.y) <= 10
  );

  const g = inMoon(a) || inMoon(b) ? BASE_GRAVITY * 0.5 : BASE_GRAVITY;
  const v0 = hasSpring ? 700 : JUMP_VEL;

  // Vertical climb required (positive means B is higher than A)
  const climb = a.y - b.y;
  const maxClimb = (v0 * v0) / (2 * g) - 4; // 4px safety margin
  if (climb > maxClimb) return false;

  // Air time from a.y to b.y
  const disc = v0 * v0 - 2 * g * climb;
  if (disc < 0) return false;
  const airTime = (v0 + Math.sqrt(disc)) / g;

  // 93% safety margin on horizontal distance (plus player width ledge grace)
  const maxHoriz = airTime * MOVE_SPEED * 0.93 + PLAYER_W * 0.8;
  return gapX <= maxHoriz;
}

function buildReachNodes(level: LevelDef): ReachNode[] {
  const nodes: ReachNode[] = [];
  for (const p of level.platforms) {
    if (p.kind === 'fake' || p.lethal) continue;
    // Skip outer side walls
    if (p.x < 0 || p.x >= level.width) continue;
    // Ceiling is only walkable if level has flip_gravity -1 or inverted gravZone
    if (p.y === 0 && p.h <= 36) {
      const hasInvert =
        (level.triggers ?? []).some(
          (t) => t.action.type === 'flip_gravity' && t.action.gravityDir === -1
        ) || (level.gravityZones ?? []).some((gz) => gz.gravityScale < 0);
      if (!hasInvert) continue;
      nodes.push({ x: p.x, y: p.y + p.h, w: p.w, h: p.h, isCeiling: true });
      continue;
    }

    if (p.kind === 'moving' && p.endX !== undefined && p.endY !== undefined) {
      // Sample start, midpoint, and end of moving platform
      for (const t of [0, 0.5, 1]) {
        nodes.push({
          x: p.x + (p.endX - p.x) * t,
          y: p.y + (p.endY - p.y) * t,
          w: p.w,
          h: p.h,
        });
      }
    } else {
      nodes.push({ x: p.x, y: p.y, w: p.w, h: p.h });
    }
  }
  return nodes;
}

function findNodeSupportingPoint(
  nodes: ReachNode[],
  px: number,
  py: number,
  pw: number,
  ph: number
): number {
  let best = -1;
  let bestDist = Infinity;
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    if (n.isCeiling) continue;
    if (px + pw > n.x - 4 && px < n.x + n.w + 4) {
      const dist = Math.abs(py + ph - n.y);
      if (dist <= 40 && dist < bestDist) {
        bestDist = dist;
        best = i;
      }
    }
  }
  return best;
}

function verifyLevel(level: LevelDef): string[] {
  const errors: string[] = [];

  if (level.tier !== expectedTier(level.id)) {
    errors.push(`Wrong tier ${level.tier}, expected ${expectedTier(level.id)}`);
  }

  // Check tag references
  const taggedEntities = new Set<string>();
  level.platforms.forEach((p) => p.tag && taggedEntities.add(p.tag));
  level.spikes.forEach((s) => s.tag && taggedEntities.add(s.tag));

  for (const t of level.triggers ?? []) {
    if (t.action.type === 'activate_tag' && !taggedEntities.has(t.action.tag)) {
      errors.push(`Trigger references missing tag "${t.action.tag}"`);
    }
  }
  for (const k of level.keys ?? []) {
    if (k.activateTag && !taggedEntities.has(k.activateTag)) {
      errors.push(`Key references missing tag "${k.activateTag}"`);
    }
  }

  if (level.door.requiresKey && (!level.keys || level.keys.length === 0)) {
    errors.push('Door requiresKey but level has no keys');
  }

  // Check spawn not inside solid walls or static hazards
  const sx = level.spawn.x;
  const sy = level.spawn.y;
  if (sx < 0 || sx + PLAYER_W > level.width || sy < 0 || sy + PLAYER_H > level.height) {
    errors.push('Spawn out of level bounds');
  }
  for (const p of level.platforms) {
    if (p.kind === 'fake' || p.kind === 'invisible') continue;
    if (rectsOverlap(sx, sy, PLAYER_W, PLAYER_H, p.x, p.y, p.w, p.h)) {
      errors.push(`Spawn overlaps platform at (${p.x},${p.y})`);
    }
  }
  for (const sp of level.spikes) {
    if (sp.kind === 'static' && rectsOverlap(sx, sy, PLAYER_W, PLAYER_H, sp.x, sp.y, sp.w, sp.h)) {
      errors.push('Spawn overlaps static spike');
    }
  }

  // Check checkpoints not inside solid walls, hazards, or chasing-wall endpoints
  for (const cp of level.checkpoints ?? []) {
    if (cp.x < 0 || cp.x + 28 > level.width) {
      errors.push(`Checkpoint out of bounds at x=${cp.x}`);
    }
    for (const p of level.platforms) {
      if (p.kind === 'fake' || p.kind === 'invisible') continue;
      if (rectsOverlap(cp.x, cp.y, 28, 36, p.x, p.y, p.w, p.h)) {
        errors.push(`Checkpoint (${cp.x},${cp.y}) overlaps platform (${p.x},${p.y})`);
      }
      if (
        p.kind === 'moving' &&
        p.lethal &&
        p.endX !== undefined &&
        p.endY !== undefined &&
        rectsOverlap(cp.x, cp.y, 28, 36, p.endX, p.endY, p.w, p.h)
      ) {
        errors.push(`Checkpoint (${cp.x},${cp.y}) overlapped by crusher end (${p.endX},${p.endY})`);
      }
    }
  }

  // Check chasing/moving walls speed is fair
  for (const p of level.platforms) {
    if (p.kind === 'moving' && p.lethal && (p.speed ?? 100) > 200 && p.x !== p.endX) {
      errors.push(`Horizontal lethal wall speed ${p.speed} too fast vs player 245`);
    }
  }

  // Check fake doors do not overlap real door
  for (const fd of level.fakeDoors ?? []) {
    if (rectsOverlap(fd.x, fd.y, 32, 46, level.door.x, level.door.y, 32, 46)) {
      errors.push(`Fake door (${fd.x},${fd.y}) overlaps real door (${level.door.x},${level.door.y})`);
    }
  }

  // Check invisible head-bonk blocks do not block takeoff jumps over floor-level spikes
  for (const p of level.platforms) {
    if (p.kind !== 'invisible') continue;
    for (const s of level.spikes) {
      if (s.kind === 'static' && s.dir === 'up' && s.y < 400) {
        const blocksTakeoff = p.x + p.w > s.x - 26 && p.x < s.x + s.w;
        const tooLow = p.y + p.h > s.y - 68 && p.y < s.y;
        if (blocksTakeoff && tooLow) {
          errors.push(`Invisible block (${p.x},${p.y}) blocks takeoff over spike (${s.x},${s.y})`);
        }
      }
    }
  }

  // Check door positions (initial, runAwayTarget, move_door triggers)
  const doorPositions: Array<{ label: string; x: number; y: number }> = [
    { label: 'door', x: level.door.x, y: level.door.y },
  ];
  if (
    level.door.runAwayTargetX !== undefined &&
    level.door.runAwayTargetY !== undefined
  ) {
    doorPositions.push({
      label: 'runAwayDoor',
      x: level.door.runAwayTargetX,
      y: level.door.runAwayTargetY,
    });
  }
  for (const t of level.triggers ?? []) {
    if (t.action.type === 'move_door') {
      doorPositions.push({
        label: 'moveDoorTrigger',
        x: t.action.targetX,
        y: t.action.targetY,
      });
    }
  }

  const nodes = buildReachNodes(level);
  const spawnNode = findNodeSupportingPoint(nodes, sx, sy, PLAYER_W, PLAYER_H);
  if (spawnNode === -1) {
    errors.push('No supporting platform under spawn');
  } else {
    // BFS reachability graph
    const visited = new Set<number>([spawnNode]);
    const queue = [spawnNode];
    while (queue.length > 0) {
      const curr = queue.shift()!;
      for (let next = 0; next < nodes.length; next++) {
        if (visited.has(next)) continue;
        if (canJump(nodes[curr], nodes[next], level)) {
          visited.add(next);
          queue.push(next);
        }
      }
    }

    // Check every checkpoint reachable
    for (const cp of level.checkpoints ?? []) {
      const cpNode = findNodeSupportingPoint(nodes, cp.x, cp.y, 28, 36);
      if (cpNode === -1 || !visited.has(cpNode)) {
        errors.push(`Checkpoint at (${cp.x},${cp.y}) is unreachable`);
      }
    }

    // Check every key reachable
    for (const k of level.keys ?? []) {
      // Key can be on floor OR ceiling (gravity-flipped)
      const floorNode = findNodeSupportingPoint(nodes, k.x, k.y, 24, 36);
      const ceilReachable = nodes.some(
        (n, idx) =>
          visited.has(idx) &&
          n.isCeiling &&
          k.x + 24 > n.x &&
          k.x < n.x + n.w
      );
      if ((floorNode === -1 || !visited.has(floorNode)) && !ceilReachable) {
        errors.push(`Key at (${k.x},${k.y}) is unreachable`);
      }
    }

    // Check every door target is inside bounds, not inside solid wall, and reachable
    for (const dp of doorPositions) {
      if (dp.x < 0 || dp.x + 32 > level.width || dp.y < 0 || dp.y + 46 > level.height) {
        errors.push(`${dp.label} out of bounds at (${dp.x},${dp.y})`);
      }
      for (const p of level.platforms) {
        if (p.kind === 'fake' || p.kind === 'invisible') continue;
        if (rectsOverlap(dp.x + 2, dp.y + 2, 28, 42, p.x, p.y, p.w, p.h)) {
          errors.push(`${dp.label} (${dp.x},${dp.y}) overlaps platform (${p.x},${p.y})`);
        }
      }
      const doorNode = findNodeSupportingPoint(nodes, dp.x, dp.y, 32, 46);
      if (doorNode === -1 || !visited.has(doorNode)) {
        errors.push(`${dp.label} at (${dp.x},${dp.y}) is unreachable`);
      }
    }
  }

  // Headless GameEngine simulation sanity check
  try {
    const engine = new GameEngine(level, 'NORMAL', 0, {
      onLevelComplete: () => {},
      onDeathRecorded: () => {},
      onGameOver: () => {},
      onHudUpdate: () => {},
    });
    for (let f = 0; f < 90; f++) {
      engine.update(1 / 60, {
        left: false,
        right: f >= 10 && f < 50,
        jump: f === 20,
        jumpJustPressed: f === 20,
      });
      const b = engine.getPlayerBounds();
      if (Number.isNaN(b.x) || Number.isNaN(b.y)) {
        errors.push(`NaN player position at frame ${f}`);
        break;
      }
    }
  } catch (err) {
    errors.push(`Engine simulation threw: ${(err as Error).message}`);
  }

  return errors;
}

function main() {
  console.log(`Verifying ${ALL_LEVELS.length} levels...`);
  if (ALL_LEVELS.length !== 100) {
    console.error(`Expected 100 levels, found ${ALL_LEVELS.length}`);
    process.exit(1);
  }

  const seenNames = new Set<string>();
  let totalErrors = 0;

  for (let i = 0; i < ALL_LEVELS.length; i++) {
    const lvl = ALL_LEVELS[i];
    const errs = verifyLevel(lvl);
    if (lvl.id !== i + 1) {
      errs.push(`Level ID mismatch: got ${lvl.id}, expected ${i + 1}`);
    }
    if (seenNames.has(lvl.name)) {
      errs.push(`Duplicate level name "${lvl.name}"`);
    }
    seenNames.add(lvl.name);

    if (errs.length > 0) {
      totalErrors += errs.length;
      console.error(`Level ${lvl.id} (${lvl.name}):`);
      errs.forEach((e) => console.error(`  - ${e}`));
    }
  }

  if (totalErrors > 0) {
    console.error(`\nVerification FAILED with ${totalErrors} issues.`);
    process.exit(1);
  } else {
    console.log('ALL 100 LEVELS PASSED PHYSICS, REACHABILITY, AND SIMULATION CHECKS!');
  }
}

main();
