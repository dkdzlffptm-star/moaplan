import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib/x86_64-linux-gnu'];
  const extra = [sysroot, ...deps].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const BASE = 'https://moaplan-app.vercel.app';
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => { try { for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v); } catch {} });
await ctx.route(/maps\.googleapis\.com|maps\.gstatic\.com/, (r) => r.abort());
const p = await ctx.newPage();
await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await p.waitForTimeout(900);
const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
if (await enter.count()) { await enter.click().catch(() => {}); await p.waitForTimeout(1500); }
if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => {}); await p.waitForTimeout(2200); }
await p.waitForTimeout(1200);
for (let i = 0; i < 12; i += 1) { if (await p.getByRole('button', { name: /성수동|오사카|제주/ }).count()) break; await p.waitForTimeout(700); }
let card = p.getByRole('button', { name: /오사카/ }).first();
if (!(await card.count())) { const s = p.getByRole('button', { name: /^보기$/ }).first(); if (await s.count()) { await s.click().catch(() => {}); await p.waitForTimeout(2500); await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }); await p.waitForTimeout(1500); } card = p.getByRole('button', { name: /오사카/ }).first(); }
await card.scrollIntoViewIfNeeded().catch(() => {});
await card.click().catch(() => {});
await p.waitForTimeout(2600);
console.log('after click hash', await p.evaluate(() => location.hash), 'cards', await card.count());
const mt = p.getByTestId('plan-subtab-map');
if (await mt.count()) { await mt.click().catch(() => {}); await p.waitForTimeout(1400); }
for (let i = 0; i < 12; i += 1) { if (await p.getByTestId('map-note').count()) break; await p.evaluate(() => window.scrollBy(0, 320)); await p.waitForTimeout(300); }
console.log('hash', await p.evaluate(() => location.hash), 'mapScope', await p.evaluate(() => document.querySelectorAll('[data-map-scope]').length), 'note', await p.evaluate(() => document.querySelectorAll('[data-testid="map-note"]').length));
await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => {});
await p.waitForTimeout(900);
const info = await p.evaluate(() => {
  const b = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), href: el.getAttribute('href') ?? '' }; };
  return { scope: document.querySelector('[data-map-scope]')?.getAttribute('data-map-scope'), row: b('map-directions-apps'), google: b('map-directions-app-google'), naver: b('map-directions-app-naver') };
});
console.log(JSON.stringify(info));
await p.screenshot({ path: 'qa-results/v231117-live-1x/overseas-map-google-link_390x844.png' });
await browser.close();
