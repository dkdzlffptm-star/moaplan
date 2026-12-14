/**
 * v23.38 실사용 탐색 (데모, 390×844) — 이번 회차 UX 후보를 눈으로 확인한다.
 *   · 첫 진입(랜딩) 하단 문구 자간, 홈 상단 여백
 *   · 일정: 동선 거리 라벨(공항 구간), 지도 카드, 항목 수정 시트
 *   · 준비물·N빵, 보관함(+지도 첫 페인트), 마이
 *   · 터치 타깃 32px 미만 목록(화면별)
 *
 *   npm run build:demo && node scripts/_v2338-walk.mjs
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2338', 'ux');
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

/** 보이는 버튼·링크·역할 요소 중 높이 30px 미만 — 터치 타깃 후보 */
const smallTargets = () => page.evaluate(() => {
  const rows = [];
  const els = [...document.querySelectorAll('button, [role="button"], a[href], [role="switch"], [role="tab"], input[type="checkbox"], input[type="radio"]')];
  for (const el of els) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    if (r.bottom < 0 || r.top > window.innerHeight) continue;
    if (r.height >= 30 && r.width >= 30) continue;
    const text = (el.innerText ?? el.getAttribute('aria-label') ?? '').replace(/\n/g, ' | ').trim().slice(0, 40);
    rows.push({ w: Math.round(r.width), h: Math.round(r.height), text, tag: el.tagName.toLowerCase(), testid: el.getAttribute('data-testid') });
  }
  return rows.slice(0, 40);
});

try {
  // 랜딩
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await shot('01-landing');
  out.screens.landing = await page.evaluate(() => {
    const foot = [...document.querySelectorAll('p')].find((p) => /MoaPlan/.test(p.textContent ?? '') && (p.textContent ?? '').length < 30);
    const cs = foot ? getComputedStyle(foot) : null;
    return {
      footText: foot?.textContent,
      letterSpacing: cs?.letterSpacing,
      wordSpacing: cs?.wordSpacing,
      font: cs ? `${cs.fontFamily} / ${cs.fontSize}` : null,
      small: [],
    };
  });
  out.screens.landing.small = await smallTargets();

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
  await page.waitForTimeout(2000);
  await shot('03-plan-top');
  out.screens.planTop = { small: await smallTargets() };
  out.gaps = await page.evaluate(() => [...document.querySelectorAll('[data-testid="route-gap-km"]')].map((el) => el.textContent?.trim()));
  // 타임라인 스크롤 — 항목 카드들
  await page.mouse.wheel(0, 700);
  await page.waitForTimeout(700);
  await shot('04-plan-timeline');
  await page.getByTestId('plan-map-card').scrollIntoViewIfNeeded().catch(() => undefined);
  await page.waitForTimeout(1600);
  await shot('05-plan-map');
  out.mapCard = await page.evaluate(() => {
    const el = document.querySelector('[data-testid="plan-map-card"]');
    const tiles = document.querySelectorAll('img.leaflet-tile').length;
    return { tiles, text: (el?.innerText ?? '').replace(/\n/g, ' | ').slice(0, 200) };
  });

  // 항목 수정 시트(첫 항목)
  const firstItem = page.locator('[data-testid="timeline-item"], li').filter({ hasText: /간사이 국제공항 도착/ }).first();
  if (await firstItem.count()) {
    await firstItem.click({ position: { x: 120, y: 24 } }).catch(() => undefined);
    await page.waitForTimeout(1200);
    await shot('06-item-sheet');
    out.screens.itemSheet = { small: await smallTargets() };
    await page.keyboard.press('Escape').catch(() => undefined);
    await page.waitForTimeout(600);
  }

  // 준비물
  const checkTab = page.getByRole('button', { name: /준비물/ }).last();
  if (await checkTab.count()) {
    await checkTab.click();
    await page.waitForTimeout(1400);
    await shot('07-checklist');
    out.screens.checklist = { small: await smallTargets() };
  }
  // N빵
  const splitTab = page.getByRole('button', { name: /N빵/ }).last();
  if (await splitTab.count()) {
    await splitTab.click();
    await page.waitForTimeout(1600);
    await shot('08-split');
    out.screens.split = { small: await smallTargets() };
  }

  // 보관함
  await page.goto(`${BASE}/#/stash`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(400);
  await shot('09-stash-first-paint');
  out.stashFirst = await page.evaluate(() => ({ tiles: document.querySelectorAll('img.leaflet-tile').length, hasNotice: /지도 타일 불러오는 중|핀·동선은 그대로/.test(document.body.innerText) }));
  await page.waitForTimeout(2400);
  await shot('10-stash-settled');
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
  console.log(JSON.stringify(out, null, 1).slice(0, 7000));
  await browser.close();
  if (server) await server.close();
}
