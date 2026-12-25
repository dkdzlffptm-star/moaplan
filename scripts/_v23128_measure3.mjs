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
    const mk = (size, weight, tracking) => {
      const el = document.createElement('div');
      el.style.cssText = `position:absolute;visibility:hidden;white-space:nowrap;font-family:Pretendard,Apple SD Gothic Neo,system-ui,sans-serif;font-size:${size}px;font-weight:${weight};letter-spacing:${tracking}em`;
      document.body.appendChild(el);
      return el;
    };
    const out = {};
    const t16 = mk(16, 800, -0.025), t15 = mk(15, 800, -0.025), t145 = mk(14.5, 800, -0.025), t15n = mk(15, 800, 0);
    for (const [k, el, txt] of [
      ['title16_오사카', t16, '오사카 2박 3일'], ['title16_성수동', t16, '성수동 실내 데이트 5시간'],
      ['title15_성수동', t15, '성수동 실내 데이트 5시간'], ['title145_성수동', t145, '성수동 실내 데이트 5시간'], ['title15n_성수동', t15n, '성수동 실내 데이트 5시간'],
      ['title15_오사카', t15, '오사카 2박 3일'],
    ]) { el.textContent = txt; out[k] = Math.round(el.getBoundingClientRect().width * 10) / 10; }
    const s12 = mk(12, 600, 0), s12b = mk(12, 700, -0.025);
    for (const [k, el, txt] of [
      ['src_current', s12, 'OSM 기반 · 평점·영업시간 없음 · 직선거리 추정'],
      ['src_A', s12, 'OSM 기반 · 평점 없음 · 구글맵에서 확인 · 직선거리 추정'],
      ['src_B', s12, 'OSM 기반 · 평점 정보 없음 · 구글맵 확인 · 직선거리 추정'],
      ['src_C', s12, 'OSM 기반 · 평점 없음 · 구글맵에서 확인 · 도보 추정'],
      ['src_D', s12, 'OSM 기반 · 평점 정보 없음 → 구글맵에서 확인'],
      ['badge_Google', s12b, '지도 · Google'], ['badge_구글', s12b, '지도 · 구글'], ['badge_OSM', s12b, '지도 · OSM'], ['badge_Kakao', s12b, '지도 · Kakao'], ['badge_카카오', s12b, '지도 · 카카오'],
    ]) { el.textContent = txt; out[k] = Math.round(el.getBoundingClientRect().width * 10) / 10; }
    return out;
  });
  console.log(JSON.stringify(res, null, 1));
} finally {
  await browser.close();
  await server.close();
}
