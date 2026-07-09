import { TILE, MAZE_X, MAZE_Y, TILE_CX, TILE_CY, COLS, PLAYER_SPEED, DIR_UP, DIR_DOWN, DIR_LEFT, DIR_RIGHT, DIR_NONE, BRIGHTNESS_PER_PLANKTON, BRIGHTNESS_HALF_LIFE, INK_COOLDOWN, INK_RADIUS, INK_DURATION, SONAR_COOLDOWN, LURE_DETECT_MIN, LURE_DETECT_BRIGHT, LURE_TELL_RANGE } from './constants';
import { MazeData, isOpen, isWalkable, isDenTile, wrapX, T_WALL, T_OPEN, T_GATE, T_DEN, DIR_DX, DIR_DY } from './maze';

export interface Player {
  x: number;
  y: number;
  tileX: number;
  tileY: number;
  dir: number;
  desiredDir: number;
  prevDir: number;
  speed: number;
  brightness: number;
  sonarCooldown: number;
  inkCooldown: number;
  animFrame: number;
  animTimer: number;
  moving: boolean;
  alive: boolean;
}

export interface InkCloud {
  x: number;
  y: number;
  radius: number;
  timer: number;
}

export function createPlayer(maze: MazeData): Player {
  const [sc, sr] = maze.startPos;
  return {
    x: TILE_CX(sc),
    y: TILE_CY(sr),
    tileX: sc,
    tileY: sr,
    dir: DIR_UP,
    desiredDir: DIR_NONE,
    prevDir: DIR_UP,
    speed: PLAYER_SPEED,
    brightness: 0,
    sonarCooldown: 0,
    inkCooldown: 0,
    animFrame: 0,
    animTimer: 0,
    moving: false,
    alive: true,
  };
}

export function resetPlayer(player: Player, maze: MazeData): void {
  const [sc, sr] = maze.startPos;
  player.x = TILE_CX(sc);
  player.y = TILE_CY(sr);
  player.tileX = sc;
  player.tileY = sr;
  player.dir = DIR_UP;
  player.desiredDir = DIR_NONE;
  player.prevDir = DIR_UP;
  player.speed = PLAYER_SPEED;
  player.brightness = 0;
  player.sonarCooldown = 0;
  player.inkCooldown = 0;
  player.animFrame = 0;
  player.animTimer = 0;
  player.moving = false;
  player.alive = true;
}

export function updatePlayer(player: Player, maze: MazeData, dt: number, desiredDir: number): void {
  if (!player.alive) return;

  if (desiredDir !== DIR_NONE) {
    player.desiredDir = desiredDir;
  }

  const cx = player.x;
  const cy = player.y;
  const tc = Math.round((cx - MAZE_X - TILE / 2) / TILE);
  const tr = Math.round((cy - MAZE_Y - TILE / 2) / TILE);

  const atCenter = Math.abs(cx - TILE_CX(tc)) < 1 && Math.abs(cy - TILE_CY(tr)) < 1;

  if (atCenter) {
    player.tileX = tc;
    player.tileY = tr;

    const zh = cy - MAZE_Y - TILE / 2;
    const zv = cx - MAZE_X - TILE / 2;
    const exactH = Math.abs(zh - Math.round(zh / TILE) * TILE) < 1;
    const exactV = Math.abs(zv - Math.round(zv / TILE) * TILE) < 1;

    if (exactH && exactV) {
      player.tileX = Math.round((cx - MAZE_X - TILE / 2) / TILE);
      player.tileY = Math.round((cy - MAZE_Y - TILE / 2) / TILE);
    }

    const desired = player.desiredDir !== DIR_NONE ? player.desiredDir : player.dir;

    if (desired === DIR_UP || desired === DIR_DOWN || desired === DIR_LEFT || desired === DIR_RIGHT) {
      const nc = player.tileX + DIR_DX[desired];
      const nr = player.tileY + DIR_DY[desired];
      const wc = wrapX(nc, maze.wrapRow, nr);
      const adjR = desired === DIR_LEFT || desired === DIR_RIGHT ? nr : nr;
      const adjC = desired === DIR_UP || desired === DIR_DOWN ? nc : nc;

      if (isWalkable(maze.grid, wc, adjR)) {
        player.dir = desired;
        player.desiredDir = DIR_NONE;
      }
    }

    const fwdX = player.tileX + DIR_DX[player.dir];
    const fwdY = player.tileY + DIR_DY[player.dir];
    const wfwdX = wrapX(fwdX, maze.wrapRow, fwdY);

    if (isWalkable(maze.grid, wfwdX, fwdY)) {
      player.moving = true;
    } else {
      player.moving = false;
    }
  }

  if (player.moving) {
    const fwdX = player.tileX + DIR_DX[player.dir];
    const fwdY = player.tileY + DIR_DY[player.dir];
    const wfwdX = wrapX(fwdX, maze.wrapRow, fwdY);

    let targetX = TILE_CX(wfwdX);
    let targetY = TILE_CY(fwdY);

    if (player.dir === DIR_LEFT && fwdX < 0) {
      targetX = TILE_CX(COLS - 1);
    } else if (player.dir === DIR_RIGHT && fwdX >= COLS) {
      targetX = TILE_CX(0);
    }
    if (player.dir === DIR_LEFT) player.x -= player.speed * dt;
    else if (player.dir === DIR_RIGHT) player.x += player.speed * dt;
    else if (player.dir === DIR_UP) player.y -= player.speed * dt;
    else if (player.dir === DIR_DOWN) player.y += player.speed * dt;

    if (player.dir === DIR_LEFT && player.x <= targetX) player.x = targetX;
    if (player.dir === DIR_RIGHT && player.x >= targetX) player.x = targetX;
    if (player.dir === DIR_UP && player.y <= targetY) player.y = targetY;
    if (player.dir === DIR_DOWN && player.y >= targetY) player.y = targetY;

    player.animTimer += dt;
    if (player.animTimer >= 0.12) {
      player.animTimer = 0;
      player.animFrame = (player.animFrame + 1) % 2;
    }
  }

  player.brightness = Math.max(0, player.brightness * Math.pow(0.5, dt / BRIGHTNESS_HALF_LIFE));

  if (player.sonarCooldown > 0) player.sonarCooldown -= dt;
  if (player.inkCooldown > 0) player.inkCooldown -= dt;

  player.prevDir = player.dir;
}

export function emitSonar(player: Player): boolean {
  if (player.sonarCooldown <= 0) {
    player.sonarCooldown = SONAR_COOLDOWN;
    return true;
  }
  return false;
}

export function emitInk(player: Player, clouds: InkCloud[]): boolean {
  if (player.inkCooldown <= 0) {
    player.inkCooldown = INK_COOLDOWN;
    clouds.push({
      x: player.x,
      y: player.y,
      radius: INK_RADIUS,
      timer: INK_DURATION,
    });
    return true;
  }
  return false;
}

export function updateInkClouds(clouds: InkCloud[], dt: number): void {
  for (let i = clouds.length - 1; i >= 0; i--) {
    clouds[i].timer -= dt;
    if (clouds[i].timer <= 0) {
      clouds.splice(i, 1);
    }
  }
}

export function isInInkCloud(clouds: InkCloud[], x: number, y: number): boolean {
  for (const cloud of clouds) {
    const dx = x - cloud.x;
    const dy = y - cloud.y;
    if (dx * dx + dy * dy <= cloud.radius * cloud.radius) {
      return true;
    }
  }
  return false;
}

export function isLineBlockedByInk(clouds: InkCloud[], x1: number, y1: number, x2: number, y2: number): boolean {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.sqrt(dx * dx + dy * dy);
  const steps = Math.ceil(dist / 8);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const px = x1 + dx * t;
    const py = y1 + dy * t;
    if (isInInkCloud(clouds, px, py)) return true;
  }
  return false;
}