import { COLS, ROWS, TILE, MAZE_X, MAZE_Y, DIR_UP, DIR_DOWN, DIR_LEFT, DIR_RIGHT } from './constants';

export const T_WALL = 0;
export const T_OPEN = 1;
export const T_DEN = 2;
export const T_GATE = 3;

export interface MazeData {
  grid: number[][];
  wallBitmask: number[][];
  denCells: [number, number][];
  gatePos: [number, number];
  startPos: [number, number];
  wrapRow: number;
}

const N = 1, E = 2, S = 4, W = 8;

function bitmask(grid: number[][], r: number, c: number): number {
  let m = 0;
  if (r > 0 && grid[r - 1][c] === T_WALL) m |= N;
  if (r < ROWS - 1 && grid[r + 1][c] === T_WALL) m |= S;
  if (c > 0 && grid[r][c - 1] === T_WALL) m |= W;
  if (c < COLS - 1 && grid[r][c + 1] === T_WALL) m |= E;
  return m;
}

export function buildMaze(): MazeData {
  const grid: number[][] = [];
  for (let r = 0; r < ROWS; r++) {
    grid[r] = [];
    for (let c = 0; c < COLS; c++) {
      grid[r][c] = T_WALL;
    }
  }

  const data = [
    'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
    'WOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOW',
    'WOWWWOWWWOWWWOWWWOWWWOWWWOWWWOWWWOW',
    'WOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOW',
    'WOWWWOWWWOWWWOWWWOWWWOWWWOWWWOWWWOW',
    'WOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOW',
    'WOWWWOWWWOWWWOWWWOWWWOWWWOWWWOWWWOW',
    'WOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOW',
    'WOOOOOOOOOOWWWWWWWWWWWWWWOOOOOOOOOOW',
    'WOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOW',
    'WOWWWOWWWOWWWOWWWOWWWOWWWOWWWOWWWOW',
    'WOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOW',
    'OWWWOWWWOWWWOWWWOWWWOWWWOWWWOWWWOWWO',
    'WOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOW',
    'WOWWWOWWWOWWWOWWWOWWWOWWWOWWWOWWWOW',
    'WOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOW',
    'WOWWWOWWWOWWWOWWWOWWWOWWWOWWWOWWWOW',
    'WOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOW',
  ];

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (data[r][c] === 'O') {
        grid[r][c] = T_OPEN;
      }
    }
  }

  for (let r = 7; r <= 9; r++) {
    for (let c = 14; c <= 21; c++) {
      grid[r][c] = T_DEN;
    }
  }

  grid[6][17] = T_GATE;
  const gatePos: [number, number] = [17, 6];

  const startPos: [number, number] = [17, 16];

  const denCells: [number, number][] = [];
  for (let r = 7; r <= 9; r++) {
    for (let c = 14; c <= 21; c++) {
      denCells.push([c, r]);
    }
  }

  const wallBitmask: number[][] = [];
  for (let r = 0; r < ROWS; r++) {
    wallBitmask[r] = [];
    for (let c = 0; c < COLS; c++) {
      wallBitmask[r][c] = grid[r][c] === T_WALL ? bitmask(grid, r, c) : 0;
    }
  }

  return { grid, wallBitmask, denCells, gatePos, startPos, wrapRow: 12 };
}

export function isOpen(grid: number[][], c: number, r: number): boolean {
  if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return false;
  return grid[r][c] === T_OPEN || grid[r][c] === T_DEN || grid[r][c] === T_GATE;
}

export function isWalkable(grid: number[][], c: number, r: number): boolean {
  if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return false;
  return grid[r][c] === T_OPEN || grid[r][c] === T_GATE;
}

export function isPredatorWalkable(grid: number[][], c: number, r: number): boolean {
  if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return false;
  return grid[r][c] === T_OPEN || grid[r][c] === T_GATE || grid[r][c] === T_DEN;
}

export function isDenTile(grid: number[][], c: number, r: number): boolean {
  if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return false;
  return grid[r][c] === T_DEN;
}

export const DIR_DX: Record<number, number> = { [DIR_UP]: 0, [DIR_DOWN]: 0, [DIR_LEFT]: -1, [DIR_RIGHT]: 1 };
export const DIR_DY: Record<number, number> = { [DIR_UP]: -1, [DIR_DOWN]: 1, [DIR_LEFT]: 0, [DIR_RIGHT]: 0 };

export function wrapX(c: number, wrapRow: number, r: number): number {
  if (r === wrapRow) {
    if (c < 0) return COLS - 1;
    if (c >= COLS) return 0;
  }
  return c;
}

export function gridDist(c1: number, r1: number, c2: number, r2: number): number {
  return Math.abs(c1 - c2) + Math.abs(r1 - r2);
}