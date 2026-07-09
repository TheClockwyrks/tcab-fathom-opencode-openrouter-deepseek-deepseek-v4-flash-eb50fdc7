import { chromium } from 'playwright';
import { createServer } from 'http';
import { readFileSync, existsSync } from 'fs';
import { join, extname } from 'path';

const PORT = 9891;
const SUB_PATH = '/sub/path/';
const DIST_DIR = join(import.meta.dirname || __dirname, 'dist');

const MIME: Record<string, string> = {
  '.html': 'text/html', '.js': 'application/javascript',
  '.css': 'text/css', '.png': 'image/png',
};

function serveDist(port: number, subPath: string): Promise<() => void> {
  return new Promise((resolve) => {
    const server = createServer((req, res) => {
      let pathname = req.url || '';
      if (pathname.startsWith(subPath)) pathname = pathname.slice(subPath.length - 1);
      let filePath = join(DIST_DIR, pathname);
      if (pathname === '/' || pathname === '') filePath = join(DIST_DIR, 'index.html');
      if (!existsSync(filePath)) { res.writeHead(404); res.end('Not found'); return; }
      res.writeHead(200, { 'Content-Type': MIME[extname(filePath)] || 'application/octet-stream' });
      res.end(readFileSync(filePath));
    });
    server.listen(port, () => resolve(() => server.close()));
  });
}

async function sleep(ms: number) { return new Promise(r => setTimeout(r, ms)); }

async function main() {
  const closeServer = await serveDist(PORT, SUB_PATH);
  const url = `http://localhost:${PORT}${SUB_PATH}`;
  console.log(`Server: ${url}`);

  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  p.on('pageerror', e => console.log('ERR:', e.message));
  await p.goto(url, { waitUntil: 'networkidle', timeout: 20000 });
  await sleep(2000);
  await p.keyboard.press('Enter');
  await sleep(3000);
  for (let i = 0; i < 15; i++) { await p.keyboard.press('ArrowUp'); await sleep(40); }
  await p.keyboard.press('g');
  await sleep(1500);

  const info = await p.evaluate(() => {
    const c = document.getElementById('game-canvas') as HTMLCanvasElement;
    const ctx = c.getContext('2d');
    if (!ctx) return 'no ctx';
    const dpr = window.devicePixelRatio || 1;
    const pts = [
      [640,180,'GAME OVER'],
      [640,280,'score'],
      [640,330,'depth'],
      [640,420,'play again'],
      [640,470,'menu'],
    ];
    return pts.map(([x,y,l]) => {
      const d = ctx.getImageData(x * dpr, y * dpr, 1, 1).data;
      return `${l}(${x},${y}): rgba(${d[0]},${d[1]},${d[2]},${d[3]})`;
    }).join('\n');
  });
  console.log('Game over screen:');
  console.log(info);

  await ctx.close();
  await browser.close();
  closeServer();
}

main().catch(e => { console.error('Fatal:', e); process.exit(1); });