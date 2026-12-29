import { chromium } from 'playwright';
import { preview } from 'vite';
import { existsSync } from 'node:fs';
import path from 'node:path';
process.env.LD_LIBRARY_PATH = ['/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib_x86_64-linux-gnu'].filter(existsSync).concat(String(process.env.LD_LIBRARY_PATH ?? '')).join(':');
const ROOT = process.cwd();
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'error' });
const initScript = () => { try { for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v); } catch {} };
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR' });
await ctx.addInitScript(initScript);
await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
const p = await ctx.newPage();
await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await p.waitForTimeout(900);
const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1400); }
if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
await p.waitForTimeout(800);
const exToggle = p.getByTestId('home-example-toggle').first();
if (await exToggle.count()) { const open = await p.getByTestId('home-example-group').first().getAttribute('data-open'); if (open !== '1') { await exToggle.click().catch(() => undefined); await p.waitForTimeout(600); } }
const exCards = p.locator('#home-example-list [data-testid="plan-card"]');
const cnt = await exCards.count();
for (let i = 0; i < cnt; i += 1) { const t = (await exCards.nth(i).innerText().catch(() => '')) ?? ''; if (/오사카 2박 3일/.test(t)) { await exCards.nth(i).click().catch(() => undefined); break; } }
await p.waitForTimeout(2500);
const tab = p.getByTestId('plan-subtab-map');
if (await tab.count()) { await tab.click().catch(() => undefined); await p.waitForTimeout(1300); }
for (let i = 0; i < 12; i += 1) { if (await p.getByTestId('route-map-title').count()) break; await p.evaluate(() => window.scrollBy(0, 320)); await p.waitForTimeout(300); }
await p.evaluate(() => { try { document.querySelector('[data-testid="route-map-title"]')?.scrollIntoView({ block: 'start' }); } catch {} window.scrollBy(0, -64); });
await p.waitForTimeout(500);
const out = await p.evaluate(() => {
  const segs = document.querySelector('[data-testid="route-map-segments"]');
  if (segs) segs.scrollLeft = 0;
  const chips = [...document.querySelectorAll('[data-testid="route-map-seg"]')];
  const c = chips[0]; const r = c.getBoundingClientRect();
  const cx = Math.round((r.left + r.right) / 2);
  const at = (y) => { const t = document.elementFromPoint(cx, y); return t ? (t.closest('[data-testid="route-map-seg"]') ? 'chip' : (t.getAttribute('data-testid') || t.tagName + '.' + String(t.className).slice(0, 40))) : 'null'; };
  const cs = getComputedStyle(c, '::after');
  return { chipH: Math.round(r.height), chipT: Math.round(r.top), chipB: Math.round(r.bottom), segsH: Math.round(segs.getBoundingClientRect().height), segsT: Math.round(segs.getBoundingClientRect().top), segsB: Math.round(segs.getBoundingClientRect().bottom),
    afterH: cs.height, afterTop: cs.top, afterBottom: cs.bottom, afterContent: cs.content, afterPos: cs.position,
    atTop5: at(r.top - 5), atBottom5: at(r.bottom + 5), atTop3: at(r.top - 3), atBottom3: at(r.bottom + 3) };
});
console.log(JSON.stringify(out));
await browser.close();
if (server) await server.close();
