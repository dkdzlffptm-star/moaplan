/**
 * v23.39 프로브 2 — 일정 Day 동선 지도(기본 지도 폴백)의 핀·동선·확대 품질 실측.
 *   node scripts/_v2339-probe-routemap.mjs
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2339', 'probe');
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
    process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
}
const BASE = 'http://127.0.0.1:4173';
const server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => { try { localStorage.setItem('moaplan:tour:optout', '1'); localStorage.setItem('moaplan.profile.skip', '1'); } catch { /* ignore */ } });
const page = await ctx.newPage();
const out = { errors: [] };
page.on('pageerror', (e) => out.errors.push(String(e?.message ?? e).slice(0, 200)));
const shot = async (n) => { await page.evaluate(() => document.fonts.ready).catch(() => undefined); await page.waitForTimeout(300); await page.screenshot({ path: path.join(OUT, `${n}.png`) }); };

try {
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  for (let i = 0; i < 14; i += 1) {
    const enter = page.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
    if (await enter.count()) { await enter.click().catch(() => undefined); await page.waitForTimeout(1500); }
    if (await page.getByTestId('profile-save').count()) { await page.getByTestId('profile-save').click().catch(() => undefined); await page.waitForTimeout(2500); break; }
    if (await page.getByTestId('home-new-plan').count()) break;
    await page.waitForTimeout(700);
  }
  await page.getByRole('button', { name: /오사카 2박 3일/ }).first().click();
  await page.getByText('Day 1').first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(2200);

  const route = page.getByText(/동선 지도/).first();
  out.routeCount = await route.count();
  if (await route.count()) {
    await route.scrollIntoViewIfNeeded().catch(() => undefined);
    await page.waitForTimeout(2600);
    await shot('06-routemap');
    out.map = await page.evaluate(() => {
      const tiles = [...document.querySelectorAll('img.leaflet-tile')];
      const pins = [...document.querySelectorAll('.mp-pin')].map((p) => { const r = p.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), t: (p.textContent || '').trim().slice(0, 4), x: Math.round(r.x), y: Math.round(r.y) }; });
      const svgPath = [...document.querySelectorAll('svg path')].filter((p) => (p.getAttribute('stroke') ?? '').length > 0).length;
      const notice = document.querySelector('[data-testid="map-route-fallback-notice"]');
      return { tiles: tiles.length, loaded: tiles.filter((t) => t.naturalWidth > 0).length, pins: pins.slice(0, 8), pinCount: pins.length, svgPath, notice: notice?.innerText?.trim() ?? null };
    });
    const plus = page.locator('.leaflet-control-zoom-in').first();
    if (await plus.count()) {
      await plus.click({ force: true }).catch(() => undefined);
      await page.waitForTimeout(1200);
      await plus.click({ force: true }).catch(() => undefined);
      await page.waitForTimeout(2200);
      await shot('07-routemap-zoom2');
      out.zoomed = await page.evaluate(() => {
        const tiles = [...document.querySelectorAll('img.leaflet-tile')];
        const pins = [...document.querySelectorAll('.mp-pin')].map((p) => { const r = p.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y) }; });
        let minGap = null;
        for (let i = 0; i < pins.length; i += 1) for (let j = i + 1; j < pins.length; j += 1) {
          const d = Math.hypot(pins[i].x - pins[j].x, pins[i].y - pins[j].y);
          minGap = minGap === null ? d : Math.min(minGap, d);
        }
        return { tiles: tiles.length, loaded: tiles.filter((t) => t.naturalWidth > 0).length, minGap: minGap === null ? null : Math.round(minGap) };
      });
    }
  }
} catch (err) {
  out.fatal = String(err?.message ?? err);
  await shot('98-fail').catch(() => undefined);
} finally {
  writeFileSync(path.join(OUT, 'routemap.json'), JSON.stringify({ at: new Date().toISOString(), out }, null, 1));
  console.log(JSON.stringify(out, null, 1).slice(0, 5000));
  await browser.close();
  await server.close();
}
