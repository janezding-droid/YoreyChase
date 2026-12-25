import { readFileSync } from 'node:fs';
import { defineConfig } from 'vitest/config';
import preact from '@preact/preset-vite';
import tailwindcss from '@tailwindcss/vite';

const releases = (JSON.parse(readFileSync(new URL('./public/version.json', import.meta.url), 'utf8')) as { list: { b: string }[] }).list;
const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };

// 與右鋭特攻相同：正式建置輸出到 docs/ 並提交，GitHub Pages 從 main 的 /docs 發布
export default defineConfig(({ command }) => ({
  base: './',
  plugins: [preact(), tailwindcss()],
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __BUILD__: JSON.stringify(command === 'build' ? releases.at(-1)?.b ?? '' : ''),
    __BUILD_TIME_MS__: JSON.stringify(Date.now()),
  },
  build: {
    outDir: 'docs',
    emptyOutDir: true,
    target: 'es2022',
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (id.includes('node_modules/three')) return 'three';
          if (id.includes('node_modules/firebase') || id.includes('node_modules/@firebase')) return 'firebase';
          return undefined;
        },
      },
    },
  },
  test: { include: ['tests/**/*.test.ts'], environment: 'node' },
}));
