export interface AssetSheet {
  frames: HTMLImageElement[];
  frameW: number;
  frameH: number;
}

const cache = new Map<string, AssetSheet>();

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load ${url}`));
    img.src = url;
  });
}

export async function loadSheet(basePath: string, count: number, frameW: number, frameH: number): Promise<AssetSheet> {
  const key = `${basePath}:${count}`;
  if (cache.has(key)) return cache.get(key)!;
  const urls: string[] = [];
  for (let i = 0; i < count; i++) {
    urls.push(`${basePath}${i}.png`);
  }
  const images = await Promise.all(urls.map(loadImage));
  const sheet: AssetSheet = { frames: images, frameW, frameH };
  cache.set(key, sheet);
  return sheet;
}

export function getSheet(basePath: string, count: number): AssetSheet | undefined {
  const key = `${basePath}:${count}`;
  return cache.get(key);
}

export const ASSET_PATHS = {
  glimmerfin: './assets/glimmerfin/',
  lanternjaw: './assets/lanternjaw/',
  gloamfin: './assets/gloamfin/',
  flarefish: './assets/flarefish/',
  sonarPulse: './assets/sonar-pulse/',
  flareBloom: './assets/flare-bloom/',
  trenchWalls: './assets/trench-walls/',
};

export const ASSET_FRAMES = {
  glimmerfin: 8,
  lanternjaw: 16,
  gloamfin: 8,
  flarefish: 8,
  sonarPulse: 8,
  flareBloom: 8,
  trenchWalls: 19,
};

export const ASSET_SIZE = {
  sprite: 32,
  tile: 32,
  effect: 128,
};

export async function loadAllAssets(): Promise<void> {
  const promises = [
    loadSheet(ASSET_PATHS.glimmerfin, ASSET_FRAMES.glimmerfin, ASSET_SIZE.sprite, ASSET_SIZE.sprite),
    loadSheet(ASSET_PATHS.lanternjaw, ASSET_FRAMES.lanternjaw, ASSET_SIZE.sprite, ASSET_SIZE.sprite),
    loadSheet(ASSET_PATHS.gloamfin, ASSET_FRAMES.gloamfin, ASSET_SIZE.sprite, ASSET_SIZE.sprite),
    loadSheet(ASSET_PATHS.flarefish, ASSET_FRAMES.flarefish, ASSET_SIZE.sprite, ASSET_SIZE.sprite),
    loadSheet(ASSET_PATHS.sonarPulse, ASSET_FRAMES.sonarPulse, ASSET_SIZE.effect, ASSET_SIZE.effect),
    loadSheet(ASSET_PATHS.flareBloom, ASSET_FRAMES.flareBloom, ASSET_SIZE.effect, ASSET_SIZE.effect),
    loadSheet(ASSET_PATHS.trenchWalls, ASSET_FRAMES.trenchWalls, ASSET_SIZE.tile, ASSET_SIZE.tile),
  ];
  await Promise.all(promises);
}