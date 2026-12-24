import { preview } from 'vite';
import { chromium } from 'playwright';
const ROOT = '/workspace/work/moaplan';
process.chdir(ROOT);
const server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4174, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'ko-KR' });
await ctx.addInitScript(() => { try { for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done' })) localStorage.setItem(k, v); } catch { /* ignore */ } });
await ctx.route(/maps\.googleapis\.com|maps\.gstatic\.com/, (r) => r.abort());
const p = await ctx.newPage();
await p.goto('http://127.0.0.1:4174/', { waitUntil: 'networkidle' });
await p.waitForTimeout(900);
const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
if (await enter.count()) { await enter.click().catch(() => {}); await p.waitForTimeout(1500); }
if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => {}); await p.waitForTimeout(2200); }
await p.getByRole('button', { name: /성수동/ }).first().click().catch(() => {});
await p.waitForTimeout(2400);
for (let i = 0; i < 12; i += 1) { if (await p.getByTestId('map-note').count()) break; await p.evaluate(() => window.scrollBy(0, 320)); await p.waitForTimeout(300); }
for (const w of [390, 360]) {
  await p.setViewportSize({ width: w, height: 844 });
  await p.waitForTimeout(400);
  const t = p.getByTestId('map-meta-toggle').first();
  if ((await t.getAttribute('aria-expanded')) !== 'true') { await t.click().catch(() => {}); await p.waitForTimeout(700); }
  const r = await p.evaluate(() => {
    const row = document.querySelector('[data-testid="map-badges"]');
    const bb = [...row.querySelectorAll('button')].map((b) => { const x = b.getBoundingClientRect(); return { t: Math.round(x.top), l: Math.round(x.left), r: Math.round(x.right), w: Math.round(x.width), pad: getComputedStyle(b).paddingLeft }; });
    const rr = row.getBoundingClientRect();
    return { rowW: Math.round(rr.width), rowL: Math.round(rr.left), rowR: Math.round(rr.right), bb, sum: bb.reduce((n, b) => n + b.w, 0), gap: getComputedStyle(row).columnGap };
  });
  console.log(w, JSON.stringify(r));
  const src = p.getByTestId('map-badge-source').first();
  await src.click().catch(() => {});
  await p.waitForTimeout(500);
  const d = await p.evaluate(() => { const el = document.querySelector('[data-testid="map-badge-detail"]'); return el ? { text: (el.innerText || '').slice(0, 30), mt: getComputedStyle(el).marginTop } : null; });
  console.log(w, 'detail', JSON.stringify(d));
  await t.click().catch(() => {});
  await p.waitForTimeout(300);
}
await browser.close();
await server.close();
