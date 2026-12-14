/**
 * v23.39 프로브 — 기본 지도(OSM) 폴백의 확대 품질·핀 가독성, 해외 검색 썸네일, 정산 칩 줄 실측.
 *   npm run build:demo && node scripts/_v2339-probe-map.mjs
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

  // 일정 화면 스크롤 컨테이너를 직접 굴려 지도 카드를 화면 안으로
  out.scroll = await page.evaluate(() => {
    const card = document.querySelector('[data-testid="plan-map-card"]');
    if (!card) return { found: false };
    card.scrollIntoView({ block: 'center' });
    const r = card.getBoundingClientRect();
    return { found: true, top: Math.round(r.top), h: Math.round(r.height) };
  });
  await page.waitForTimeout(2600);
  await shot('01-plan-map');
  out.map = await page.evaluate(() => {
    const card = document.querySelector('[data-testid="plan-map-card"]');
    const tiles = [...document.querySelectorAll('img.leaflet-tile')];
    const pins = [...document.querySelectorAll('.mp-pin')].map((p) => { const r = p.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), text: (p.innerText || '').trim().slice(0, 6) }; });
    const note = document.querySelector('[data-testid="map-route-fallback-notice"]');
    return {
      tiles: tiles.length,
      loaded: tiles.filter((t) => t.naturalWidth > 0).length,
      pinCount: pins.length,
      pins: pins.slice(0, 6),
      notice: note?.innerText?.trim() ?? null,
      text: (card?.innerText ?? '').replace(/\n/g, ' | ').slice(0, 240),
    };
  });

  // 지도 확대(+) 두 번 → 핀 간격·타일 품질
  const plus = page.locator('.leaflet-control-zoom-in').first();
  if (await plus.count()) {
    await plus.click({ force: true }).catch(() => undefined);
    await page.waitForTimeout(1500);
    await plus.click({ force: true }).catch(() => undefined);
    await page.waitForTimeout(2200);
    await shot('02-plan-map-zoom2');
    out.zoomed = await page.evaluate(() => {
      const tiles = [...document.querySelectorAll('img.leaflet-tile')];
      const pins = [...document.querySelectorAll('.mp-pin')].map((p) => { const r = p.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y) }; });
      let minGap = null;
      for (let i = 0; i < pins.length; i += 1) for (let j = i + 1; j < pins.length; j += 1) {
        const d = Math.hypot(pins[i].x - pins[j].x, pins[i].y - pins[j].y);
        minGap = minGap === null ? d : Math.min(minGap, d);
      }
      return { tiles: tiles.length, loaded: tiles.filter((t) => t.naturalWidth > 0).length, zoom: document.querySelector('.leaflet-tile-pane') ? true : false, minGap: minGap === null ? null : Math.round(minGap) };
    });
  }

  // 해외 장소 검색 썸네일 — 6초까지 기다려 타일 전환 확인
  await page.goto(`${BASE}/#/home`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1200);
  await page.getByRole('button', { name: /오사카 2박 3일/ }).first().click();
  await page.getByText('Day 1').first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(1800);
  const add = page.getByRole('button', { name: /장소 추가/ }).first();
  if (await add.count()) {
    await add.click().catch(() => undefined);
    await page.waitForTimeout(1000);
    const input = page.locator('input[type="search"], input[placeholder*="장소"], input[placeholder*="검색"]').first();
    if (await input.count()) {
      await input.fill('도톤보리').catch(() => undefined);
      await page.waitForTimeout(3000);
      await shot('03-search-3s');
      out.search3 = await page.evaluate(() => [...document.querySelectorAll('[data-map-loaded]')].map((el) => ({ loaded: el.getAttribute('data-map-loaded'), imgs: [...el.querySelectorAll('img')].map((i) => i.naturalWidth).slice(0, 2), text: (el.innerText || '').replace(/\n/g, ' ').slice(0, 40) })));
      await page.waitForTimeout(4000);
      await shot('04-search-7s');
      out.search7 = await page.evaluate(() => [...document.querySelectorAll('[data-map-loaded]')].map((el) => ({ loaded: el.getAttribute('data-map-loaded'), imgs: [...el.querySelectorAll('img')].map((i) => i.naturalWidth).slice(0, 2), text: (el.innerText || '').replace(/\n/g, ' ').slice(0, 40) })));
    }
  }

  // 정산 칩 줄(데모 4명) — 새 배치 확인
  await page.keyboard.press('Escape').catch(() => undefined);
  await page.waitForTimeout(600);
  const splitTab = page.getByRole('button', { name: /N빵/ }).last();
  if (await splitTab.count()) {
    await splitTab.click();
    await page.waitForTimeout(1600);
    out.chip4 = await page.evaluate(() => {
      const chips = [...document.querySelectorAll('[data-testid="split-member-chip"]')];
      const add = document.querySelector('[data-testid="split-member-add"]');
      const tops = [...chips, add].filter(Boolean).map((el) => Math.round(el.getBoundingClientRect().top));
      return { chips: chips.length, tops, oneLine: new Set(tops).size === 1, addW: add ? Math.round(add.getBoundingClientRect().width) : null };
    });
    for (const nm of ['민지', '도윤']) {
      const a = page.getByTestId('split-member-add');
      if (!(await a.count())) break;
      await a.click().catch(() => undefined);
      await page.waitForTimeout(650);
      const field = page.getByTestId('split-member-name');
      if (await field.count()) {
        await field.fill(nm).catch(() => undefined);
        await page.getByTestId('split-member-add-save').click().catch(() => undefined);
        await page.waitForTimeout(1000);
      }
    }
    await page.waitForTimeout(500);
    await shot('05-split-6');
    out.chip6 = await page.evaluate(() => {
      const chips = [...document.querySelectorAll('[data-testid="split-member-chip"]')];
      const add = document.querySelector('[data-testid="split-member-add"]');
      const rows = {};
      [...chips, add].filter(Boolean).forEach((el) => {
        const t = Math.round(el.getBoundingClientRect().top);
        rows[t] = (rows[t] ?? 0) + 1;
      });
      return { chips: chips.length, rows, addRow: add ? Math.round(add.getBoundingClientRect().top) : null };
    });
  }
} catch (err) {
  out.fatal = String(err?.message ?? err);
  await shot('99-fail').catch(() => undefined);
} finally {
  writeFileSync(path.join(OUT, 'probe.json'), JSON.stringify({ at: new Date().toISOString(), out }, null, 1));
  console.log(JSON.stringify(out, null, 1).slice(0, 6000));
  await browser.close();
  await server.close();
}
