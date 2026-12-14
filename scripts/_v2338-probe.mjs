/**
 * v23.38 사전 탐색 (데모 390×844) — notes 후보 3건을 실측한다.
 *   ① AI 코스 / 데모 오사카 Day 1 동선 거리(직선 km) — 동명 POI 좌표 이탈 여부
 *   ② 지도 경로 pageerror(IntersectionObserver) 재현
 *   ③ 스플래시·홈 상단 여백, 보관함 지도 첫 페인트(회색) 상태
 *
 *   npm run build:demo && node scripts/_v2338-probe.mjs
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2338', 'probe');
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
    process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
}
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const newCtx = async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(() => { try { localStorage.setItem('moaplan:tour:optout', '1'); localStorage.setItem('moaplan.profile.skip', '1'); } catch { /* ignore */ } });
  return ctx;
};
const shot = async (p, name) => { await p.evaluate(() => document.fonts.ready).catch(() => undefined); await p.waitForTimeout(300); await p.screenshot({ path: path.join(OUT, `${name}.png`) }); };
const out = { errors: [] };

const ctx = await newCtx();
const page = await ctx.newPage();
page.on('pageerror', (e) => out.errors.push(String(e?.message ?? e).slice(0, 240)));
page.on('console', (m) => { if (m.type() === 'error') out.errors.push(`console: ${m.text().slice(0, 200)}`); });

async function guestSignIn(p) {
  for (let i = 0; i < 14; i += 1) {
    const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
    if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
    if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2600); return; }
    if (await p.getByTestId('home-new-plan').count()) return;
    await p.waitForTimeout(700);
  }
}

try {
  /* ① 첫 진입 — 스플래시/홈 상단 여백 */
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(250);
  await shot(page, '01-splash');
  out.splash = await page.evaluate(() => {
    const body = document.body.innerText.replace(/\n/g, ' | ').slice(0, 120);
    const root = document.getElementById('root');
    return { body, childCount: root?.childElementCount ?? -1, scrollY: window.scrollY };
  });
  await guestSignIn(page);
  await page.waitForTimeout(1200);
  await shot(page, '02-home');
  out.home = await page.evaluate(() => {
    const header = document.querySelector('header');
    const first = document.querySelector('main')?.firstElementChild;
    const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { top: Math.round(b.top), h: Math.round(b.height) }; };
    return {
      header: r(header),
      headerText: (header?.innerText ?? '').replace(/\n/g, ' | ').slice(0, 120),
      main: r(document.querySelector('main')),
      firstCard: r(first),
      vh: window.innerHeight,
    };
  });

  /* ② 데모 오사카 Day 1 — 동선 거리 라벨 */
  await page.getByRole('button', { name: /오사카 2박 3일/ }).first().click();
  await page.getByText('Day 1').first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(2200);
  await shot(page, '03-osaka-day1');
  out.osaka = await page.evaluate(() => {
    const gaps = [...document.querySelectorAll('[data-testid="route-gap-km"]')].map((el) => el.textContent?.trim());
    const items = [...document.querySelectorAll('[data-testid="timeline-item"]')].map((el) => (el.innerText ?? '').replace(/\n/g, ' | ').slice(0, 80));
    const mapNote = [...document.querySelectorAll('p,span,div')].map((e) => e.textContent ?? '').filter((t) => /직선|핀을 누르면|총/.test(t) && t.length < 160).slice(0, 6);
    return { gaps, itemCount: items.length, items: items.slice(0, 8), mapNote };
  });
  // 지도 탭(있으면) — IntersectionObserver 재현
  const mapTab = page.getByRole('tab', { name: /지도/ }).first();
  if (await mapTab.count()) { await mapTab.click().catch(() => undefined); await page.waitForTimeout(3000); await shot(page, '04-osaka-map'); }
  out.afterMap = { errors: [...out.errors] };

  /* ③ 보관함 — 지도 첫 페인트 */
  await page.goto(`${BASE}/?tab=stash`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);
  await shot(page, '05-stash');
  out.stash = await page.evaluate(() => {
    const maps = [...document.querySelectorAll('.leaflet-container, [data-testid*="map"]')].map((el) => { const b = el.getBoundingClientRect(); return { testid: el.getAttribute('data-testid'), w: Math.round(b.width), h: Math.round(b.height), loaded: el.getAttribute('data-map-loaded') }; });
    return { maps, tiles: document.querySelectorAll('img.leaflet-tile').length };
  });
  await page.waitForTimeout(2500);
  await shot(page, '05b-stash-settled');
  out.stashSettled = await page.evaluate(() => ({ tiles: document.querySelectorAll('img.leaflet-tile').length, loaded: [...document.querySelectorAll('[data-map-loaded]')].map((e) => e.getAttribute('data-map-loaded')) }));
} catch (err) {
  out.fatal = String(err?.message ?? err);
} finally {
  writeFileSync(path.join(OUT, 'probe.json'), JSON.stringify(out, null, 1));
  console.log(JSON.stringify(out, null, 1).slice(0, 6000));
  await browser.close();
  if (server) await server.close();
}
