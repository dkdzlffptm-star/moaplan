import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
const extra = ['/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu','/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu','/workspace/.tools/chromedeps/lib/x86_64-linux-gnu','/workspace/.tools/libs/usr/lib/x86_64-linux-gnu','/workspace/.tools/libs/lib/x86_64-linux-gnu'].filter(existsSync);
process.env.LD_LIBRARY_PATH = [...extra, String(process.env.LD_LIBRARY_PATH ?? '')].join(':');
const server = await preview({ root: process.cwd(), preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const url = 'http://127.0.0.1:4173';
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => { try { for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v); } catch {} });
await ctx.route(/maps\.googleapis\.com/, (r) => r.abort());
const p = await ctx.newPage();
p.on('pageerror', (e) => console.log('PAGEERR', String(e?.message).slice(0, 200)));
await p.goto(`${url}/`, { waitUntil: 'networkidle' });
await p.waitForTimeout(900);
const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
if (await enter.count()) { await enter.click().catch(() => {}); await p.waitForTimeout(1500); }
if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => {}); await p.waitForTimeout(2200); }
await p.goto(`${url}/#/`, { waitUntil: 'networkidle' }).catch(() => {});
await p.waitForTimeout(1000);
await p.getByRole('button', { name: /성수동/ }).first().click().catch(() => {});
await p.waitForTimeout(2300);
for (let i = 0; i < 10; i += 1) { if (await p.getByTestId('map-note').count()) break; await p.evaluate(() => window.scrollBy(0, 320)); await p.waitForTimeout(300); }
await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => {});
await p.waitForTimeout(900);
const read = () => p.evaluate(() => {
  const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').slice(0, 30), w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), fs: cs.fontSize, lh: cs.lineHeight, disp: cs.display }; };
  return { line: one('map-note-default-line'), limit: one('map-transit-limit'), detail: one('map-note-detail'), noteH: Math.round(document.querySelector('[data-testid="map-note"]')?.getBoundingClientRect().height ?? 0), scrollY: Math.round(window.scrollY), meta: Boolean(document.querySelector('[data-testid="map-meta-body"]')), single: Boolean(document.querySelector('[data-testid="map-single-place-hint"]')) };
});
console.log('BEFORE', JSON.stringify(await read()));
await p.getByTestId('map-meta-toggle').first().click().catch((e) => console.log('clickerr', e.message.slice(0, 120)));
for (const ms of [200, 500, 1000]) { await p.waitForTimeout(ms); console.log('AFTER' + ms, JSON.stringify(await read())); }
await p.screenshot({ path: 'qa-results/v23118-probe/meta-open.png' });
await browser.close(); await server.close().catch(() => {});
