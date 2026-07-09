import { TILE, MAZE_X, MAZE_Y, TILE_CX, TILE_CY, DIR_UP, DIR_DOWN, DIR_LEFT, DIR_RIGHT, LURE_SPEED, LURE_DETECT_MIN, LURE_DETECT_BRIGHT, LURE_LINGER, LURE_TELL_RANGE, LISTENER_PATROL_SPEED, LISTENER_TOP_SPEED, LISTENER_ACCEL, LISTENER_TURN_SPEED, LISTENER_SENSE_RANGE, LISTENER_HUNT_DURATION, LISTENER_PULSE_INTERVAL, FLAREFISH_SPEED, FLARE_INTERVAL, FLARE_CHARGE, FLARE_DURATION, FLARE_RADIUS, FLARE_HUNT_DURATION, DEPTH_SPEED_SCALE, DEPTH_SPEED_CAP, COLORS, SONAR_MARK_DURATION } from './constants';
import { MazeData, isOpen, isWalkable, isPredatorWalkable, isDenTile, wrapX, T_WALL, T_OPEN, T_GATE, T_DEN, DIR_DX, DIR_DY, gridDist } from './maze';
import { Player, InkCloud, isInInkCloud, isLineBlockedByInk } from './player';
import { VisibilityMap, isVisibleInSonar, applyFlareReveal } from './visibility';

export const PRED_PATROL = 0;
export const PRED_HUNT = 1;

export const PRED_LURE = 0;
export const PRED_LISTENER = 1;
export const PRED_FLAREFISH = 2;

export interface Predator {
  type: number;
  x: number;
  y: number;
  tileX: number;
  tileY: number;
  dir: number;
  speed: number;
  baseSpeed: number;
  state: number;
  stateTimer: number;
  fixX: number;
  fixY: number;
  animFrame: number;
  animTimer: number;
  inDen: boolean;
  releaseTime: number;
  lingerTimer: number;
  flareTimer: number;
  flarePhase: number;
  pulseTimer: number;
  huntSpeed: number;
}

const DIRS = [DIR_UP, DIR_DOWN, DIR_LEFT, DIR_RIGHT];

function randomDir(): number {
  return DIRS[Math.floor(Math.random() * 4)];
}

function getOpenDirs(grid: number[][], c: number, r: number, wrapRow: number): number[] {
  const result: number[] = [];
  for (const d of DIRS) {
    const nc = wrapX(c + DIR_DX[d], wrapRow, r + DIR_DY[d]);
    const nr = r + DIR_DY[d];
    if (isPredatorWalkable(grid, nc, nr)) {
      result.push(d);
    }
  }
  return result;
}

export function createPredators(maze: MazeData, depth: number): Predator[] {
  const speedMul = Math.min(1 + DEPTH_SPEED_SCALE * (depth - 1), DEPTH_SPEED_CAP);

  const lure: Predator = {
    type: PRED_LURE,
    x: TILE_CX(maze.gatePos[0]),
    y: TILE_CY(maze.gatePos[1]),
    tileX: maze.gatePos[0],
    tileY: maze.gatePos[1],
    dir: DIR_DOWN,
    speed: LURE_SPEED * speedMul,
    baseSpeed: LURE_SPEED * speedMul,
    state: PRED_PATROL,
    stateTimer: 0,
    fixX: 0, fixY: 0,
    animFrame: 0, animTimer: 0,
    inDen: true,
    releaseTime: 0,
    lingerTimer: 0,
    flareTimer: 0, flarePhase: 0,
    pulseTimer: 0,
    huntSpeed: 0,
  };

  const listener: Predator = {
    type: PRED_LISTENER,
    x: TILE_CX(maze.gatePos[0]),
    y: TILE_CY(maze.gatePos[1]),
    tileX: maze.gatePos[0],
    tileY: maze.gatePos[1],
    dir: DIR_DOWN,
    speed: LISTENER_PATROL_SPEED * speedMul,
    baseSpeed: LISTENER_PATROL_SPEED * speedMul,
    state: PRED_PATROL,
    stateTimer: 0,
    fixX: 0, fixY: 0,
    animFrame: 0, animTimer: 0,
    inDen: true,
    releaseTime: 5,
    lingerTimer: 0,
    flareTimer: 0, flarePhase: 0,
    pulseTimer: 0,
    huntSpeed: LISTENER_TOP_SPEED * speedMul,
  };

  const flarefish: Predator = {
    type: PRED_FLAREFISH,
    x: TILE_CX(maze.gatePos[0]),
    y: TILE_CY(maze.gatePos[1]),
    tileX: maze.gatePos[0],
    tileY: maze.gatePos[1],
    dir: DIR_DOWN,
    speed: FLAREFISH_SPEED * speedMul,
    baseSpeed: FLAREFISH_SPEED * speedMul,
    state: PRED_PATROL,
    stateTimer: 0,
    fixX: 0, fixY: 0,
    animFrame: 0, animTimer: 0,
    inDen: true,
    releaseTime: 10,
    lingerTimer: 0,
    flareTimer: FLARE_INTERVAL * 0.8,
    flarePhase: 0,
    pulseTimer: 0,
    huntSpeed: 0,
  };

  return [lure, listener, flarefish];
}

export function resetPredators(preds: Predator[], maze: MazeData, depth: number): void {
  const speedMul = Math.min(1 + DEPTH_SPEED_SCALE * (depth - 1), DEPTH_SPEED_CAP);
  for (const p of preds) {
    p.x = TILE_CX(maze.gatePos[0]);
    p.y = TILE_CY(maze.gatePos[1]);
    p.tileX = maze.gatePos[0];
    p.tileY = maze.gatePos[1];
    p.dir = DIR_DOWN;
    p.state = PRED_PATROL;
    p.stateTimer = 0;
    p.inDen = true;
    p.animFrame = 0;
    p.animTimer = 0;
    p.lingerTimer = 0;
    p.flareTimer = FLARE_INTERVAL * 0.8;
    p.flarePhase = 0;
    p.pulseTimer = 0;
    p.speed = p.baseSpeed * speedMul / (p.baseSpeed / (p.type === PRED_LURE ? LURE_SPEED : p.type === PRED_LISTENER ? LISTENER_PATROL_SPEED : FLAREFISH_SPEED));
    p.baseSpeed = p.type === PRED_LURE ? LURE_SPEED : p.type === PRED_LISTENER ? LISTENER_PATROL_SPEED : FLAREFISH_SPEED;
    p.baseSpeed *= speedMul;
    p.speed = p.baseSpeed;
    if (p.type === PRED_LISTENER) {
      p.huntSpeed = LISTENER_TOP_SPEED * speedMul;
    }
  }
  preds[0].releaseTime = 0;
  preds[1].releaseTime = 5;
  preds[2].releaseTime = 10;
}

function moveToward(pred: Predator, maze: MazeData, targetX: number, targetY: number, dt: number): void {
  const tc = Math.round((pred.x - MAZE_X - TILE / 2) / TILE);
  const tr = Math.round((pred.y - MAZE_Y - TILE / 2) / TILE);
  const atCenter = Math.abs(pred.x - TILE_CX(tc)) < 1 && Math.abs(pred.y - TILE_CY(tr)) < 1;

  if (atCenter) {
    pred.tileX = tc;
    pred.tileY = tr;

    const openDirs = getOpenDirs(maze.grid, tc, tr, maze.wrapRow);

    let bestDir = pred.dir;
    let bestDist = Infinity;

    const revDir = pred.dir === DIR_UP ? DIR_DOWN : pred.dir === DIR_DOWN ? DIR_UP : pred.dir === DIR_LEFT ? DIR_RIGHT : DIR_LEFT;

    for (const d of openDirs) {
      const nc = tc + DIR_DX[d];
      const nr = tr + DIR_DY[d];
      const dist = gridDist(nc, nr, targetX, targetY);
      if (dist < bestDist && d !== revDir) {
        bestDist = dist;
        bestDir = d;
      }
    }

    if (bestDist === Infinity) {
      bestDir = openDirs.length > 0 ? openDirs[Math.floor(Math.random() * openDirs.length)] : pred.dir;
    }

    pred.dir = bestDir;
  }

  const fwdX = pred.tileX + DIR_DX[pred.dir];
  const fwdY = pred.tileY + DIR_DY[pred.dir];
  const wfwdX = wrapX(fwdX, maze.wrapRow, fwdY);

  if (isWalkable(maze.grid, wfwdX, fwdY)) {
    let targetTileX = TILE_CX(wfwdX);
    let targetTileY = TILE_CY(fwdY);

    if (pred.dir === DIR_LEFT) pred.x -= pred.speed * dt;
    else if (pred.dir === DIR_RIGHT) pred.x += pred.speed * dt;
    else if (pred.dir === DIR_UP) pred.y -= pred.speed * dt;
    else if (pred.dir === DIR_DOWN) pred.y += pred.speed * dt;

    if (pred.dir === DIR_LEFT && pred.x <= targetTileX) pred.x = targetTileX;
    if (pred.dir === DIR_RIGHT && pred.x >= targetTileX) pred.x = targetTileX;
    if (pred.dir === DIR_UP && pred.y <= targetTileY) pred.y = targetTileY;
    if (pred.dir === DIR_DOWN && pred.y >= targetTileY) pred.y = targetTileY;
  }

  pred.animTimer += dt;
  if (pred.animTimer >= 0.14) {
    pred.animTimer = 0;
    pred.animFrame = (pred.animFrame + 1) % 2;
  }
}

function wander(pred: Predator, maze: MazeData, dt: number): void {
  const tc = Math.round((pred.x - MAZE_X - TILE / 2) / TILE);
  const tr = Math.round((pred.y - MAZE_Y - TILE / 2) / TILE);

  if (pred.type === PRED_LISTENER) {
    pred.speed += (pred.baseSpeed - pred.speed) * dt * 2;
  }

  const atCenter = Math.abs(pred.x - TILE_CX(tc)) < 1 && Math.abs(pred.y - TILE_CY(tr)) < 1;

  if (atCenter) {
    pred.tileX = tc;
    pred.tileY = tr;

    const openDirs = getOpenDirs(maze.grid, tc, tr, maze.wrapRow);
    const revDir = pred.dir === DIR_UP ? DIR_DOWN : pred.dir === DIR_DOWN ? DIR_UP : pred.dir === DIR_LEFT ? DIR_RIGHT : DIR_LEFT;
    const filtered = openDirs.filter(d => d !== revDir);

    if (filtered.length > 0) {
      pred.dir = filtered[Math.floor(Math.random() * filtered.length)];
    } else if (openDirs.length > 0) {
      pred.dir = openDirs[Math.floor(Math.random() * openDirs.length)];
    }
  }

  const fwdX = pred.tileX + DIR_DX[pred.dir];
  const fwdY = pred.tileY + DIR_DY[pred.dir];
  const wfwdX = wrapX(fwdX, maze.wrapRow, fwdY);

  if (isWalkable(maze.grid, wfwdX, fwdY)) {
    if (pred.dir === DIR_LEFT) pred.x -= pred.speed * dt;
    else if (pred.dir === DIR_RIGHT) pred.x += pred.speed * dt;
    else if (pred.dir === DIR_UP) pred.y -= pred.speed * dt;
    else if (pred.dir === DIR_DOWN) pred.y += pred.speed * dt;

    const targetTileX = TILE_CX(wfwdX);
    const targetTileY = TILE_CY(fwdY);
    if (pred.dir === DIR_LEFT && pred.x <= targetTileX) pred.x = targetTileX;
    if (pred.dir === DIR_RIGHT && pred.x >= targetTileX) pred.x = targetTileX;
    if (pred.dir === DIR_UP && pred.y <= targetTileY) pred.y = targetTileY;
    if (pred.dir === DIR_DOWN && pred.y >= targetTileY) pred.y = targetTileY;
  }

  pred.animTimer += dt;
  if (pred.animTimer >= 0.14) {
    pred.animTimer = 0;
    pred.animFrame = (pred.animFrame + 1) % 2;
  }
}

function lineOfSightToPlayer(pred: Predator, player: Player, maze: MazeData): boolean {
  const pc = Math.round((pred.x - MAZE_X - TILE / 2) / TILE);
  const pr = Math.round((pred.y - MAZE_Y - TILE / 2) / TILE);
  const tc = Math.round((player.x - MAZE_X - TILE / 2) / TILE);
  const tr = Math.round((player.y - MAZE_Y - TILE / 2) / TILE);

  const dx = tc - pc;
  const dy = tr - pr;
  const steps = Math.max(Math.abs(dx), Math.abs(dy));
  if (steps === 0) return true;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const c = Math.round(pc + dx * t);
    const r = Math.round(pr + dy * t);
    if (maze.grid[r]?.[c] === T_WALL) return false;
  }
  return true;
}

function distance(x1: number, y1: number, x2: number, y2: number): number {
  return Math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2);
}

export function updatePredators(
  preds: Predator[],
  maze: MazeData,
  player: Player,
  clouds: InkCloud[],
  vis: VisibilityMap,
  dt: number,
  gameTime: number,
  sonarJustPulsed: boolean,
  sonarPulseCx: number,
  sonarPulseCy: number,
): void {
  for (const pred of preds) {
    if (pred.inDen) {
      pred.releaseTime -= dt;
      if (pred.releaseTime <= 0) {
        pred.inDen = false;
        pred.x = TILE_CX(maze.gatePos[0]);
        pred.y = TILE_CY(maze.gatePos[1]);
        pred.tileX = maze.gatePos[0];
        pred.tileY = maze.gatePos[1];
        pred.dir = DIR_DOWN;
      }
      continue;
    }

    const tc = Math.round((pred.x - MAZE_X - TILE / 2) / TILE);
    const tr = Math.round((pred.y - MAZE_Y - TILE / 2) / TILE);

    if (pred.type === PRED_LURE) {
      const dist = distance(pred.x, pred.y, player.x, player.y);
      const detectRange = LURE_DETECT_MIN + LURE_DETECT_BRIGHT * player.brightness;

      if (pred.state === PRED_PATROL) {
        if (dist <= detectRange && lineOfSightToPlayer(pred, player, maze)) {
          pred.state = PRED_HUNT;
          pred.fixX = player.tileX;
          pred.fixY = player.tileY;
          pred.stateTimer = LURE_LINGER;
        }
      } else {
        const blinded = isLineBlockedByInk(clouds, pred.x, pred.y, player.x, player.y) || isInInkCloud(clouds, pred.x, pred.y);
        if (!blinded && dist <= detectRange && lineOfSightToPlayer(pred, player, maze)) {
          pred.fixX = player.tileX;
          pred.fixY = player.tileY;
          pred.stateTimer = LURE_LINGER;
        } else {
          pred.stateTimer -= dt;
          if (pred.stateTimer <= 0) {
            pred.state = PRED_PATROL;
          }
        }
      }

      if (pred.state === PRED_HUNT) {
        moveToward(pred, maze, pred.fixX, pred.fixY, dt);
      } else {
        wander(pred, maze, dt);
      }
    } else if (pred.type === PRED_LISTENER) {
      if (sonarJustPulsed) {
        pred.state = PRED_HUNT;
        pred.fixX = sonarPulseCx;
        pred.fixY = sonarPulseCy;
        pred.stateTimer = LISTENER_HUNT_DURATION;
      }

      const dist = distance(pred.x, pred.y, player.x, player.y);
      if (dist <= LISTENER_SENSE_RANGE) {
        pred.state = PRED_HUNT;
        pred.fixX = player.tileX;
        pred.fixY = player.tileY;
        pred.stateTimer = LISTENER_HUNT_DURATION;
      }

      if (pred.state === PRED_HUNT) {
        if (pred.speed < pred.huntSpeed) {
          pred.speed += LISTENER_ACCEL * dt;
          if (pred.speed > pred.huntSpeed) pred.speed = pred.huntSpeed;
        }

        const tc2 = Math.round((pred.x - MAZE_X - TILE / 2) / TILE);
        const tr2 = Math.round((pred.y - MAZE_Y - TILE / 2) / TILE);
        const atCenter = Math.abs(pred.x - TILE_CX(tc2)) < 1 && Math.abs(pred.y - TILE_CY(tr2)) < 1;

        if (atCenter) {
          pred.tileX = tc2;
          pred.tileY = tr2;
          const openDirs = getOpenDirs(maze.grid, tc2, tr2, maze.wrapRow);
          let bestDir = pred.dir;
          let bestDist = Infinity;
          const revDir = pred.dir === DIR_UP ? DIR_DOWN : pred.dir === DIR_DOWN ? DIR_UP : pred.dir === DIR_LEFT ? DIR_RIGHT : DIR_LEFT;

          for (const d of openDirs) {
            const nc = tc2 + DIR_DX[d];
            const nr = tr2 + DIR_DY[d];
            const dist = gridDist(nc, nr, pred.fixX, pred.fixY);
            if (dist < bestDist && d !== revDir) {
              bestDist = dist;
              bestDir = d;
            }
          }
          if (bestDist === Infinity) {
            bestDir = openDirs.length > 0 ? openDirs[0] : pred.dir;
          }

          if (pred.dir !== bestDir && pred.speed > LISTENER_TURN_SPEED) {
          } else {
            pred.dir = bestDir;
          }
        }

        const fwdX = pred.tileX + DIR_DX[pred.dir];
        const fwdY = pred.tileY + DIR_DY[pred.dir];
        const wfwdX = wrapX(fwdX, maze.wrapRow, fwdY);

        if (isWalkable(maze.grid, wfwdX, fwdY)) {
          pred.x += DIR_DX[pred.dir] * pred.speed * dt;
          pred.y += DIR_DY[pred.dir] * pred.speed * dt;
          const targetTileX = TILE_CX(wfwdX);
          const targetTileY = TILE_CY(fwdY);
          if (pred.dir === DIR_LEFT && pred.x <= targetTileX) pred.x = targetTileX;
          if (pred.dir === DIR_RIGHT && pred.x >= targetTileX) pred.x = targetTileX;
          if (pred.dir === DIR_UP && pred.y <= targetTileY) pred.y = targetTileY;
          if (pred.dir === DIR_DOWN && pred.y >= targetTileY) pred.y = targetTileY;
        }

        pred.stateTimer -= dt;
        if (pred.stateTimer <= 0) {
          pred.state = PRED_PATROL;
        }
      } else {
        wander(pred, maze, dt);
      }

      pred.pulseTimer += dt;
      if (pred.pulseTimer >= LISTENER_PULSE_INTERVAL) {
        pred.pulseTimer = 0;
      }

      pred.animTimer += dt;
      if (pred.animTimer >= 0.14) {
        pred.animTimer = 0;
        pred.animFrame = (pred.animFrame + 1) % 2;
      }
    } else if (pred.type === PRED_FLAREFISH) {
      pred.flareTimer += dt;
      if (pred.flareTimer >= FLARE_INTERVAL) {
        pred.flareTimer = 0;

        const dist = distance(pred.x, pred.y, player.x, player.y);
        if (dist <= FLARE_RADIUS && lineOfSightToPlayer(pred, player, maze)) {
          pred.state = PRED_HUNT;
          pred.fixX = player.tileX;
          pred.fixY = player.tileY;
          pred.stateTimer = FLARE_HUNT_DURATION;
        }
      }

      if (pred.state === PRED_HUNT) {
        const blinded = isLineBlockedByInk(clouds, pred.x, pred.y, player.x, player.y) || isInInkCloud(clouds, pred.x, pred.y);
        if (blinded) {
          pred.state = PRED_PATROL;
        } else {
          pred.stateTimer -= dt;
          if (pred.stateTimer <= 0) {
            pred.state = PRED_PATROL;
          }
        }
      }

      if (pred.state === PRED_HUNT) {
        moveToward(pred, maze, pred.fixX, pred.fixY, dt);
      } else {
        wander(pred, maze, dt);
      }
    }
  }
}

export function checkPredatorCollision(preds: Predator[], player: Player): Predator | null {
  for (const pred of preds) {
    if (pred.inDen) continue;
    const dx = pred.x - player.x;
    const dy = pred.y - player.y;
    if (Math.abs(dx) < TILE * 0.6 && Math.abs(dy) < TILE * 0.6) {
      return pred;
    }
  }
  return null;
}

export function getPredatorDirFrame(pred: Predator): number {
  const base = pred.type === PRED_LURE ? 0 : pred.type === PRED_LISTENER ? 0 : 0;
  let dirOffset = 0;
  switch (pred.dir) {
    case DIR_DOWN: dirOffset = 0; break;
    case DIR_UP: dirOffset = 2; break;
    case DIR_LEFT: dirOffset = 4; break;
    case DIR_RIGHT: dirOffset = 6; break;
  }
  return dirOffset + (pred.animFrame % 2);
}

export function getLureFrame(pred: Predator): number {
  if (pred.state === PRED_PATROL && pred.animFrame % 2 === 0) {
    const bobCycle = Math.floor(pred.animTimer * 10) % 6;
    return 8 + bobCycle;
  }
  let dirOffset = 0;
  switch (pred.dir) {
    case DIR_DOWN: dirOffset = 0; break;
    case DIR_UP: dirOffset = 2; break;
    case DIR_LEFT: dirOffset = 4; break;
    case DIR_RIGHT: dirOffset = 6; break;
  }
  return dirOffset + (pred.animFrame % 2);
}

export function getListenerPulseActive(pred: Predator): boolean {
  return pred.pulseTimer >= LISTENER_PULSE_INTERVAL * 0.6 && pred.pulseTimer < LISTENER_PULSE_INTERVAL * 0.6 + 0.3;
}

export function getFlarefishFlareActive(pred: Predator): boolean {
  const cycle = pred.flareTimer;
  const totalCycle = FLARE_INTERVAL;
  const chargeStart = totalCycle - FLARE_CHARGE - FLARE_DURATION;
  const bloomStart = totalCycle - FLARE_DURATION;
  if (cycle >= chargeStart && cycle < bloomStart) return true;
  if (cycle >= bloomStart && cycle < totalCycle) return true;
  return false;
}

export function getFlarefishFlarePhase(pred: Predator): number {
  const cycle = pred.flareTimer;
  const totalCycle = FLARE_INTERVAL;
  const chargeStart = totalCycle - FLARE_CHARGE - FLARE_DURATION;
  const bloomStart = totalCycle - FLARE_DURATION;

  if (cycle >= chargeStart && cycle < bloomStart) {
    const t = (cycle - chargeStart) / FLARE_CHARGE;
    return Math.floor(t * 3);
  } else if (cycle >= bloomStart && cycle < totalCycle) {
    const t = (cycle - bloomStart) / FLARE_DURATION;
    if (t < 0.5) return 3 + Math.floor(t * 2 * 3);
    return 6 + Math.floor((t - 0.5) * 2 * 2);
  }
  return -1;
}

export function returnPredatorsToDen(preds: Predator[], maze: MazeData): void {
  for (const p of preds) {
    p.inDen = true;
    p.x = TILE_CX(maze.gatePos[0]);
    p.y = TILE_CY(maze.gatePos[1]);
    p.tileX = maze.gatePos[0];
    p.tileY = maze.gatePos[1];
    p.dir = DIR_DOWN;
    p.state = PRED_PATROL;
    p.stateTimer = 0;
  }
  preds[0].releaseTime = 0;
  preds[1].releaseTime = 5;
  preds[2].releaseTime = 10;
}