import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib/x86_64-linux-gnu'];
process.env.LD_LIBRARY_PATH = [...[sysroot, ...deps].filter((d) => existsSync(d)), String(process.env.LD_LIBRARY_PATH ?? '')].join(':');
const server = await preview({ root: process.cwd(), preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'error' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const p = await browser.newPage({ viewport: { width: 360, height: 800 } });
await p.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
await p.waitForTimeout(800);
const texts = [
  'OSM 기반 · 평점·영업시간 없음 · 직선거리 추정',
  '이름·좌표만 저장 · 평점·영업시간 없음 · 직선거리 추정',
  '이름·좌표만 · 평점·영업시간 없음 · 직선거리 추정',
  '이름·좌표만 저장 · 평점·영업시간 없음',
  '이름·좌표 저장 · 평점·영업시간 없음 · 직선거리 추정',
];
const r = await p.evaluate((arr) => {
  const el = document.createElement('span');
  el.style.cssText = 'position:absolute;visibility:hidden;font-size:12px;white-space:nowrap;font-family:inherit';
  document.body.appendChild(el);
  const out = {};
  for (const t of arr) { el.textContent = t; out[t] = Math.round(el.getBoundingClientRect().width); }
  return out;
}, texts);
console.log(r);
await browser.close(); await server.close();
