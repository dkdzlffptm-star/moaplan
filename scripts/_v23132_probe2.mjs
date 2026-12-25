import { preview } from 'vite';
import { chromium } from 'playwright';
import path from 'node:path';
const ROOT = process.cwd();
const BASE = 'http://127.0.0.1:4178';
const server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4178, strictPort: true }, logLevel: 'error' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => { try { for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v); } catch { /* ignore */ } });
const p = await ctx.newPage();
await p.goto(`${BASE}/`, { waitUntil: 'networkidle' }); await p.waitForTimeout(800);
const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first(); if (await enter.count()) { await enter.click().catch(() => {}); await p.waitForTimeout(1200); }
if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => {}); await p.waitForTimeout(1800); }
await p.getByRole('button', { name: /성수동/ }).first().click().catch(() => {}); await p.waitForTimeout(2400);
await p.getByTestId('plan-subtab-map').first().click().catch(() => {}); await p.waitForTimeout(1400);
for (let i = 0; i < 10; i += 1) { if (await p.getByTestId('map-note').count()) break; const ob = p.locator('[aria-label="지도 열기"]').first(); if (await ob.count()) { await ob.click().catch(() => {}); await p.waitForTimeout(700); } await p.evaluate(() => window.scrollBy(0, 300)); await p.waitForTimeout(250); }
await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => {});
await p.waitForTimeout(800);
const r = await p.evaluate(() => {
  const segs = [...document.querySelectorAll('[data-testid="route-map-seg"]')].map((e) => { const b = e.getBoundingClientRect(); return { t: Math.round(b.top), b: Math.round(b.bottom), h: Math.round(b.height), w: Math.round(b.width), text: (e.innerText || '').replace(/\n/g, ' | ') }; });
  const segBox = document.querySelector('[data-testid="route-map-segments"]')?.getBoundingClientRect();
  const note = document.querySelector('[data-testid="map-note"]')?.getBoundingClientRect();
  const kids = [...document.querySelector('[data-testid="map-note"]').children].map((e) => ({ tid: e.getAttribute('data-testid'), t: Math.round(e.getBoundingClientRect().top), h: Math.round(e.getBoundingClientRect().height), text: (e.innerText || '').replace(/\s+/g, ' ').slice(0, 60) }));
  const fn = document.querySelector('[data-testid="map-note-footnotes"]');
  const fnKids = fn ? [...fn.children].map((e) => ({ tid: e.getAttribute('data-testid'), t: Math.round(e.getBoundingClientRect().top), h: Math.round(e.getBoundingClientRect().height), text: (e.innerText || '').replace(/\s+/g, ' ').slice(0, 70) })) : [];
  return { segs, segBox: segBox ? { t: Math.round(segBox.top), h: Math.round(segBox.height) } : null, note: note ? { t: Math.round(note.top), h: Math.round(note.height) } : null, kids, fnKids, innerH: innerHeight, scrollY: Math.round(scrollY) };
});
console.log(JSON.stringify(r, null, 1));
await p.screenshot({ path: path.join(ROOT, 'qa-results/_v23132_probe/map-collapsed2.png') });
await browser.close(); await server.close();
