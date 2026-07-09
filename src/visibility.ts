import { COLS, ROWS, TILE, MAZE_X, MAZE_Y, TILE_CX, TILE_CY, COLORS, VISION_BASE, VISION_MAX, VISION_BRIGHT_BOOST, SONAR_MARK_DURATION, FLARE_RADIUS, TILE_FOG, DIR_UP, DIR_DOWN, DIR_LEFT, DIR_RIGHT } from './constants';
import { MazeData, isOpen, isWalkable, T_WALL, T_OPEN, T_DEN, T_GATE, DIR_DX, DIR_DY } from './maze';

export const VIS_UNREVEALED = 0;
export const VIS_REMEMBERED = 1;
export const VIS_LIT = 2;

export interface VisibilityMap {
  revealed: boolean[][];
  lit: boolean[][];
  sonarMark: number[][];
  sonarMarkTimer: number[][];
  flareLit: boolean[][];
}

export function createVisibilityMap(): VisibilityMap {
  return {
    revealed: Array.from({ length: ROWS }, () => Array(COLS).fill(false)),
    lit: Array.from({ length: ROWS }, () => Array(COLS).fill(false)),
    sonarMark: Array.from({ length: ROWS }, () => Array(COLS).fill(false)),
    sonarMarkTimer: Array.from({ length: ROWS }, () => Array(COLS).fill(0)),
    flareLit: Array.from({ length: ROWS }, () => Array(COLS).fill(false)),
  };
}

export function resetVisibility(maze: MazeData, vis: VisibilityMap): void {
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      vis.revealed[r][c] = false;
      vis.lit[r][c] = false;
      vis.sonarMark[r][c] = false;
      vis.sonarMarkTimer[r][c] = 0;
      vis.flareLit[r][c] = false;
    }
  }
}

function lineOfSightBlocks(maze: MazeData, c0: number, r0: number, c1: number, r1: number): boolean {
  const dx = c1 - c0;
  const dy = r1 - r0;
  const steps = Math.max(Math.abs(dx), Math.abs(dy));
  if (steps === 0) return false;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const c = Math.round(c0 + dx * t);
    const r = Math.round(r0 + dy * t);
    if (maze.grid[r]?.[c] === T_WALL) return true;
  }
  return false;
}

export function updatePassiveVision(
  maze: MazeData,
  vis: VisibilityMap,
  px: number, py: number,
  brightness: number,
  dt: number
): void {
  const cx = (px - MAZE_X) / TILE;
  const cy = (py - MAZE_Y) / TILE;
  const radius = (VISION_BASE + VISION_BRIGHT_BOOST * brightness) / TILE;
  const radiusSq = radius * radius;

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const dc = c - cx;
      const dr = r - cy;
      const distSq = dc * dc + dr * dr;
      if (distSq <= radiusSq) {
        if (!lineOfSightBlocks(maze, Math.round(cx), Math.round(cy), c, r)) {
          vis.lit[r][c] = true;
          vis.revealed[r][c] = true;
        }
      }
    }
  }
}

export function updateSonarMarks(vis: VisibilityMap, dt: number): void {
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (vis.sonarMark[r][c]) {
        vis.sonarMarkTimer[r][c] -= dt;
        if (vis.sonarMarkTimer[r][c] <= 0) {
          vis.sonarMark[r][c] = false;
          vis.sonarMarkTimer[r][c] = 0;
        }
      }
    }
  }
}

export function emitSonarPulse(
  maze: MazeData,
  vis: VisibilityMap,
  cx: number, cy: number,
  range: number
): void {
  const visited = new Set<string>();
  const queue: [number, number, number][] = [[cx, cy, 0]];
  visited.add(`${cx},${cy}`);

  while (queue.length > 0) {
    const [c, r, dist] = queue.shift()!;
    if (dist > range) continue;

    vis.revealed[r][c] = true;
    vis.lit[r][c] = true;
    vis.sonarMark[r][c] = false;

    for (const dir of [DIR_UP, DIR_DOWN, DIR_LEFT, DIR_RIGHT]) {
      const nc = c + DIR_DX[dir];
      const nr = r + DIR_DY[dir];
      if (nc < 0 || nc >= COLS || nr < 0 || nr >= ROWS) continue;
      if (visited.has(`${nc},${nr}`)) continue;
      if (maze.grid[nr][nc] === T_WALL) continue;
      if (maze.grid[nr][nc] === T_DEN) continue;
      visited.add(`${nc},${nr}`);
      queue.push([nc, nr, dist + 1]);
    }
  }
}

export function emitSonarPulseWithMark(
  maze: MazeData,
  vis: VisibilityMap,
  cx: number, cy: number,
  range: number
): void {
  const visited = new Set<string>();
  const queue: [number, number, number][] = [[cx, cy, 0]];
  visited.add(`${cx},${cy}`);

  while (queue.length > 0) {
    const [c, r, dist] = queue.shift()!;
    if (dist > range) continue;

    vis.revealed[r][c] = true;
    vis.lit[r][c] = true;
    vis.sonarMark[r][c] = true;
    vis.sonarMarkTimer[r][c] = SONAR_MARK_DURATION;

    for (const dir of [DIR_UP, DIR_DOWN, DIR_LEFT, DIR_RIGHT]) {
      const nc = c + DIR_DX[dir];
      const nr = r + DIR_DY[dir];
      if (nc < 0 || nc >= COLS || nr < 0 || nr >= ROWS) continue;
      if (visited.has(`${nc},${nr}`)) continue;
      if (maze.grid[nr][nc] === T_WALL) continue;
      if (maze.grid[nr][nc] === T_DEN) continue;
      visited.add(`${nc},${nr}`);
      queue.push([nc, nr, dist + 1]);
    }
  }
}

export function isVisibleInSonar(vis: VisibilityMap, c: number, r: number): boolean {
  return vis.sonarMark[r]?.[c] === true;
}

export function applyFlareReveal(
  maze: MazeData,
  vis: VisibilityMap,
  fx: number, fy: number,
  radius: number
): void {
  const fc = (fx - MAZE_X) / TILE;
  const fr = (fy - MAZE_Y) / TILE;
  const radTiles = radius / TILE;
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const dc = c - fc;
      const dr = r - fr;
      if (dc * dc + dr * dr <= radTiles * radTiles) {
        vis.revealed[r][c] = true;
        vis.lit[r][c] = true;
        vis.flareLit[r][c] = true;
      }
    }
  }
}

export function clearLit(vis: VisibilityMap): void {
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      vis.lit[r][c] = false;
      vis.flareLit[r][c] = false;
    }
  }
}

export function getVisibility(vis: VisibilityMap, c: number, r: number): number {
  if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return VIS_UNREVEALED;
  if (vis.lit[r][c] || vis.flareLit[r][c] || vis.sonarMark[r][c]) return VIS_LIT;
  if (vis.revealed[r][c]) return VIS_REMEMBERED;
  return VIS_UNREVEALED;
}