import { preview } from 'vite';
import { chromium } from 'playwright';
import path from 'node:path';
import { existsSync } from 'node:fs';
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
const server = inUse ? null : await preview({ root: process.cwd(), preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'error' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => { try { for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v); } catch {} });
await ctx.route(/maps\.googleapis\.com/, (r) => r.abort());
const p = await ctx.newPage();
await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await p.waitForTimeout(900);
const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
if (await enter.count()) { await enter.click().catch(() => {}); await p.waitForTimeout(1500); }
if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => {}); await p.waitForTimeout(2200); }
await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => {});
await p.waitForTimeout(1200);
const card = p.getByRole('button', { name: /성수동/ }).first();
console.log('card', await card.count());
if (await card.count()) { await card.click().catch(() => {}); await p.waitForTimeout(2400); }
const mt = p.getByTestId('plan-subtab-map');
if (await mt.count()) { await mt.click().catch(() => {}); await p.waitForTimeout(1400); }
for (let i = 0; i < 10; i += 1) { if (await p.getByTestId('map-note').count()) break; await p.evaluate(() => window.scrollBy(0, 320)); await p.waitForTimeout(300); }
await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => {});
await p.waitForTimeout(900);
const dump = () => p.evaluate(() => {
  const q = (s) => document.querySelector(s);
  const info = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').slice(0, 50), w: Math.round(r.width), h: Math.round(r.height), disp: cs.display, vis: cs.visibility, op: cs.opacity }; };
  return { toggle: q('[data-testid="map-meta-toggle"]') ? { text: q('[data-testid="map-meta-toggle"]').innerText.trim(), exp: q('[data-testid="map-meta-toggle"]').getAttribute('aria-expanded') } : null, body: Boolean(q('[data-testid="map-meta-body"]')), line: info(q('[data-testid="map-note-default-line"]')), limit: info(q('[data-testid="map-transit-limit"]')), detail: info(q('[data-testid="map-note-detail"]')), foot: info(q('[data-testid="map-note-footnotes"]')), note: info(q('[data-testid="map-note"]')), count: document.querySelectorAll('[data-testid="map-transit-limit"]').length };
});
console.log('BEFORE', JSON.stringify(await dump()));
const t = p.getByTestId('map-meta-toggle').first();
if (await t.count()) { await t.click().catch(() => {}); await p.waitForTimeout(450); }
console.log('AFTER', JSON.stringify(await dump()));
await p.screenshot({ path: 'qa-results/v23115/probe-map-meta.png' });
await browser.close();
if (server) await server.close().catch(() => {});
