import { copyFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages 는 https://<계정>.github.io/moaplan/ 서브패스로 서비스된다.
// 그때만 base 를 '/moaplan/' 으로 두고, 로컬 개발·preview 는 기존처럼 '/' 를 쓴다.
const GITHUB_PAGES = Boolean(process.env.GITHUB_PAGES);

/**
 * GitHub Pages 용 SPA 폴백.
 * - 알 수 없는 경로는 404.html 을 돌려주므로, 빌드된 index.html 을 404.html 로 복사해
 *   /moaplan/plan/xxx 같은 딥링크를 새로고침해도 앱이 그대로 뜨게 한다.
 * - .nojekyll 은 Jekyll 처리를 건너뛰어 assets/ 경로가 그대로 서비스되게 한다.
 */
function githubPagesFallback() {
  return {
    name: 'moaplan:github-pages-fallback',
    apply: 'build' as const,
    writeBundle(outputOptions: { dir?: string }) {
      const dir = outputOptions.dir ?? 'dist';
      copyFileSync(join(dir, 'index.html'), join(dir, '404.html'));
      writeFileSync(join(dir, '.nojekyll'), '');
    },
  };
}

export default defineConfig({
  base: GITHUB_PAGES ? '/moaplan/' : '/',
  plugins: [react(), githubPagesFallback()],
  server: { host: '0.0.0.0', port: 5173 },
  preview: { host: '0.0.0.0', port: 4173 },
  build: {
    outDir: 'dist',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          supabase: ['@supabase/supabase-js'],
          dnd: ['@dnd-kit/core', '@dnd-kit/sortable', '@dnd-kit/utilities'],
          leaflet: ['leaflet'],
        },
      },
    },
  },
});
