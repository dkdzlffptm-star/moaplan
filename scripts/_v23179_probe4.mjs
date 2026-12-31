import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';
const deps = ['/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu','/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu','/workspace/.tools/chromedeps/lib/x86_64-linux-gnu','/workspace/.tools/libs/usr/lib/x86_64-linux-gnu','/workspace/.tools/libs/lib_x86_64-linux-gnu'].filter(existsSync);
process.env.LD_LIBRARY_PATH = [...deps, process.env.LD_LIBRARY_PATH ?? ''].join(':');
const ROOT = process.cwd(); mkdirSync(path.join(ROOT, 'qa-results', 'v23179-probe'), { recursive: true });
const BASE = 'http://127.0.0.1:4173';
const server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const initScript = () => { try { for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v); } catch {} };
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
  await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
  const p = await ctx.newPage();
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
  for (let i = 0; i < 25; i += 1) { if (await p.getByTestId('plan-card').count()) break; await p.waitForTimeout(400); }
  await p.waitForTimeout(600);
  const exToggle = p.getByTestId('home-example-toggle').first();
  if (await exToggle.count()) { const openState = await p.getByTestId('home-example-group').first().getAttribute('data-open'); if (openState !== '1') { await exToggle.click().catch(() => undefined); await p.waitForTimeout(600); } }
  const exCards = p.locator('#home-example-list [data-testid="plan-card"]');
  for (let i = 0; i < await exCards.count(); i += 1) { const t = (await exCards.nth(i).innerText().catch(() => '')) ?? ''; if (/오사카 2박 3일/.test(t)) { await exCards.nth(i).click().catch(() => undefined); break; } }
  await p.waitForTimeout(2500);
  for (let i = 0; i < 30; i += 1) { if (await p.getByTestId('plan-subtab-map').count()) break; await p.waitForTimeout(400); }
  const tab = p.getByTestId('plan-subtab-map');
  if (await tab.count()) { await tab.click().catch(() => undefined); await p.waitForTimeout(1200); }
  for (let i = 0; i < 30; i += 1) { if (await p.getByTestId('route-map-title').count()) break; await p.waitForTimeout(400); }
  await p.locator('[data-testid="route-map-seg"]').first().scrollIntoViewIfNeeded().catch(() => undefined);
  await p.waitForTimeout(600);
  const n = await p.locator('.mp-pin').count();
  for (let i = 0; i < n; i += 1) {
    await p.locator('.mp-pin').nth(i).click({ force: true }).catch(() => undefined);
    await p.waitForTimeout(600);
    const r = await p.evaluate(() => {
      const pop = document.querySelector('.leaflet-popup');
      const wrap = pop?.querySelector('.leaflet-popup-content-wrapper')?.getBoundingClientRect();
      const map = document.querySelector('.leaflet-container')?.getBoundingClientRect();
      const act = document.querySelector('[data-testid="map-selected-actions"]')?.getBoundingClientRect();
      const pins = [...document.querySelectorAll('.mp-pin')].filter((el) => el.getAttribute('data-pin-state') !== 'selected').map((el) => { const b = el.getBoundingClientRect(); return { cx: Math.round(b.left + b.width / 2), cy: Math.round(b.top + b.height / 2), state: el.getAttribute('data-pin-state') }; });
      let hits15 = 0, hits17 = 0;
      if (wrap) for (const c of pins) { if (wrap.right > c.cx - 15 + 2 && wrap.left < c.cx + 15 - 2 && wrap.bottom > c.cy - 15 + 2 && wrap.top < c.cy + 15 - 2) hits15 += 1; if (wrap.right > c.cx - 17 + 2 && wrap.left < c.cx + 17 - 2 && wrap.bottom > c.cy - 17 + 2 && wrap.top < c.cy + 17 - 2) hits17 += 1; }
      const actHit = wrap && act ? (wrap.right > act.left && wrap.left < act.right && wrap.bottom > act.top && wrap.top < act.bottom) : null;
      return { pos: pop?.getAttribute('data-mp-popup-pos'), overlap: pop?.getAttribute('data-mp-popup-overlap'), hits15, hits17, actHit, wrap: wrap ? [Math.round(wrap.left), Math.round(wrap.top), Math.round(wrap.right), Math.round(wrap.bottom)] : null, map: map ? [Math.round(map.left), Math.round(map.top), Math.round(map.right), Math.round(map.bottom)] : null, pins };
    });
    console.log('pin', i, JSON.stringify(r));
  }
} finally { await browser.close(); if (server) server.httpServer?.close?.(); }
