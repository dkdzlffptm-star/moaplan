/** 지도 렌더 탐침 2 — 동선 지도 카드까지 스크롤해서 타일·핀·폴백 배지 상태를 본다. */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';

{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
    process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
}
const BASE = 'http://127.0.0.1:4173';
const server = await preview({ root: process.cwd(), preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => { try { localStorage.setItem('moaplan.profile.skip', '1'); } catch { /* ignore */ } });
const p = await ctx.newPage();
const logs = [];
p.on('requestfailed', (r) => logs.push(`FAILED ${r.url().slice(0, 100)} ${r.failure()?.errorText}`));
p.on('response', (r) => { if (/googleapis|openstreetmap|kakao/.test(r.url())) logs.push(`${r.status()} ${r.url().slice(0, 100)}`); });
p.on('console', (m) => { if (m.type() === 'error') logs.push(`console ${m.text().slice(0, 160)}`); });
await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await p.waitForTimeout(700);
const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1400); }
if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
await p.getByTestId('plan-card').first().click();
await p.getByText('Day 1').first().waitFor({ timeout: 25000 });
await p.waitForTimeout(1200);
/* 동선 지도 카드 찾기 — 접혀 있으면 펼친다 */
const title = p.getByText(/Day 1 동선 지도/).first();
const has = await title.count();
if (has) { await title.scrollIntoViewIfNeeded().catch(() => undefined); }
else { for (let i = 0; i < 6; i += 1) { await p.mouse.wheel(0, 700); await p.waitForTimeout(400); } }
await p.waitForTimeout(7000);
const state = await p.evaluate(() => {
  const maps = [...document.querySelectorAll('.leaflet-container')];
  const tiles = [...document.querySelectorAll('img.leaflet-tile')];
  return {
    maps: maps.length,
    mapClasses: maps.map((m) => m.className.slice(0, 80)),
    tiles: tiles.length,
    loaded: tiles.filter((t) => t.complete && t.naturalWidth > 0).length,
    pins: document.querySelectorAll('.mp-pin').length,
    markers: document.querySelectorAll('.leaflet-marker-icon').length,
    badges: [...document.querySelectorAll('[data-testid*="map"]')].map((el) => `${el.dataset.testid}:${(el.textContent ?? '').trim().slice(0, 40)}`).slice(0, 8),
    googleLoaded: typeof window.google?.maps !== 'undefined',
    titleFound: document.body.innerText.includes('동선 지도'),
    scrollY: Math.round(window.scrollY),
  };
});
console.log(JSON.stringify({ state, logs: logs.slice(0, 20) }, null, 1));
await p.screenshot({ path: '/workspace/work/moaplan/qa-results/v2343/probe/06-map.png' });
await browser.close();
await server.close();
