import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib/x86_64-linux-gnu'];
  const extra = [sysroot, ...deps].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const ROOT = process.cwd();
const BASE = 'http://127.0.0.1:4173';
const server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  const p = await ctx.newPage();
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1500);
  await p.evaluate(() => document.fonts.ready);
  const res = await p.evaluate(() => {
    const el = document.createElement('div');
    el.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;font-family:Pretendard,system-ui,sans-serif;font-size:12px;font-weight:400;color:#8B95A1';
    document.body.appendChild(el);
    const cands = [
      'OSM 기반 · 평점·영업시간 없음 · 직선거리 추정',
      'OSM 기반 · 평점 없음 · 구글맵 확인 · 직선거리 추정',
      'OSM 기반 · 평점 없음 → 구글맵 확인 · 직선거리 추정',
      'OSM 기반 · 평점 없음 · 구글맵에서 확인 · 도보 추정',
      'OSM · 평점 없음 · 구글맵에서 확인 · 직선거리 추정',
      'OSM 기반 · 평점 정보 없음 · 구글맵 확인 · 직선거리 추정',
      'OSM 기반 · 평점 없음(구글맵) · 직선거리 추정',
      'OSM 기반 · 평점 없음 · 구글맵 확인 · 거리 추정',
      '이름·좌표만 저장 · 평점 정보 없음 · 지도 앱 확인 · 직선거리 추정',
      'OSM 기반 · 평점 정보 없음 → 구글맵에서 확인',
    ];
    return cands.map((t) => { el.textContent = t; return { t, w: Math.round(el.getBoundingClientRect().width * 10) / 10 }; });
  });
  console.log(JSON.stringify(res, null, 1));
} finally {
  await browser.close();
  await server.close();
}
