import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
const ROOT = process.cwd();
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => { try { for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done' })) localStorage.setItem(k, v); } catch {} });
const p = await ctx.newPage();
await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await p.waitForTimeout(1200);
const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
await p.waitForTimeout(1500);
await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' });
await p.waitForTimeout(1200);
await p.getByRole('button', { name: /성수동/ }).first().click().catch(() => undefined);
await p.waitForTimeout(2600);
for (let i = 0; i < 12; i += 1) {
  if (await p.getByTestId('map-meta-toggle').count()) break;
  const openMap = p.getByRole('button', { name: /지도 열기/ });
  if (await openMap.count()) { await openMap.first().click().catch(() => undefined); await p.waitForTimeout(900); }
  await p.evaluate(() => window.scrollBy(0, 400));
  await p.waitForTimeout(320);
}
await p.waitForTimeout(1000);
const info = async (label) => console.log(label, await p.evaluate(() => {
  const t = document.querySelector('[data-testid="map-meta-toggle"]');
  const r = t?.getBoundingClientRect();
  const cx = r ? Math.round(r.left + r.width / 2) : 0;
  const cy = r ? Math.round(r.top + r.height / 2) : 0;
  const at = r ? document.elementFromPoint(cx, cy) : null;
  return { expanded: t?.getAttribute('aria-expanded'), rect: r ? [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)] : null, cx, cy, at: at ? (at.getAttribute('data-testid') || at.tagName + '.' + String(at.className).slice(0, 40)) : null, scrollY: Math.round(window.scrollY), vh: window.innerHeight, metaBody: Boolean(document.querySelector('[data-testid="map-meta-body"]')), noteH: Math.round(document.querySelector('[data-testid="map-note"]')?.getBoundingClientRect().height ?? 0) };
}));
await info('before-open');
await p.getByTestId('map-meta-toggle').click().catch((e) => console.log('click1 err', e.message));
await p.waitForTimeout(420);
await info('after-open');
await p.getByTestId('map-badge-place').click({ force: true }).catch((e) => console.log('badge err', e.message));
await p.waitForTimeout(380);
await info('after-badge');
await p.getByTestId('map-meta-toggle').click({ force: true }).catch((e) => console.log('click2 err', e.message));
await p.waitForTimeout(380);
await info('after-toggle2');
await p.screenshot({ path: 'qa-results/_v2385_probe_t2359.png' });
await browser.close();
if (server) await server.close();
