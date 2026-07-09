export const STAGE_W = 1280;
export const STAGE_H = 720;
export const TILE = 32;
export const COLS = 36;
export const ROWS = 18;
export const MAZE_X = 64;
export const MAZE_Y = 80;
export const HUD_TOP = 80;
export const HUD_BOT_Y = 656;

export const TILE_CENTER = TILE / 2;
export const TILE_CX = (c: number) => MAZE_X + c * TILE + TILE / 2;
export const TILE_CY = (r: number) => MAZE_Y + r * TILE + TILE / 2;
export const WORLD_TO_TILE = (px: number, py: number): [number, number] => {
  const c = Math.round((px - MAZE_X - TILE / 2) / TILE);
  const r = Math.round((py - MAZE_Y - TILE / 2) / TILE);
  return [c, r];
};
export const TILE_COL = (px: number) => Math.round((px - MAZE_X - TILE / 2) / TILE);
export const TILE_ROW = (py: number) => Math.round((py - MAZE_Y - TILE / 2) / TILE);

export const PLAYER_SPEED = 128;
export const PLAYER_SPEED_TILES = PLAYER_SPEED / TILE;
export const SONAR_COOLDOWN = 3.5;
export const INK_COOLDOWN = 8;
export const INK_RADIUS = 80;
export const INK_DURATION = 3;
export const VISION_BASE = 96;
export const VISION_MAX = 160;
export const VISION_BRIGHT_BOOST = 64;
export const SONAR_RANGE_BASE = 9;
export const BRIGHTNESS_PER_PLANKTON = 0.34;
export const BRIGHTNESS_HALF_LIFE = 0.9;
export const SONAR_MARK_DURATION = 1.5;
export const PLANKTON_SCORE = 10;
export const DRIFTER_SCORE = 200;
export const TRENCH_BONUS = 500;
export const INITIAL_LIVES = 3;
export const DIVE_COUNTDOWN = 2;
export const DRIFTER_SPAWN_INTERVAL = 25;
export const DRIFTER_SPEED = 64;
export const DRIFTER_DURATION = 12;
export const LURE_SPEED = 116;
export const LURE_DETECT_MIN = 128;
export const LURE_DETECT_BRIGHT = 192;
export const LURE_LINGER = 2;
export const LISTENER_PATROL_SPEED = 120;
export const LISTENER_TOP_SPEED = 184;
export const LISTENER_ACCEL = 50;
export const LISTENER_TURN_SPEED = 130;
export const LISTENER_SENSE_RANGE = 2 * TILE;
export const LISTENER_HUNT_DURATION = 5;
export const LISTENER_PULSE_INTERVAL = 3;
export const FLAREFISH_SPEED = 116;
export const FLARE_INTERVAL = 7;
export const FLARE_CHARGE = 0.5;
export const FLARE_DURATION = 1;
export const FLARE_RADIUS = 192;
export const FLARE_HUNT_DURATION = 4;
export const DEPTH_SPEED_SCALE = 0.08;
export const DEPTH_SPEED_CAP = 1.4;
export const LURE_TELL_RANGE = 3 * TILE;

export const DIR_NONE = 0;
export const DIR_UP = 1;
export const DIR_DOWN = 2;
export const DIR_LEFT = 3;
export const DIR_RIGHT = 4;

export const COLORS = {
  bg: '#03060c',
  floor: '#0a1422',
  wall: '#16293d',
  rimLight: '#24506b',
  player: '#46f0e0',
  plankton: '#b8f5c8',
  sonar: '#5ef2ff',
  lure: '#ffd166',
  listener: '#c46bff',
  flarefish: '#ff7a59',
  ink: '#0b0a1f',
  text: '#e6edf3',
  textDim: '#8a94a6',
};

export const TILE_FLOOR = 16;
export const TILE_FOG = 17;
export const TILE_GATE = 18;

export const MODE_LABEL = 'TRENCH';