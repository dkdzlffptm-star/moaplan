// en locale — 4 badges strong mapping check (quick probe)
import { preview } from 'vite';
import { chromium } from 'playwright';
const ROOT = '/workspace/work/moaplan';
process.chdir(ROOT);
const server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4175, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'en-US' });
await ctx.addInitScript(() => { try { for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'en', 'moaplan.guestSaveNudge.v1': 'done' })) localStorage.setItem(k, v); } catch { /* ignore */ } });
await ctx.route(/maps\.googleapis\.com|maps\.gstatic\.com/, (r) => r.abort());
const p = await ctx.newPage();
await p.goto('http://127.0.0.1:4175/', { waitUntil: 'networkidle' });
await p.waitForTimeout(900);
const enter = p.getByRole('button', { name: /Browse|guest|Try/i }).first();
if (await enter.count()) { await enter.click().catch(() => {}); await p.waitForTimeout(1500); }
if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => {}); await p.waitForTimeout(2200); }
await p.getByRole('button', { name: /Seongsu|성수동|Osaka|오사카/ }).first().click().catch(() => {});
await p.waitForTimeout(2400);
for (let i = 0; i < 12; i += 1) { if (await p.getByTestId('map-note').count()) break; await p.evaluate(() => window.scrollBy(0, 320)); await p.waitForTimeout(300); }
const t = p.getByTestId('map-meta-toggle').first();
if ((await t.getAttribute('aria-expanded')) !== 'true') { await t.click().catch(() => {}); await p.waitForTimeout(700); }
for (const key of ['source', 'eta', 'place', 'transit']) {
  await p.evaluate((k) => { const el = document.querySelector(`[data-testid="map-badge-${k}"]`); if (el?.getAttribute('aria-expanded') !== 'true') el?.click(); }, key);
  await p.waitForTimeout(250);
  const r = await p.evaluate(() => { const d = document.querySelector('[data-testid="map-badge-detail"]'); const st = d?.querySelector('strong'); const tx = (d?.innerText ?? '').replace(/\s+/g, ' ').trim(); const s = (st?.innerText ?? '').replace(/\s+/g, ' ').trim(); return { badge: d?.getAttribute('data-badge'), s, inText: Boolean(s) && tx.includes(s), tx: tx.slice(0, 60) }; });
  console.log('EN', JSON.stringify(r));
}
await browser.close();
await server.close();
