import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync, mkdirSync } from 'node:fs';
{
  const extra = ['/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu','/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu','/workspace/.tools/chromedeps/lib/x86_64-linux-gnu','/workspace/.tools/libs/usr/lib/x86_64-linux-gnu','/workspace/.tools/libs/lib/x86_64-linux-gnu'].filter(existsSync);
  process.env.LD_LIBRARY_PATH = [...extra, String(process.env.LD_LIBRARY_PATH ?? '')].join(':');
}
const OUT = 'qa-results/v23118-probe'; mkdirSync(OUT, { recursive: true });
const server = await preview({ root: process.cwd(), preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const url = 'http://127.0.0.1:4173';
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => { try { for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v); } catch {} });
await ctx.route(/maps\.googleapis\.com/, (r) => r.abort());
const p = await ctx.newPage();
await p.goto(`${url}/`, { waitUntil: 'networkidle' });
await p.waitForTimeout(900);
const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
if (await enter.count()) { await enter.click().catch(() => {}); await p.waitForTimeout(1500); }
if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => {}); await p.waitForTimeout(2200); }
const geom = () => p.evaluate(() => {
  const box = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height) }; };
  const nav = document.querySelector('nav.fixed.inset-x-0.bottom-0');
  return { scrollY: Math.round(window.scrollY), sh: document.documentElement.scrollHeight, ih: window.innerHeight, scope: box('[data-map-scope]'), card: box('[data-testid="map-note"]')?.b, note: box('[data-testid="map-note"]'), segs: box('[data-testid="route-map-segments"]'), action: box('.timeline-action-bar'), navTop: nav ? Math.round(nav.getBoundingClientRect().top) : null };
});
for (const [name, re] of [['성수동', /성수동/], ['오사카', /오사카/]]) {
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.goto(`${url}/#/`, { waitUntil: 'networkidle' }).catch(() => {});
    await p.waitForTimeout(1000);
    await p.getByRole('button', { name: re }).first().click().catch(() => {});
    await p.waitForTimeout(2300);
    const mapTab = p.getByTestId('plan-subtab-map');
    if (await mapTab.count()) { await mapTab.click().catch(() => {}); await p.waitForTimeout(1400); }
    for (let i = 0; i < 12; i += 1) { if (await p.getByTestId('map-note').count()) break; await p.evaluate(() => window.scrollBy(0, 320)); await p.waitForTimeout(300); }
    await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => {});
    await p.waitForTimeout(900);
    console.log(`CENTER ${name} ${w}x${h}`, JSON.stringify(await geom()));
    await p.screenshot({ path: `${OUT}/center-${name}-${w}.png` });
    await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await p.waitForTimeout(500);
    console.log(`BOTTOM ${name} ${w}x${h}`, JSON.stringify(await geom()));
  }
}
await browser.close(); await server.close().catch(() => {});
