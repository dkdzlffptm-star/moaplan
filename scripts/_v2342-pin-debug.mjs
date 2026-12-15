/**
 * 핀 간격 디버그 — 성수동(모임·당일) 일정의 동선 지도에서 핀 좌표·간격·줌을 시간순으로 잰다.
 *   npm run build:demo && node scripts/_v2342-pin-debug.mjs
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
mkdirSync(path.join(ROOT, 'qa-results', 'v2342', 'probe'), { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
    process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
}
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => {
  try { localStorage.setItem('moaplan:tour:optout', '1'); localStorage.setItem('moaplan.profile.skip', '1'); } catch { /* ignore */ }
});
const p = await ctx.newPage();
const measure = () => p.evaluate(() => {
  const pins = [...document.querySelectorAll('.mp-pin')].map((el) => {
    const r = el.getBoundingClientRect();
    return { n: (el.textContent ?? '').trim(), x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) };
  });
  let min = null;
  let pair = null;
  for (let i = 0; i < pins.length; i += 1) for (let j = i + 1; j < pins.length; j += 1) {
    const d = Math.hypot(pins[i].x - pins[j].x, pins[i].y - pins[j].y);
    if (min === null || d < min) { min = d; pair = [pins[i].n, pins[j].n]; }
  }
  const mapEl = document.querySelector('.mp-leaflet');
  const zoom = mapEl ? mapEl.getBoundingClientRect() : null;
  return { pins, min: min === null ? null : Math.round(min * 10) / 10, pair, tiles: document.querySelectorAll('img.leaflet-tile').length, mapH: zoom ? Math.round(zoom.height) : null };
});

try {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기/ }).first();
  if (await enter.count()) { await enter.click(); await p.waitForTimeout(1800); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click(); await p.waitForTimeout(2600); }
  await p.waitForTimeout(800);
  const titles = await p.evaluate(() => [...document.querySelectorAll('[data-testid="plan-card"]')].map((c) => (c.querySelector('h3')?.textContent ?? '').trim()));
  console.log('cards', titles);
  await p.getByTestId('plan-card').first().click();
  await p.getByText('Day 1').first().waitFor({ timeout: 25000 });
  await p.waitForTimeout(2000);
  await p.getByText(/Day \d 동선 지도/).first().scrollIntoViewIfNeeded().catch(() => undefined);
  for (const ms of [1200, 2500, 4000, 6000]) {
    await p.waitForTimeout(ms === 1200 ? 1200 : ms - 1200);
    console.log('t+' + ms, JSON.stringify(await measure()));
  }
  await p.screenshot({ path: path.join(ROOT, 'qa-results', 'v2342', 'probe', 'pin-debug.png') });
} catch (error) {
  console.log('ERR', String(error).slice(0, 300));
} finally {
  await browser.close();
  await server?.close();
}
