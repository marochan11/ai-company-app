import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// 画面は web/ に置き、ビルド結果は dist/ に出す。
// アーティファクトとして公開するので、ファイルは相対パスで読み込む（base: './'）。
export default defineConfig({
  root: 'web',
  base: './',
  plugins: [react(), tailwindcss()],
  build: { outDir: '../dist', emptyOutDir: true },
  server: { port: 5173 },
});
