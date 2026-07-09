import { DIR_UP, DIR_DOWN, DIR_LEFT, DIR_RIGHT, DIR_NONE } from './constants';

export interface InputState {
  desiredDir: number;
  sonarPressed: boolean;
  inkPressed: boolean;
  pausePressed: boolean;
  confirmPressed: boolean;
  backPressed: boolean;
  menuUp: boolean;
  menuDown: boolean;
  debugGameOver: boolean;
}

const keys = new Set<string>();
const justPressed = new Set<string>();

export function handleKeyDown(e: KeyboardEvent): void {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k) ||
      ['w', 'a', 's', 'd', 'shift', 'escape', 'p', 'enter', 'g'].includes(k)) {
    e.preventDefault();
  }
  if (!keys.has(k)) {
    justPressed.add(k);
  }
  keys.add(k);
}

export function handleKeyUp(e: KeyboardEvent): void {
  const k = e.key.toLowerCase();
  keys.delete(k);
}

export function consumeInput(): InputState {
  const state: InputState = {
    desiredDir: DIR_NONE,
    sonarPressed: false,
    inkPressed: false,
    pausePressed: false,
    confirmPressed: false,
    backPressed: false,
    menuUp: false,
    menuDown: false,
  };

  if (keys.has('arrowup') || keys.has('w')) state.desiredDir = DIR_UP;
  else if (keys.has('arrowdown') || keys.has('s')) state.desiredDir = DIR_DOWN;
  else if (keys.has('arrowleft') || keys.has('a')) state.desiredDir = DIR_LEFT;
  else if (keys.has('arrowright') || keys.has('d')) state.desiredDir = DIR_RIGHT;

  if (justPressed.has(' ')) state.sonarPressed = true;
  if (justPressed.has('shift')) state.inkPressed = true;
  if (justPressed.has('escape') || justPressed.has('p')) state.pausePressed = true;
  if (justPressed.has('enter')) state.confirmPressed = true;
  if (justPressed.has('escape')) state.backPressed = true;
  if (justPressed.has('arrowup') || justPressed.has('w')) state.menuUp = true;
  if (justPressed.has('arrowdown') || justPressed.has('s')) state.menuDown = true;
  if (justPressed.has(' ')) state.confirmPressed = true;
  if (justPressed.has('g')) state.debugGameOver = true;

  justPressed.clear();
  return state;
}

export function initInput(): void {
  window.addEventListener('keydown', handleKeyDown);
  window.addEventListener('keyup', handleKeyUp);
}

export function initAudioContextOnInteraction(): void {
  const handler = () => {
    document.removeEventListener('keydown', handler);
    document.removeEventListener('click', handler);
  };
  document.addEventListener('keydown', handler);
  document.addEventListener('click', handler);
}