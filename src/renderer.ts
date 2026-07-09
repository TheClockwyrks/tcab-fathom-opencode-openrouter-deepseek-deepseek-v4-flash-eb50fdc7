import { STAGE_W, STAGE_H, TILE, MAZE_X, MAZE_Y, COLS, ROWS, HUD_TOP, HUD_BOT_Y, TILE_CX, TILE_CY, COLORS, DIR_UP, DIR_DOWN, DIR_LEFT, DIR_RIGHT, TILE_FLOOR, TILE_FOG, TILE_GATE, MODE_LABEL, PLAYER_SPEED, SONAR_COOLDOWN, INK_COOLDOWN, SONAR_RANGE_BASE, DEPTH_SPEED_SCALE, DEPTH_SPEED_CAP } from './constants';
import { MazeData, T_WALL, T_OPEN, T_DEN, T_GATE } from './maze';
import { Player, InkCloud } from './player';
import { Predator, PRED_PATROL, PRED_LURE, PRED_LISTENER, PRED_FLAREFISH, getLureFrame, getListenerPulseActive, getFlarefishFlareActive, getFlarefishFlarePhase } from './predators';
import { VisibilityMap, getVisibility, VIS_UNREVEALED, VIS_REMEMBERED, VIS_LIT } from './visibility';
import { AssetSheet } from './assets';

export interface RenderState {
  ctx: CanvasRenderingContext2D;
  canvas: HTMLCanvasElement;
  scale: number;
  offsetX: number;
  offsetY: number;
}

let renderState: RenderState | null = null;

export function initRenderer(canvas: HTMLCanvasElement): RenderState {
  const ctx = canvas.getContext('2d')!;
  canvas.width = STAGE_W;
  canvas.height = STAGE_H;
  const state: RenderState = { ctx, canvas, scale: 1, offsetX: 0, offsetY: 0 };
  renderState = state;
  return state;
}

export function updateCanvasSize(rs: RenderState): void {
  const winW = window.innerWidth;
  const winH = window.innerHeight;
  const scaleX = winW / STAGE_W;
  const scaleY = winH / STAGE_H;
  rs.scale = Math.min(scaleX, scaleY);
  rs.offsetX = (winW - STAGE_W * rs.scale) / 2;
  rs.offsetY = (winH - STAGE_H * rs.scale) / 2;
  rs.canvas.style.width = `${STAGE_W * rs.scale}px`;
  rs.canvas.style.height = `${STAGE_H * rs.scale}px`;
  rs.canvas.style.position = 'absolute';
  rs.canvas.style.left = `${rs.offsetX}px`;
  rs.canvas.style.top = `${rs.offsetY}px`;
  const dpr = window.devicePixelRatio || 1;
  rs.canvas.width = STAGE_W * dpr;
  rs.canvas.height = STAGE_H * dpr;
  rs.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function setAlpha(ctx: CanvasRenderingContext2D, alpha: number) {
  ctx.globalAlpha = alpha;
}

function resetAlpha(ctx: CanvasRenderingContext2D) {
  ctx.globalAlpha = 1;
}

function drawTile(ctx: CanvasRenderingContext2D, sheet: AssetSheet | undefined, frame: number, x: number, y: number, w: number, h: number, alpha: number = 1) {
  if (sheet && sheet.frames[frame]) {
    ctx.globalAlpha = alpha;
    ctx.drawImage(sheet.frames[frame], x, y, w, h);
    ctx.globalAlpha = 1;
  }
}

export function drawMaze(
  ctx: CanvasRenderingContext2D,
  maze: MazeData,
  vis: VisibilityMap,
  wallSheet: AssetSheet | undefined,
): void {
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const x = MAZE_X + c * TILE;
      const y = MAZE_Y + r * TILE;
      const visState = getVisibility(vis, c, r);

      if (visState === VIS_UNREVEALED) {
        ctx.fillStyle = COLORS.bg;
        ctx.fillRect(x, y, TILE, TILE);
        continue;
      }

      const alpha = visState === VIS_LIT ? 1 : 0.35;

      if (maze.grid[r][c] === T_WALL) {
        const bm = maze.wallBitmask[r][c];
        drawTile(ctx, wallSheet, bm, x, y, TILE, TILE, alpha);
      } else if (maze.grid[r][c] === T_DEN) {
        drawTile(ctx, wallSheet, TILE_FLOOR, x, y, TILE, TILE, alpha);
      } else if (maze.grid[r][c] === T_GATE) {
        drawTile(ctx, wallSheet, TILE_GATE, x, y, TILE, TILE, alpha);
      } else {
        drawTile(ctx, wallSheet, TILE_FLOOR, x, y, TILE, TILE, alpha);
      }

      if (maze.grid[r][c] === T_WALL && visState === VIS_LIT) {
        ctx.fillStyle = COLORS.rimLight;
        ctx.globalAlpha = 0.15;
        const bm = maze.wallBitmask[r][c];
        if (!(bm & 1)) { ctx.fillRect(x, y, TILE, 1); }
        if (!(bm & 2)) { ctx.fillRect(x + TILE - 1, y, 1, TILE); }
        if (!(bm & 4)) { ctx.fillRect(x, y + TILE - 1, TILE, 1); }
        if (!(bm & 8)) { ctx.fillRect(x, y, 1, TILE); }
        ctx.globalAlpha = 1;
      }
    }
  }
}

export function drawPlankton(
  ctx: CanvasRenderingContext2D,
  maze: MazeData,
  vis: VisibilityMap,
  eaten: boolean[][],
): void {
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (eaten[r]?.[c]) continue;
      if (maze.grid[r][c] !== T_OPEN) continue;
      if (maze.grid[r][c] === T_DEN) continue;
      if (maze.grid[r][c] === T_GATE) continue;
      const visState = getVisibility(vis, c, r);
      if (visState === VIS_UNREVEALED) continue;

      const cx = MAZE_X + c * TILE + TILE / 2;
      const cy = MAZE_Y + r * TILE + TILE / 2;
      const alpha = visState === VIS_LIT ? 1 : 0.3;

      ctx.globalAlpha = alpha;
      ctx.fillStyle = COLORS.plankton;
      ctx.beginPath();
      ctx.arc(cx, cy, 3, 0, Math.PI * 2);
      ctx.fill();

      if (visState === VIS_LIT) {
        ctx.shadowColor = COLORS.plankton;
        ctx.shadowBlur = 6;
        ctx.beginPath();
        ctx.arc(cx, cy, 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      }
      ctx.globalAlpha = 1;
    }
  }
}

export function drawPlayer(
  ctx: CanvasRenderingContext2D,
  player: Player,
  sheet: AssetSheet | undefined,
): void {
  if (!player.alive) return;

  let frame = 0;
  switch (player.dir) {
    case DIR_DOWN: frame = player.moving ? player.animFrame : 0; break;
    case DIR_UP: frame = 2 + (player.moving ? player.animFrame : 0); break;
    case DIR_LEFT: frame = 4 + (player.moving ? player.animFrame : 0); break;
    case DIR_RIGHT: frame = 6 + (player.moving ? player.animFrame : 0); break;
  }

  const glowRadius = 48 + player.brightness * 40;
  const grad = ctx.createRadialGradient(player.x, player.y, 0, player.x, player.y, glowRadius);
  grad.addColorStop(0, `rgba(70, 240, 224, ${0.15 + player.brightness * 0.2})`);
  grad.addColorStop(0.5, `rgba(70, 240, 224, ${0.05 + player.brightness * 0.08})`);
  grad.addColorStop(1, 'rgba(70, 240, 224, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(player.x, player.y, glowRadius, 0, Math.PI * 2);
  ctx.fill();

  if (sheet) {
    ctx.drawImage(sheet.frames[frame], player.x - TILE / 2, player.y - TILE / 2, TILE, TILE);
  } else {
    ctx.fillStyle = COLORS.player;
    ctx.beginPath();
    ctx.arc(player.x, player.y, 8, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawInkClouds(
  ctx: CanvasRenderingContext2D,
  clouds: InkCloud[],
): void {
  for (const cloud of clouds) {
    const alpha = Math.min(1, cloud.timer / 0.5);
    ctx.globalAlpha = alpha * 0.7;
    ctx.fillStyle = COLORS.ink;
    ctx.beginPath();
    ctx.arc(cloud.x, cloud.y, cloud.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

export function drawPredator(
  ctx: CanvasRenderingContext2D,
  pred: Predator,
  sheet: AssetSheet | undefined,
  lureSheet: AssetSheet | undefined,
  vis: VisibilityMap,
  maze: MazeData,
  sonarPulseSheet: AssetSheet | undefined,
  flareBloomSheet: AssetSheet | undefined,
  gameTime: number,
): void {
  const tc = Math.round((pred.x - MAZE_X - TILE / 2) / TILE);
  const tr = Math.round((pred.y - MAZE_Y - TILE / 2) / TILE);
  const visState = getVisibility(vis, tc, tr);

  if (visState === VIS_UNREVEALED) return;

  const alpha = visState === VIS_LIT ? 1 : 0;

  if (alpha <= 0) return;

  ctx.globalAlpha = alpha;

  if (pred.type === PRED_LURE && lureSheet) {
    let frame = 0;
    if (pred.state === PRED_PATROL) {
      const bobIdx = Math.floor(gameTime * 6) % 6;
      frame = 8 + bobIdx;
    } else {
      switch (pred.dir) {
        case DIR_DOWN: frame = pred.animFrame % 2; break;
        case DIR_UP: frame = 2 + (pred.animFrame % 2); break;
        case DIR_LEFT: frame = 4 + (pred.animFrame % 2); break;
        case DIR_RIGHT: frame = 6 + (pred.animFrame % 2); break;
      }
    }
    ctx.drawImage(lureSheet.frames[frame], pred.x - TILE / 2, pred.y - TILE / 2, TILE, TILE);

    ctx.shadowColor = COLORS.lure;
    ctx.shadowBlur = 8;
    ctx.fillStyle = COLORS.lure;
    ctx.beginPath();
    ctx.arc(pred.x, pred.y - 10, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  } else if (pred.type === PRED_LISTENER && sheet) {
    let frame = 0;
    switch (pred.dir) {
      case DIR_DOWN: frame = pred.animFrame % 2; break;
      case DIR_UP: frame = 2 + (pred.animFrame % 2); break;
      case DIR_LEFT: frame = 4 + (pred.animFrame % 2); break;
      case DIR_RIGHT: frame = 6 + (pred.animFrame % 2); break;
    }
    ctx.drawImage(sheet.frames[frame], pred.x - TILE / 2, pred.y - TILE / 2, TILE, TILE);

    if (getListenerPulseActive(pred) && sonarPulseSheet) {
      const pulseFrame = Math.floor((pred.pulseTimer - 1.8) / 0.3);
      if (pulseFrame >= 0 && pulseFrame < 8) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(
          sonarPulseSheet.frames[pulseFrame],
          pred.x - 64, pred.y - 64, 128, 128
        );
        ctx.globalCompositeOperation = 'source-over';
      }
    }
  } else if (pred.type === PRED_FLAREFISH && sheet) {
    let frame = 0;
    switch (pred.dir) {
      case DIR_DOWN: frame = pred.animFrame % 2; break;
      case DIR_UP: frame = 2 + (pred.animFrame % 2); break;
      case DIR_LEFT: frame = 4 + (pred.animFrame % 2); break;
      case DIR_RIGHT: frame = 6 + (pred.animFrame % 2); break;
    }
    ctx.drawImage(sheet.frames[frame], pred.x - TILE / 2, pred.y - TILE / 2, TILE, TILE);

    if (getFlarefishFlareActive(pred) && flareBloomSheet) {
      const phase = getFlarefishFlarePhase(pred);
      if (phase >= 0 && phase < 8) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(
          flareBloomSheet.frames[phase],
          pred.x - 64, pred.y - 64, 128, 128
        );
        ctx.globalCompositeOperation = 'source-over';
      }
    }
  }

  ctx.globalAlpha = 1;
}

export function drawBonusDrifter(
  ctx: CanvasRenderingContext2D,
  x: number, y: number,
  visible: boolean,
): void {
  if (!visible) return;
  ctx.globalAlpha = 0.9;
  ctx.shadowColor = COLORS.plankton;
  ctx.shadowBlur = 12;
  ctx.fillStyle = COLORS.plankton;
  ctx.beginPath();
  ctx.arc(x, y, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;
}

export function drawHUD(
  ctx: CanvasRenderingContext2D,
  score: number,
  lives: number,
  depth: number,
  sonarCooldown: number,
  inkCooldown: number,
  foragerSheet: AssetSheet | undefined,
): void {
  ctx.fillStyle = COLORS.text;
  ctx.font = '48px monospace';
  ctx.textBaseline = 'top';
  ctx.fillText(`${score}`, 16, 16);

  ctx.font = '16px monospace';
  ctx.fillStyle = COLORS.textDim;
  ctx.textAlign = 'right';
  ctx.fillText(MODE_LABEL, STAGE_W - 16, 16);
  ctx.textAlign = 'left';

  const bottomY = HUD_BOT_Y + 4;
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '16px monospace';
  ctx.textBaseline = 'top';

  for (let i = 0; i < lives; i++) {
    if (foragerSheet) {
      ctx.drawImage(foragerSheet.frames[0], 16 + i * 28, bottomY, 24, 24);
    } else {
      ctx.fillStyle = COLORS.player;
      ctx.beginPath();
      ctx.arc(16 + i * 28 + 12, bottomY + 12, 8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.textDim;
  ctx.fillText(`DEPTH ${depth}`, STAGE_W - 16, bottomY);
  ctx.textAlign = 'left';

  const sonarGaugeX = 200;
  const inkGaugeX = 310;
  const gaugeY = bottomY + 4;
  const gaugeW = 80;
  const gaugeH = 10;

  ctx.fillStyle = '#0a1422';
  ctx.fillRect(sonarGaugeX, gaugeY, gaugeW, gaugeH);
  ctx.fillStyle = COLORS.sonar;
  const sonarFill = 1 - (sonarCooldown / SONAR_COOLDOWN);
  ctx.fillRect(sonarGaugeX, gaugeY, gaugeW * sonarFill, gaugeH);
  ctx.strokeStyle = COLORS.textDim;
  ctx.strokeRect(sonarGaugeX, gaugeY, gaugeW, gaugeH);
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '10px monospace';
  ctx.textBaseline = 'top';
  ctx.fillText('SONAR', sonarGaugeX, gaugeY + gaugeH + 2);

  ctx.fillStyle = '#0a1422';
  ctx.fillRect(inkGaugeX, gaugeY, gaugeW, gaugeH);
  ctx.fillStyle = COLORS.ink;
  const inkFill = 1 - (inkCooldown / INK_COOLDOWN);
  ctx.fillRect(inkGaugeX, gaugeY, gaugeW * inkFill, gaugeH);
  ctx.strokeStyle = COLORS.textDim;
  ctx.strokeRect(inkGaugeX, gaugeY, gaugeW, gaugeH);
  ctx.fillStyle = COLORS.textDim;
  ctx.fillText('INK', inkGaugeX, gaugeY + gaugeH + 2);
}

export function drawTitleScreen(
  ctx: CanvasRenderingContext2D,
  selectedIdx: number,
  gameTime: number,
  maze: MazeData,
  wallSheet: AssetSheet | undefined,
): void {
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, STAGE_W, STAGE_H);

  ctx.globalAlpha = 0.08;
  for (let i = 0; i < 10; i++) {
    const px = 64 + (i * 128 + Math.sin(gameTime * 0.1 + i) * 20) % 1152;
    const py = 80 + (i * 64 + Math.cos(gameTime * 0.08 + i * 2) * 30) % 576;
    if (wallSheet) {
      ctx.drawImage(wallSheet.frames[17], px, py, 32, 32);
    }
  }
  ctx.globalAlpha = 1;

  ctx.fillStyle = COLORS.player;
  ctx.font = '72px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FATHOM', STAGE_W / 2, 180);

  ctx.fillStyle = COLORS.textDim;
  ctx.font = '24px monospace';
  ctx.fillText('HUNT IN THE DARK', STAGE_W / 2, 250);

  const menuItems = ['DIVE', 'HOW TO PLAY'];
  ctx.font = '22px monospace';
  ctx.textAlign = 'center';
  for (let i = 0; i < menuItems.length; i++) {
    const y = 350 + i * 50;
    if (i === selectedIdx) {
      ctx.fillStyle = COLORS.player;
      ctx.fillText(`> ${menuItems[i]} <`, STAGE_W / 2, y);
    } else {
      ctx.fillStyle = COLORS.textDim;
      ctx.fillText(menuItems[i], STAGE_W / 2, y);
    }
  }
}

export function drawHowToPlay(
  ctx: CanvasRenderingContext2D,
): void {
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, STAGE_W, STAGE_H);

  ctx.fillStyle = COLORS.text;
  ctx.font = '36px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('HOW TO PLAY', STAGE_W / 2, 60);

  ctx.font = '16px monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';

  const lines = [
    '',
    'CONTROLS:',
    '  Arrow keys / WASD — Move',
    '  Space — Sonar pulse (reveals corridors, finds predators)',
    '  Shift — Ink cloud (blinds Lure & Flarefish)',
    '  Esc / P — Pause',
    '',
    'SENSING:',
    '  Light travels straight — walls block your view.',
    '  Sound bends around corners — sonar reveals through corridors.',
    '  Brightness (from eating) widens your light but attracts the Lure.',
    '',
    'PREDATORS:',
    '  Lure (amber) — Hunts your light. Go dim or drop ink.',
    '  Listener (violet) — Hunts your sonar. Juke it at tight corners.',
    '  Flarefish (orange) — Flares to find you. Hide behind walls or use ink.',
    '',
    'Press Esc to return.',
  ];

  for (let i = 0; i < lines.length; i++) {
    ctx.fillStyle = lines[i].startsWith('  ') ? COLORS.textDim : COLORS.text;
    ctx.fillText(lines[i], 80, 100 + i * 26);
  }
}

export function drawPauseMenu(
  ctx: CanvasRenderingContext2D,
  selectedIdx: number,
): void {
  ctx.fillStyle = 'rgba(3, 6, 12, 0.8)';
  ctx.fillRect(0, 0, STAGE_W, STAGE_H);

  ctx.fillStyle = COLORS.text;
  ctx.font = '48px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PAUSED', STAGE_W / 2, 260);

  const items = ['RESUME', 'RESTART', 'QUIT TO MENU'];
  ctx.font = '22px monospace';
  for (let i = 0; i < items.length; i++) {
    const y = 350 + i * 50;
    if (i === selectedIdx) {
      ctx.fillStyle = COLORS.player;
      ctx.fillText(`> ${items[i]} <`, STAGE_W / 2, y);
    } else {
      ctx.fillStyle = COLORS.textDim;
      ctx.fillText(items[i], STAGE_W / 2, y);
    }
  }
}

export function drawDiveCountdown(
  ctx: CanvasRenderingContext2D,
  countdown: number,
): void {
  ctx.fillStyle = 'rgba(3, 6, 12, 0.5)';
  ctx.fillRect(0, 0, STAGE_W, STAGE_H);

  ctx.fillStyle = COLORS.text;
  ctx.font = '64px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('DIVE', STAGE_W / 2, STAGE_H / 2 - 40);
  ctx.font = '48px monospace';
  ctx.fillText(`${Math.ceil(countdown)}`, STAGE_W / 2, STAGE_H / 2 + 40);
}

export function drawTrenchCleared(
  ctx: CanvasRenderingContext2D,
  depth: number,
): void {
  ctx.fillStyle = 'rgba(3, 6, 12, 0.7)';
  ctx.fillRect(0, 0, STAGE_W, STAGE_H);

  ctx.fillStyle = COLORS.player;
  ctx.font = '48px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`DEPTH ${depth} CLEARED`, STAGE_W / 2, STAGE_H / 2);
}

export function drawGameOver(
  ctx: CanvasRenderingContext2D,
  score: number,
  depth: number,
  selectedIdx: number,
): void {
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, STAGE_W, STAGE_H);

  ctx.fillStyle = COLORS.text;
  ctx.font = '64px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('GAME OVER', STAGE_W / 2, 180);

  ctx.font = '28px monospace';
  ctx.fillStyle = COLORS.textDim;
  ctx.fillText(`SCORE: ${score}`, STAGE_W / 2, 280);
  ctx.fillText(`DEPTH: ${depth}`, STAGE_W / 2, 330);

  const items = ['PLAY AGAIN', 'MENU'];
  ctx.font = '22px monospace';
  for (let i = 0; i < items.length; i++) {
    const y = 420 + i * 50;
    if (i === selectedIdx) {
      ctx.fillStyle = COLORS.player;
      ctx.fillText(`> ${items[i]} <`, STAGE_W / 2, y);
    } else {
      ctx.fillStyle = COLORS.textDim;
      ctx.fillText(items[i], STAGE_W / 2, y);
    }
  }
}