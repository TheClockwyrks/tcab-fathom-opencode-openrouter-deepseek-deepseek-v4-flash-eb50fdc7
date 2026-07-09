import { STAGE_W, STAGE_H, TILE, MAZE_X, MAZE_Y, COLS, ROWS, TILE_CX, TILE_CY, COLORS, DIR_UP, DIR_DOWN, DIR_LEFT, DIR_RIGHT, DIR_NONE, PLAYER_SPEED, SONAR_COOLDOWN, INK_COOLDOWN, SONAR_RANGE_BASE, BRIGHTNESS_PER_PLANKTON, PLANKTON_SCORE, DRIFTER_SCORE, TRENCH_BONUS, INITIAL_LIVES, DIVE_COUNTDOWN, DRIFTER_SPAWN_INTERVAL, DRIFTER_SPEED, DRIFTER_DURATION, DEPTH_SPEED_SCALE, DEPTH_SPEED_CAP, FLARE_RADIUS, SONAR_MARK_DURATION, MODE_LABEL, TILE_FLOOR, TILE_FOG, TILE_GATE } from './constants';
import { MazeData, buildMaze, isOpen, isWalkable, isDenTile, T_WALL, T_OPEN, T_DEN, T_GATE, DIR_DX, DIR_DY, wrapX, gridDist } from './maze';
import { loadAllAssets, AssetSheet, ASSET_PATHS, ASSET_FRAMES, ASSET_SIZE, getSheet } from './assets';
import { createPlayer, resetPlayer, updatePlayer, emitSonar, emitInk, updateInkClouds, InkCloud, isInInkCloud, isLineBlockedByInk, Player } from './player';
import { createPredators, resetPredators, updatePredators, checkPredatorCollision, returnPredatorsToDen, Predator, PRED_LURE, PRED_LISTENER, PRED_FLAREFISH, getListenerPulseActive, getFlarefishFlareActive, getFlarefishFlarePhase } from './predators';
import { createVisibilityMap, resetVisibility, updatePassiveVision, updateSonarMarks, emitSonarPulse, emitSonarPulseWithMark, clearLit, applyFlareReveal, VisibilityMap, getVisibility, VIS_UNREVEALED, VIS_REMEMBERED, VIS_LIT, isVisibleInSonar } from './visibility';
import { initRenderer, updateCanvasSize, RenderState, drawMaze, drawPlankton, drawPlayer, drawInkClouds, drawPredator, drawBonusDrifter, drawHUD, drawTitleScreen, drawHowToPlay, drawPauseMenu, drawDiveCountdown, drawTrenchCleared, drawGameOver } from './renderer';
import { initInput, consumeInput, initAudioContextOnInteraction, InputState } from './input';

const TITLE = 0;
const HOW_TO_PLAY = 1;
const PLAYING = 2;
const DIVE_COUNT = 3;
const PAUSED = 4;
const TRENCH_CLEARED = 5;
const GAME_OVER = 6;

const FIXED_DT = 1 / 120;
const MAX_FRAME_TIME = 0.05;

export class Game {
  canvas: HTMLCanvasElement;
  rs: RenderState;
  state: number = TITLE;
  maze!: MazeData;
  player!: Player;
  predators!: Predator[];
  vis!: VisibilityMap;
  eaten: boolean[][] = [];
  inkClouds: InkCloud[] = [];
  score: number = 0;
  lives: number = INITIAL_LIVES;
  depth: number = 1;
  gameTime: number = 0;
  sonarPulseActive: boolean = false;
  sonarPulseTimer: number = 0;
  sonarPulseCx: number = 0;
  sonarPulseCy: number = 0;
  sonarPulseFrame: number = 0;
  menuSelected: number = 0;
  pauseSelected: number = 0;
  gameOverSelected: number = 0;
  diveTimer: number = DIVE_COUNTDOWN;
  trenchClearedTimer: number = 0;
  drifterActive: boolean = false;
  drifterX: number = 0;
  drifterY: number = 0;
  drifterTileX: number = 0;
  drifterTileY: number = 0;
  drifterDir: number = DIR_UP;
  drifterTimer: number = 0;
  drifterSpawnTimer: number = DRIFTER_SPAWN_INTERVAL;
  drifterVisible: boolean = false;
  allEaten: boolean = false;
  sonarJustPulsed: boolean = false;
  listenerPulseActive: boolean = false;
  listenerPulseTimer: number = 0;
  flareActive: boolean = false;
  flareCx: number = 0;
  flareCy: number = 0;
  flareTimer: number = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.rs = initRenderer(canvas);
    this.initGame();
  }

  initGame(): void {
    this.maze = buildMaze();
    this.player = createPlayer(this.maze);
    this.predators = createPredators(this.maze, this.depth);
    this.vis = createVisibilityMap();
    this.eaten = Array.from({ length: ROWS }, () => Array(COLS).fill(false));
    this.inkClouds = [];
    this.score = 0;
    this.lives = INITIAL_LIVES;
    this.depth = 1;
    this.gameTime = 0;
    this.sonarPulseActive = false;
    this.drifterActive = false;
    this.drifterSpawnTimer = DRIFTER_SPAWN_INTERVAL;
    this.allEaten = false;
    this.sonarJustPulsed = false;
  }

  startNewRun(): void {
    this.score = 0;
    this.lives = INITIAL_LIVES;
    this.depth = 1;
    this.startTrench();
  }

  startTrench(): void {
    this.maze = buildMaze();
    this.player = createPlayer(this.maze);
    this.predators = createPredators(this.maze, this.depth);
    this.vis = createVisibilityMap();
    this.eaten = Array.from({ length: ROWS }, () => Array(COLS).fill(false));
    this.inkClouds = [];
    this.drifterActive = false;
    this.drifterSpawnTimer = DRIFTER_SPAWN_INTERVAL;
    this.allEaten = false;
    this.sonarPulseActive = false;
    this.diveTimer = DIVE_COUNTDOWN;
    this.state = DIVE_COUNT;
  }

  resetAfterDeath(): void {
    resetPlayer(this.player, this.maze);
    returnPredatorsToDen(this.predators, this.maze);
    this.inkClouds = [];
    this.drifterActive = false;
    this.drifterSpawnTimer = DRIFTER_SPAWN_INTERVAL;
    this.sonarPulseActive = false;
    this.diveTimer = DIVE_COUNTDOWN;
    this.state = DIVE_COUNT;
  }

  countAllPlankton(): number {
    let count = 0;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (this.maze.grid[r][c] === T_OPEN) {
          if (!this.eaten[r]?.[c]) count++;
        }
      }
    }
    return count;
  }

  checkAllPlanktonEaten(): boolean {
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (this.maze.grid[r][c] === T_OPEN && !this.eaten[r]?.[c]) {
          return false;
        }
      }
    }
    return true;
  }

  tryEatPlankton(): void {
    const tc = Math.round((this.player.x - MAZE_X - TILE / 2) / TILE);
    const tr = Math.round((this.player.y - MAZE_Y - TILE / 2) / TILE);
    if (tc >= 0 && tc < COLS && tr >= 0 && tr < ROWS) {
      if (this.maze.grid[tr][tc] === T_OPEN && !this.eaten[tr][tc]) {
        this.eaten[tr][tc] = true;
        this.score += PLANKTON_SCORE;
        this.player.brightness = Math.min(1, this.player.brightness + BRIGHTNESS_PER_PLANKTON);
      }
    }
  }

  updateDrifter(dt: number): void {
    if (!this.drifterActive) {
      this.drifterSpawnTimer -= dt;
      if (this.drifterSpawnTimer <= 0 && this.countAllPlankton() > 0) {
        this.drifterActive = true;
        this.drifterX = TILE_CX(this.maze.gatePos[0]);
        this.drifterY = TILE_CY(this.maze.gatePos[1]);
        this.drifterTileX = this.maze.gatePos[0];
        this.drifterTileY = this.maze.gatePos[1];
        this.drifterDir = DIR_DOWN;
        this.drifterTimer = DRIFTER_DURATION;
        this.drifterSpawnTimer = DRIFTER_SPAWN_INTERVAL;
      }
      return;
    }

    this.drifterTimer -= dt;
    if (this.drifterTimer <= 0) {
      this.drifterActive = false;
      return;
    }

    const tc = Math.round((this.drifterX - MAZE_X - TILE / 2) / TILE);
    const tr = Math.round((this.drifterY - MAZE_Y - TILE / 2) / TILE);
    const atCenter = Math.abs(this.drifterX - TILE_CX(tc)) < 1 && Math.abs(this.drifterY - TILE_CY(tr)) < 1;

    if (atCenter) {
      this.drifterTileX = tc;
      this.drifterTileY = tr;
      const openDirs = [DIR_UP, DIR_DOWN, DIR_LEFT, DIR_RIGHT].filter(d => {
        const nc = wrapX(tc + DIR_DX[d], this.maze.wrapRow, tr + DIR_DY[d]);
        const nr = tr + DIR_DY[d];
        return isWalkable(this.maze.grid, nc, nr) && !isDenTile(this.maze.grid, nc, nr);
      });
      const revDir = this.drifterDir === DIR_UP ? DIR_DOWN : this.drifterDir === DIR_DOWN ? DIR_UP : this.drifterDir === DIR_LEFT ? DIR_RIGHT : DIR_LEFT;
      const filtered = openDirs.filter(d => d !== revDir);
      if (filtered.length > 0) {
        this.drifterDir = filtered[Math.floor(Math.random() * filtered.length)];
      } else if (openDirs.length > 0) {
        this.drifterDir = openDirs[Math.floor(Math.random() * openDirs.length)];
      }
    }

    const fwdX = this.drifterTileX + DIR_DX[this.drifterDir];
    const fwdY = this.drifterTileY + DIR_DY[this.drifterDir];
    const wfwdX = wrapX(fwdX, this.maze.wrapRow, fwdY);
    if (isWalkable(this.maze.grid, wfwdX, fwdY)) {
      this.drifterX += DIR_DX[this.drifterDir] * DRIFTER_SPEED * dt;
      this.drifterY += DIR_DY[this.drifterDir] * DRIFTER_SPEED * dt;
      const targetX = TILE_CX(wfwdX);
      const targetY = TILE_CY(fwdY);
      if (this.drifterDir === DIR_LEFT && this.drifterX <= targetX) this.drifterX = targetX;
      if (this.drifterDir === DIR_RIGHT && this.drifterX >= targetX) this.drifterX = targetX;
      if (this.drifterDir === DIR_UP && this.drifterY <= targetY) this.drifterY = targetY;
      if (this.drifterDir === DIR_DOWN && this.drifterY >= targetY) this.drifterY = targetY;
    }

    const dtc = Math.round((this.drifterX - MAZE_X - TILE / 2) / TILE);
    const dtr = Math.round((this.drifterY - MAZE_Y - TILE / 2) / TILE);
    const vis = getVisibility(this.vis, dtc, dtr);
    this.drifterVisible = vis !== VIS_UNREVEALED;

    const dx = this.drifterX - this.player.x;
    const dy = this.drifterY - this.player.y;
    if (Math.abs(dx) < TILE * 0.6 && Math.abs(dy) < TILE * 0.6) {
      this.drifterActive = false;
      this.score += DRIFTER_SCORE;
    }
  }

  update(dt: number, input: InputState): void {
    this.gameTime += dt;

    if (this.state === TITLE) {
      if (input.menuUp) this.menuSelected = (this.menuSelected - 1 + 2) % 2;
      if (input.menuDown) this.menuSelected = (this.menuSelected + 1) % 2;
      if (input.confirmPressed) {
        if (this.menuSelected === 0) {
          this.startNewRun();
        } else {
          this.state = HOW_TO_PLAY;
        }
      }
      return;
    }

    if (this.state === HOW_TO_PLAY) {
      if (input.backPressed) {
        this.state = TITLE;
      }
      return;
    }

    if (this.state === DIVE_COUNT) {
      this.diveTimer -= dt;
      if (this.diveTimer <= 0) {
        this.state = PLAYING;
      }
      return;
    }

    if (this.state === TRENCH_CLEARED) {
      this.trenchClearedTimer -= dt;
      if (this.trenchClearedTimer <= 0) {
        this.depth++;
        this.startTrench();
      }
      return;
    }

    if (this.state === GAME_OVER) {
      if (input.menuUp) this.gameOverSelected = (this.gameOverSelected - 1 + 2) % 2;
      if (input.menuDown) this.gameOverSelected = (this.gameOverSelected + 1) % 2;
      if (input.confirmPressed) {
        if (this.gameOverSelected === 0) {
          this.startNewRun();
        } else {
          this.state = TITLE;
          this.menuSelected = 0;
        }
      }
      return;
    }

    if (this.state === PAUSED) {
      if (input.menuUp) this.pauseSelected = (this.pauseSelected - 1 + 3) % 3;
      if (input.menuDown) this.pauseSelected = (this.pauseSelected + 1) % 3;
      if (input.confirmPressed) {
        if (this.pauseSelected === 0) {
          this.state = PLAYING;
        } else if (this.pauseSelected === 1) {
          this.startNewRun();
        } else {
          this.state = TITLE;
          this.menuSelected = 0;
        }
      }
      return;
    }

    if (input.pausePressed && this.state === PLAYING) {
      this.state = PAUSED;
      this.pauseSelected = 0;
      return;
    }

    if (input.debugGameOver && this.state === PLAYING) {
      this.state = GAME_OVER;
      this.gameOverSelected = 0;
      return;
    }

    updatePlayer(this.player, this.maze, dt, input.desiredDir);

    this.tryEatPlankton();

    clearLit(this.vis);
    updatePassiveVision(this.maze, this.vis, this.player.x, this.player.y, this.player.brightness, dt);
    updateSonarMarks(this.vis, dt);
    updateInkClouds(this.inkClouds, dt);

    this.sonarJustPulsed = false;
    if (input.sonarPressed && this.player.sonarCooldown <= 0) {
      const tc = Math.round((this.player.x - MAZE_X - TILE / 2) / TILE);
      const tr = Math.round((this.player.y - MAZE_Y - TILE / 2) / TILE);
      const range = Math.max(5, SONAR_RANGE_BASE - (this.depth - 1));
      emitSonarPulseWithMark(this.maze, this.vis, tc, tr, range);
      emitSonar(this.player);
      this.sonarJustPulsed = true;
      this.sonarPulseActive = true;
      this.sonarPulseTimer = 0.6;
      this.sonarPulseCx = tc;
      this.sonarPulseCy = tr;
      this.sonarPulseFrame = 0;
    }

    if (input.inkPressed && this.player.inkCooldown <= 0) {
      emitInk(this.player, this.inkClouds);
    }

    this.sonarPulseActive = false;
    if (this.sonarPulseTimer > 0) {
      this.sonarPulseActive = true;
      this.sonarPulseTimer -= dt;
      this.sonarPulseFrame = Math.floor((1 - this.sonarPulseTimer / 0.6) * 8);
      if (this.sonarPulseFrame >= 8) this.sonarPulseFrame = 7;
    }

    this.listenerPulseActive = false;
    for (const pred of this.predators) {
      if (pred.type === PRED_LISTENER && !pred.inDen) {
        if (getListenerPulseActive(pred)) {
          this.listenerPulseActive = true;
          this.listenerPulseTimer = 0.3;

          const tc = Math.round((pred.x - MAZE_X - TILE / 2) / TILE);
          const tr = Math.round((pred.y - MAZE_Y - TILE / 2) / TILE);
          emitSonarPulse(this.maze, this.vis, tc, tr, 5);
        }
      }
    }

    this.flareActive = false;
    for (const pred of this.predators) {
      if (pred.type === PRED_FLAREFISH && !pred.inDen) {
        if (getFlarefishFlareActive(pred)) {
          this.flareActive = true;
          this.flareCx = pred.x;
          this.flareCy = pred.y;
          applyFlareReveal(this.maze, this.vis, pred.x, pred.y, FLARE_RADIUS);
        }
      }
    }

    updatePredators(
      this.predators,
      this.maze,
      this.player,
      this.inkClouds,
      this.vis,
      dt,
      this.gameTime,
      this.sonarJustPulsed,
      this.sonarPulseCx,
      this.sonarPulseCy,
    );

    const collision = checkPredatorCollision(this.predators, this.player);
    if (collision) {
      this.lives--;
      if (this.lives <= 0) {
        this.state = GAME_OVER;
        this.gameOverSelected = 0;
      } else {
        this.resetAfterDeath();
      }
      return;
    }

    this.updateDrifter(dt);

    if (this.checkAllPlanktonEaten() && !this.allEaten) {
      this.allEaten = true;
      this.score += 500;
      this.state = TRENCH_CLEARED;
      this.trenchClearedTimer = 2;
    }
  }

  render(): void {
    const ctx = this.rs.ctx;
    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, STAGE_W, STAGE_H);

    const wallSheet = getSheet(ASSET_PATHS.trenchWalls, ASSET_FRAMES.trenchWalls);
    const foragerSheet = getSheet(ASSET_PATHS.glimmerfin, ASSET_FRAMES.glimmerfin);
    const lureSheet = getSheet(ASSET_PATHS.lanternjaw, ASSET_FRAMES.lanternjaw);
    const listenerSheet = getSheet(ASSET_PATHS.gloamfin, ASSET_FRAMES.gloamfin);
    const flarefishSheet = getSheet(ASSET_PATHS.flarefish, ASSET_FRAMES.flarefish);
    const sonarPulseSheet = getSheet(ASSET_PATHS.sonarPulse, ASSET_FRAMES.sonarPulse);
    const flareBloomSheet = getSheet(ASSET_PATHS.flareBloom, ASSET_FRAMES.flareBloom);

    if (this.state === TITLE) {
      drawTitleScreen(ctx, this.menuSelected, this.gameTime, this.maze, wallSheet);
      return;
    }

    if (this.state === HOW_TO_PLAY) {
      drawHowToPlay(ctx);
      return;
    }

    if (this.state === GAME_OVER) {
      drawGameOver(ctx, this.score, this.depth, this.gameOverSelected);
      return;
    }

    drawMaze(ctx, this.maze, this.vis, wallSheet);
    drawPlankton(ctx, this.maze, this.vis, this.eaten);

    ctx.imageSmoothingEnabled = false;

    for (const pred of this.predators) {
      drawPredator(ctx, pred, listenerSheet, lureSheet, this.vis, this.maze, sonarPulseSheet, flareBloomSheet, this.gameTime);
    }

    drawInkClouds(ctx, this.inkClouds);

    const dtcx = Math.round((this.drifterX - MAZE_X - TILE / 2) / TILE);
    const dtr = Math.round((this.drifterY - MAZE_Y - TILE / 2) / TILE);
    const drifterVis = getVisibility(this.vis, dtcx, dtr);
    const drifterViewable = drifterVis !== VIS_UNREVEALED;
    if (this.drifterActive) {
      drawBonusDrifter(ctx, this.drifterX, this.drifterY, drifterViewable);
    }

    drawPlayer(ctx, this.player, foragerSheet);

    ctx.imageSmoothingEnabled = true;

    if (this.sonarPulseActive && sonarPulseSheet) {
      ctx.globalCompositeOperation = 'lighter';
      const frame = Math.min(this.sonarPulseFrame, 7);
      const pulseX = TILE_CX(this.sonarPulseCx);
      const pulseY = TILE_CY(this.sonarPulseCy);
      const progress = 1 - this.sonarPulseTimer / 0.6;
      const scale = 1 + progress * 4;
      const size = 128 * scale;
      ctx.drawImage(sonarPulseSheet.frames[frame], pulseX - size / 2, pulseY - size / 2, size, size);
      ctx.globalCompositeOperation = 'source-over';
    }

    if (this.flareActive && flareBloomSheet) {
      ctx.globalCompositeOperation = 'lighter';
      for (const pred of this.predators) {
        if (pred.type === PRED_FLAREFISH && !pred.inDen && getFlarefishFlareActive(pred)) {
          const phase = getFlarefishFlarePhase(pred);
          if (phase >= 0 && phase < 8) {
            ctx.drawImage(flareBloomSheet.frames[phase], pred.x - 64, pred.y - 64, 128, 128);
          }
        }
      }
      ctx.globalCompositeOperation = 'source-over';
    }

    drawHUD(ctx, this.score, this.lives, this.depth, this.player.sonarCooldown, this.player.inkCooldown, foragerSheet);

    if (this.state === DIVE_COUNT) {
      drawDiveCountdown(ctx, this.diveTimer);
    }

    if (this.state === PAUSED) {
      drawPauseMenu(ctx, this.pauseSelected);
    }

    if (this.state === TRENCH_CLEARED) {
      drawTrenchCleared(ctx, this.depth);
    }
  }
}