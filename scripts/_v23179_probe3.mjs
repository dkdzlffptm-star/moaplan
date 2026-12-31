import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';
const deps = ['/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu','/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu','/workspace/.tools/chromedeps/lib/x86_64-linux-gnu','/workspace/.tools/libs/usr/lib/x86_64-linux-gnu','/workspace/.tools/libs/lib_x86_64-linux-gnu'].filter(existsSync);
process.env.LD_LIBRARY_PATH = [...deps, process.env.LD_LIBRARY_PATH ?? ''].join(':');
const ROOT = process.cwd(); const OUT = path.join(ROOT, 'qa-results', 'v23179-probe'); mkdirSync(OUT, { recursive: true });
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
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
  const cnt = await exCards.count();
  for (let i = 0; i < cnt; i += 1) { const t = (await exCards.nth(i).innerText().catch(() => '')) ?? ''; if (/오사카 2박 3일/.test(t)) { await exCards.nth(i).click().catch(() => undefined); break; } }
  await p.waitForTimeout(2500);
  for (let i = 0; i < 30; i += 1) { if (await p.getByTestId('route-map-title').count()) break; await p.waitForTimeout(400); }
  const tab = p.getByTestId('plan-subtab-map');
  if (await tab.count()) { await tab.click().catch(() => undefined); await p.waitForTimeout(1200); }
  for (let i = 0; i < 30; i += 1) { if (await p.getByTestId('route-map-title').count()) break; await p.waitForTimeout(400); }
  await p.locator('[data-testid="route-map-seg"]').first().scrollIntoViewIfNeeded().catch(() => undefined);
  await p.waitForTimeout(600);
  const measure = (tag) => p.evaluate((tag) => {
    const q = (s) => document.querySelector(s);
    const rr = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) }; };
    const pop = q('.leaflet-popup');
    const pins = [...document.querySelectorAll('.mp-pin')].map((el) => { const r = el.getBoundingClientRect(); return { state: el.getAttribute('data-pin-state'), t: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), r: Math.round(r.right), cx: Math.round(r.left + r.width / 2), cy: Math.round(r.top + r.height / 2) }; });
    return { tag, pos: pop?.getAttribute('data-mp-popup-pos'), overlap: pop?.getAttribute('data-mp-popup-overlap'), tip: (()=>{const t=q('.leaflet-popup-tip-container'); if(!t) return null; const r=t.getBoundingClientRect(); return {cx: Math.round((r.left+r.right)/2), l: Math.round(r.left), r: Math.round(r.right), ml: getComputedStyle(t).marginLeft, left: t.style.left};})(), selCx: (()=>{const el=document.querySelector('.mp-pin[data-pin-state="selected"]'); if(!el) return null; const r=el.getBoundingClientRect(); return Math.round(r.left+r.width/2);})(),
      popup: rr(pop?.querySelector('.leaflet-popup-content-wrapper')), map: rr(q('.leaflet-container')),
      actions: rr(q('[data-testid="map-selected-actions"]')),
      pins, popText: pop ? pop.innerText.replace(/\s+/g, ' ').trim().slice(0, 90) : null, scrollW: document.documentElement.scrollWidth };
  }, tag);
  console.log('pins', await p.locator('.mp-pin').count());
  await p.locator('.mp-pin').nth(1).click({ force: true }).catch(() => undefined);
  await p.waitForTimeout(700);
  console.log(JSON.stringify(await measure('sel')));
  await p.screenshot({ path: path.join(OUT, 'demo-sel.png') });
} finally { await browser.close(); if (server) server.httpServer?.close?.(); }
