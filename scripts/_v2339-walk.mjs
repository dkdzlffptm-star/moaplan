/**
 * v23.39 실사용 탐색 (데모, 390×844) — 이번 회차 UX 후보를 눈으로 확인한다.
 *   · 정산 참여자 칩 줄(4명 → 6명)에서 `+ 추가` 가 다음 줄로 밀리는지 실측
 *   · 기본 지도(OSM) 폴백 상태의 썸네일·확대 품질·핀 가독성
 *   · 첫 진입/홈, 일정 타임라인·지도, AI 코스, 검색, 공유, 보관함, 마이
 *
 *   npm run build:demo && node scripts/_v2339-walk.mjs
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
page.on('console', (m) => { if (m.type() === 'error') out.errors.push(`console: ${m.text().slice(0, 180)}`); });
const shot = async (name) => { await page.evaluate(() => document.fonts.ready).catch(() => undefined); await page.waitForTimeout(320); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); };

const smallTargets = () => page.evaluate(() => {
  const rows = [];
  const els = [...document.querySelectorAll('button, [role="button"], a[href], [role="switch"], [role="tab"], input[type="checkbox"], input[type="radio"]')];
  for (const el of els) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    if (r.bottom < 0 || r.top > window.innerHeight) continue;
    if (r.height >= 32 && r.width >= 32) continue;
    const text = (el.innerText ?? el.getAttribute('aria-label') ?? '').replace(/\n/g, ' | ').trim().slice(0, 40);
    rows.push({ w: Math.round(r.width), h: Math.round(r.height), text, tag: el.tagName.toLowerCase(), testid: el.getAttribute('data-testid') });
  }
  return rows.slice(0, 40);
});

/** 참여자 칩 줄 배치 — 칩·추가 버튼의 top/left 를 실측해 줄바꿈 여부를 본다 */
const chipRow = () => page.evaluate(() => {
  const chips = [...document.querySelectorAll('[data-testid="split-member-chip"]')];
  const add = document.querySelector('[data-testid="split-member-add"]');
  const box = (el) => { const r = el.getBoundingClientRect(); return { top: Math.round(r.top), left: Math.round(r.left), right: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height) }; };
  return {
    count: chips.length,
    chips: chips.map((c) => ({ name: c.innerText.replace(/\n/g, ' ').trim(), ...box(c) })),
    add: add ? box(add) : null,
    rowW: chips[0] ? Math.round(chips[0].parentElement.getBoundingClientRect().width) : null,
    allSameTop: chips.length > 0 && add ? new Set([...chips.map((c) => Math.round(c.getBoundingClientRect().top)), Math.round(add.getBoundingClientRect().top)]).size === 1 : null,
  };
});

try {
  // 랜딩
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await shot('01-landing');
  out.screens.landing = { small: await smallTargets() };

  // 게스트 진입
  for (let i = 0; i < 14; i += 1) {
    const enter = page.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
    if (await enter.count()) { await enter.click().catch(() => undefined); await page.waitForTimeout(1500); }
    if (await page.getByTestId('profile-save').count()) { await page.getByTestId('profile-save').click().catch(() => undefined); await page.waitForTimeout(2600); break; }
    if (await page.getByTestId('home-new-plan').count()) break;
    await page.waitForTimeout(700);
  }
  await shot('02-home');
  out.screens.home = { small: await smallTargets() };

  // 오사카 일정
  await page.getByRole('button', { name: /오사카 2박 3일/ }).first().click();
  await page.getByText('Day 1').first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(2200);
  await shot('03-plan-top');
  out.gaps = await page.evaluate(() => [...document.querySelectorAll('[data-testid="route-gap-km"]')].map((el) => el.textContent?.trim()));

  // 지도 카드 (기본 지도 폴백 품질)
  await page.getByTestId('plan-map-card').scrollIntoViewIfNeeded().catch(() => undefined);
  await page.waitForTimeout(2600);
  await shot('04-plan-map');
  out.mapCard = await page.evaluate(() => {
    const card = document.querySelector('[data-testid="plan-map-card"]');
    const tiles = document.querySelectorAll('img.leaflet-tile').length;
    const imgs = [...document.querySelectorAll('[data-testid="plan-map-card"] img')].map((i) => ({ w: i.naturalWidth, h: i.naturalHeight, cls: i.className.slice(0, 40) })).slice(0, 6);
    return { tiles, imgs, text: (card?.innerText ?? '').replace(/\n/g, ' | ').slice(0, 260) };
  });
  // 지도 확대(핀 가독성)
  const zoomIn = page.locator('[data-testid="plan-map-card"]').getByRole('button', { name: /확대|지도 크게|크게/ }).first();
  if (await zoomIn.count()) { await zoomIn.click().catch(() => undefined); await page.waitForTimeout(1500); await shot('05-plan-map-zoom'); await page.keyboard.press('Escape').catch(() => undefined); await page.waitForTimeout(600); }

  // N빵 — 참여자 칩 줄
  const splitTab = page.getByRole('button', { name: /N빵/ }).last();
  if (await splitTab.count()) {
    await splitTab.click();
    await page.waitForTimeout(1800);
    await shot('06-split-4');
    out.chipRow4 = await chipRow();
    out.screens.split = { small: await smallTargets() };
    // 참여자 2명 추가 → 6명
    for (const nm of ['민지', '도윤']) {
      const add = page.getByTestId('split-member-add');
      if (!(await add.count())) break;
      await add.click().catch(() => undefined);
      await page.waitForTimeout(700);
      const field = page.getByTestId('split-member-name');
      if (await field.count()) {
        await field.fill(nm).catch(() => undefined);
        await page.getByTestId('split-member-add-save').click().catch(() => undefined);
        await page.waitForTimeout(1100);
      }
    }
    await shot('07-split-6');
    out.chipRow6 = await chipRow();
  }

  // 준비물
  const checkTab = page.getByRole('button', { name: /준비물/ }).last();
  if (await checkTab.count()) { await checkTab.click(); await page.waitForTimeout(1400); await shot('08-checklist'); }

  // 보관함 — 기본 지도 첫 페인트
  await page.goto(`${BASE}/#/stash`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(500);
  await shot('09-stash-first-paint');
  out.stashFirst = await page.evaluate(() => ({ tiles: document.querySelectorAll('img.leaflet-tile').length, hasNotice: /지도 타일 불러오는 중|핀·동선은 그대로/.test(document.body.innerText) }));
  await page.waitForTimeout(2600);
  await shot('10-stash-settled');
  out.stashSettled = await page.evaluate(() => {
    const tiles = [...document.querySelectorAll('img.leaflet-tile')];
    return { tiles: tiles.length, loaded: tiles.filter((t) => t.naturalWidth > 0).length, sample: tiles.slice(0, 3).map((t) => t.currentSrc.slice(0, 80)) };
  });
  out.screens.stash = { small: await smallTargets() };

  // 마이
  await page.goto(`${BASE}/#/settings`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  await shot('11-settings');
  out.screens.settings = { small: await smallTargets() };
} catch (err) {
  out.fatal = String(err?.message ?? err);
  await shot('99-fail').catch(() => undefined);
} finally {
  writeFileSync(path.join(OUT, 'walk.json'), JSON.stringify({ at: new Date().toISOString(), out }, null, 1));
  console.log(JSON.stringify(out, null, 1).slice(0, 9000));
  await browser.close();
  if (server) await server.close();
}
