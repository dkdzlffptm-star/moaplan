import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
const ROOT = process.cwd();
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib/x86_64-linux-gnu'];
  const extra = [sysroot, ...deps].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const initScript = () => { try { for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v); } catch {} };
const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx2.addInitScript(initScript);
await ctx2.route(/maps\.googleapis\.com/, (r) => r.abort());
const p2 = await ctx2.newPage();
await p2.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await p2.waitForTimeout(900);
const enter = p2.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
if (await enter.count()) { await enter.click().catch(() => undefined); await p2.waitForTimeout(1500); }
if (await p2.getByTestId('profile-save').count()) { await p2.getByTestId('profile-save').click().catch(() => undefined); await p2.waitForTimeout(2200); }
await p2.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
await p2.waitForTimeout(1200);
const card = p2.getByRole('button', { name: /성수동/ }).first();
if (await card.count()) { await card.click().catch(() => undefined); await p2.waitForTimeout(2400); }
const mapTab2 = p2.getByTestId('plan-subtab-map');
if (await mapTab2.count()) { await mapTab2.click().catch(() => undefined); await p2.waitForTimeout(1400); }
for (let i = 0; i < 10; i += 1) {
  if (await p2.getByTestId('map-note').count()) break;
  const ob = p2.locator('[aria-label="지도 열기"]').first();
  if (await ob.count()) { await ob.click().catch(() => undefined); await p2.waitForTimeout(800); }
  await p2.evaluate(() => window.scrollBy(0, 320));
  await p2.waitForTimeout(300);
}
await p2.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
await p2.waitForTimeout(900);
const before = await p2.evaluate(() => {
  const el = document.querySelector('[data-testid="map-note-detail"]');
  const r = el?.getBoundingClientRect();
  return { text: el?.innerText, h: r ? Math.round(r.height) : null, html: document.querySelector('[data-testid="map-note-footnotes"]')?.outerHTML?.slice(0, 1500), lang: document.documentElement.lang, bodyClass: document.body.className, metaOpen: document.querySelector('[data-testid="map-meta-toggle"]')?.innerText };
});
console.log('BEFORE', JSON.stringify(before, null, 1));
await p2.getByTestId('map-meta-toggle').click().catch((e) => console.log('clickerr', e.message));
await p2.waitForTimeout(500);
const after = await p2.evaluate(() => {
  const el = document.querySelector('[data-testid="map-note-detail"]');
  const r = el?.getBoundingClientRect();
  const cs = el ? getComputedStyle(el) : null;
  return { text: el?.innerText, h: r ? Math.round(r.height) : null, html: document.querySelector('[data-testid="map-note-footnotes"]')?.outerHTML?.slice(0, 2000), display: cs?.display, vis: cs?.visibility, fs: cs?.fontSize, metaToggle: document.querySelector('[data-testid="map-meta-toggle"]')?.innerText };
});
console.log('AFTER', JSON.stringify(after, null, 1));
await browser.close();
if (server) await server.close();
