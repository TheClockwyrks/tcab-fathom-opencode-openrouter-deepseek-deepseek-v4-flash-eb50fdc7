import { defineConfig } from 'vite';
import { copyFileSync, mkdirSync, readdirSync, existsSync, statSync } from 'fs';
import { join, dirname, relative } from 'path';

export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
  plugins: [
    {
      name: 'copy-assets',
      closeBundle() {
        const srcDir = join(__dirname, 'assets');
        const dstDir = join(__dirname, 'dist', 'assets');
        if (!existsSync(srcDir)) return;
        const copyDir = (from: string, to: string) => {
          mkdirSync(to, { recursive: true });
          for (const entry of readdirSync(from)) {
            const s = join(from, entry);
            const d = join(to, entry);
            if (statSync(s).isDirectory()) {
              copyDir(s, d);
            } else {
              copyFileSync(s, d);
            }
          }
        };
        copyDir(srcDir, dstDir);
      },
    },
  ],
});