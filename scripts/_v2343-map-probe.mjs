/** 지도 렌더 탐침 — 데모에서 동선 지도의 타일·핀이 지금 뜨는지(외부 타일/키 문제인지 확인). */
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
const failed = [];
p.on('requestfailed', (r) => failed.push(`${r.url().slice(0, 90)} ${r.failure()?.errorText}`));
p.on('console', (m) => { if (/error|Error/.test(m.text())) failed.push(`console: ${m.text().slice(0, 120)}`); });
await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await p.waitForTimeout(700);
const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1400); }
if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
await p.getByTestId('plan-card').first().click();
await p.getByText('Day 1').first().waitFor({ timeout: 25000 });
await p.waitForTimeout(1500);
await p.getByText(/Day 1 동선 지도/).first().scrollIntoViewIfNeeded().catch(() => undefined);
await p.waitForTimeout(6000);
const state = await p.evaluate(() => {
  const map = document.querySelector('.leaflet-container');
  const tiles = [...document.querySelectorAll('img.leaflet-tile')];
  const loaded = tiles.filter((t) => t.complete && t.naturalWidth > 0);
  return {
    hasMap: Boolean(map),
    mapClass: map?.className ?? null,
    tiles: tiles.length,
    loaded: loaded.length,
    pins: document.querySelectorAll('.mp-pin').length,
    markers: document.querySelectorAll('.leaflet-marker-icon').length,
    badge: document.querySelector('[data-testid="map-fallback-badge"]')?.textContent?.trim() ?? null,
    size: map ? `${Math.round(map.getBoundingClientRect().width)}×${Math.round(map.getBoundingClientRect().height)}` : null,
    body: document.body.innerText.slice(0, 400),
  };
});
console.log(JSON.stringify({ state, failed: failed.slice(0, 8) }, null, 1));
await p.screenshot({ path: '/workspace/work/moaplan/qa-results/v2343/probe/06-map.png' });
await browser.close();
await server.close();
