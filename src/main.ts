import { Game } from './game';
import { initInput, consumeInput, InputState } from './input';
import { loadAllAssets } from './assets';
import { updateCanvasSize } from './renderer';

const FIXED_DT = 1 / 120;
const MAX_FRAME_TIME = 0.05;

async function main() {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  if (!canvas) {
    console.error('Canvas not found');
    return;
  }

  initInput();

  const loadingDiv = document.createElement('div');
  loadingDiv.style.cssText = 'position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);color:#46f0e0;font:24px monospace;';
  loadingDiv.textContent = 'LOADING...';
  document.body.appendChild(loadingDiv);

  try {
    await loadAllAssets();
  } catch (e) {
    console.error('Failed to load assets:', e);
    loadingDiv.textContent = 'ERROR LOADING ASSETS';
    return;
  }

  loadingDiv.remove();

  const game = new Game(canvas);

  updateCanvasSize(game.rs);
  window.addEventListener('resize', () => updateCanvasSize(game.rs));

  let accumulator = 0;
  let lastTime = performance.now() / 1000;

  function loop(time: number) {
    const now = time / 1000;
    let frameTime = now - lastTime;
    lastTime = now;

    if (frameTime > MAX_FRAME_TIME) {
      frameTime = MAX_FRAME_TIME;
    }

    accumulator += frameTime;

    const input = consumeInput();

    while (accumulator >= FIXED_DT) {
      game.update(FIXED_DT, input);
      accumulator -= FIXED_DT;
    }

    game.render();
    requestAnimationFrame(loop);
  }

  requestAnimationFrame((time) => {
    lastTime = time / 1000;
    requestAnimationFrame(loop);
  });
}

main().catch(console.error);