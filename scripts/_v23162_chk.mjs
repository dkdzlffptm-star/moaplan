/** v23.163 지도 헤더 폭 실측(데모) — 390·360 title/stat/add/컨테이너 폭 */
import { chromium } from 'playwright';
import { preview } from 'vite';
import { existsSync } from 'node:fs';
const extra = ['/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib_x86_64-linux-gnu'].filter((d) => existsSync(d));
process.env.LD_LIBRARY_PATH = [...extra, String(process.env.LD_LIBRARY_PATH ?? '')].join(':');
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: process.cwd(), preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'error' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => { try { for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done' })) localStorage.setItem(k, v); } catch {} });
await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
const p = await ctx.newPage();
await p.goto(`${BASE}/`, { waitUntil: 'networkidle' }); await p.waitForTimeout(900);
const e = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first(); if (await e.count()) { await e.click(); await p.waitForTimeout(1400); }
if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click(); await p.waitForTimeout(1800); }
const exToggle = p.getByTestId('home-example-toggle').first();
if (await exToggle.count()) { const st = await p.getByTestId('home-example-group').first().getAttribute('data-open'); if (st !== '1') { await exToggle.click(); await p.waitForTimeout(500); } }
const cards = p.locator('#home-example-list [data-testid="plan-card"]');
for (let i = 0; i < (await cards.count()); i += 1) { const t = (await cards.nth(i).innerText().catch(() => '')) ?? ''; if (/오사카 2박 3일/.test(t)) { await cards.nth(i).click(); break; } }
await p.waitForTimeout(2200);
const tab = p.getByTestId('plan-subtab-map'); if (await tab.count()) { await tab.click(); await p.waitForTimeout(1200); }
for (let i = 0; i < 12; i += 1) { if (await p.getByTestId('route-map-title').count()) break; await p.evaluate(() => window.scrollBy(0, 300)); await p.waitForTimeout(250); }
for (const [w, h] of [[390, 844], [360, 800]]) {
  await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(400);
  const r = await p.evaluate(() => {
    const q = (s) => document.querySelector(s);
    const box = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { w: Math.round(b.width), l: Math.round(b.left), r: Math.round(b.right), fs: cs.fontSize, cw: el.clientWidth, sw: el.scrollWidth }; };
    const title = q('[data-testid="route-map-title"]'); const stat = q('[data-testid="route-map-stat"]'); const add = q('[data-testid="map-add-place"]');
    const row = title?.parentElement?.parentElement;
    return { row: box(row), left: box(title?.parentElement), icon: box(title?.previousElementSibling), title: box(title), stat: box(stat), prefix: box(q('[data-testid="route-map-stat-prefix"]')), add: box(add), right: box(add?.parentElement) };
  });
  console.log(w, JSON.stringify(r));
}
await browser.close(); if (server) await server.close();
