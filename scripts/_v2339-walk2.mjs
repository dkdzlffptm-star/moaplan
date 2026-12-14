/**
 * v23.39 실사용 탐색 2 (데모, 390×844) — 일정 타임라인·장소 검색·AI 코스·공유·페이월.
 *   npm run build:demo && node scripts/_v2339-walk2.mjs
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2339', 'ux');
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
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => { try { localStorage.setItem('moaplan:tour:optout', '1'); localStorage.setItem('moaplan.profile.skip', '1'); } catch { /* ignore */ } });
const page = await ctx.newPage();
const out = { errors: [], screens: {} };
page.on('pageerror', (e) => out.errors.push(String(e?.message ?? e).slice(0, 220)));
page.on('console', (m) => { if (m.type() === 'error') out.errors.push(`console: ${m.text().slice(0, 160)}`); });
const shot = async (name) => { await page.evaluate(() => document.fonts.ready).catch(() => undefined); await page.waitForTimeout(320); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); };
const smallTargets = () => page.evaluate(() => {
  const rows = [];
  for (const el of document.querySelectorAll('button, [role="button"], a[href], [role="switch"], [role="tab"]')) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    if (r.bottom < 0 || r.top > window.innerHeight) continue;
    if (r.height >= 32 && r.width >= 32) continue;
    rows.push({ w: Math.round(r.width), h: Math.round(r.height), text: (el.innerText ?? el.getAttribute('aria-label') ?? '').replace(/\n/g, ' | ').trim().slice(0, 40), testid: el.getAttribute('data-testid') });
  }
  return rows.slice(0, 40);
});

try {
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  for (let i = 0; i < 14; i += 1) {
    const enter = page.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
    if (await enter.count()) { await enter.click().catch(() => undefined); await page.waitForTimeout(1500); }
    if (await page.getByTestId('profile-save').count()) { await page.getByTestId('profile-save').click().catch(() => undefined); await page.waitForTimeout(2600); break; }
    if (await page.getByTestId('home-new-plan').count()) break;
    await page.waitForTimeout(700);
  }
  // 오사카 일정 → 타임라인 스크롤·지도 카드
  await page.getByRole('button', { name: /오사카 2박 3일/ }).first().click();
  await page.getByText('Day 1').first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(2200);
  await page.mouse.wheel(0, 620);
  await page.waitForTimeout(900);
  await shot('12-timeline-1');
  await page.mouse.wheel(0, 700);
  await page.waitForTimeout(900);
  await shot('13-timeline-2');
  const card = page.getByTestId('plan-map-card');
  if (await card.count()) {
    await card.scrollIntoViewIfNeeded().catch(() => undefined);
    await page.waitForTimeout(2600);
    await shot('14-plan-map');
    out.planMap = await page.evaluate(() => {
      const el = document.querySelector('[data-testid="plan-map-card"]');
      const tiles = [...document.querySelectorAll('img.leaflet-tile')];
      return { top: Math.round(el.getBoundingClientRect().top), tiles: tiles.length, loaded: tiles.filter((t) => t.naturalWidth > 0).length, text: (el.innerText ?? '').replace(/\n/g, ' | ').slice(0, 300) };
    });
  }
  // 장소 검색(해외) — 썸네일 품질
  const addBtn = page.getByRole('button', { name: /^\+? ?장소 추가|장소 추가/ }).first();
  if (await addBtn.count()) {
    await addBtn.click().catch(() => undefined);
    await page.waitForTimeout(1200);
    const input = page.locator('input[type="search"], input[placeholder*="장소"], input[placeholder*="검색"]').first();
    if (await input.count()) {
      await input.fill('도톤보리').catch(() => undefined);
      await input.press('Enter').catch(() => undefined);
      await page.waitForTimeout(3200);
      await shot('15-search-dotonbori');
      out.search = await page.evaluate(() => {
        const rows = [...document.querySelectorAll('[data-testid*="search-result"], [data-map-loaded]')];
        return {
          items: rows.slice(0, 8).map((r) => ({
            loaded: r.getAttribute('data-map-loaded'),
            imgs: [...r.querySelectorAll('img')].map((i) => i.naturalWidth).slice(0, 3),
            text: (r.innerText ?? '').replace(/\n/g, ' | ').slice(0, 60),
          })),
        };
      });
      await page.keyboard.press('Escape').catch(() => undefined);
      await page.waitForTimeout(600);
    }
  }
  // AI 코스
  const ai = page.getByTestId('home-ai-course');
  await page.goto(`${BASE}/#/home`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  const aiBtn = (await ai.count()) ? ai : page.getByRole('button', { name: /AI|코스/ }).first();
  if (await aiBtn.count()) {
    await aiBtn.click().catch(() => undefined);
    await page.waitForTimeout(1600);
    await shot('16-ai-sheet');
    out.screens.ai = { small: await smallTargets() };
    await page.keyboard.press('Escape').catch(() => undefined);
    await page.waitForTimeout(500);
  }
  // 공유 화면
  await page.goto(`${BASE}/#/settings`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1400);
  await shot('17-settings');
  // 페이월
  const pro = page.getByRole('button', { name: /팀 패스|여행 패스|프로/ }).first();
  if (await pro.count()) {
    await pro.click().catch(() => undefined);
    await page.waitForTimeout(1600);
    await shot('18-paywall');
    out.screens.paywall = { small: await smallTargets() };
    out.paywall = await page.evaluate(() => {
      const t = document.body.innerText;
      return { cta: /베타|무료로|시작/.test(t), text: t.replace(/\n+/g, ' | ').slice(0, 400) };
    });
  }
} catch (err) {
  out.fatal = String(err?.message ?? err);
  await shot('98-fail2').catch(() => undefined);
} finally {
  writeFileSync(path.join(OUT, 'walk2.json'), JSON.stringify({ at: new Date().toISOString(), out }, null, 1));
  console.log(JSON.stringify(out, null, 1).slice(0, 8000));
  await browser.close();
  if (server) await server.close();
}
