/**
 * v23.38 화면 검증 (데모, 390×844)
 *   ① 마이 버전 표기 0.8.38 (v23.38)
 *   ② 데모 오사카 Day 1 첫 구간이 '공항 ↔ 시내 이동' — 공항 35km 구간에 '차로 몇 분'이 붙지 않는다
 *   ③ 예산 칩·도착 현황 칩이 32px 이상
 *   ④ 정산: 예산 수정·내 계좌·복사·송금 전·참여자 칩·추가가 32px 이상
 *   ⑤ 보관함: 좋아요 칩 32px 이상
 *   ⑥ 보관함 지도가 회색 빈 상자로 남지 않는다 — 8초 안에 타일이 그려지거나 기본 지도로 폴백(핀 3개)
 *   ⑦ pageerror 0 (구글맵 한도 소진 경로의 IntersectionObserver 예외 포함)
 *
 *   npm run build:demo && node scripts/v2338-check.mjs
 */
import { preview } from 'vite';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2338');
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
const results = [];
const record = (name, ok, detail) => { results.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'} · ${name} — ${detail}`); };
const errors = [];
page.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 220)));
const shot = async (name) => { await page.evaluate(() => document.fonts.ready).catch(() => undefined); await page.waitForTimeout(320); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); };
const box = (sel) => page.locator(sel).first().evaluate((el) => { const r = el.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), text: (el.innerText ?? '').replace(/\n/g, ' | ') }; }).catch(() => null);
const boxes = (sel) => page.evaluate((s) => [...document.querySelectorAll(s)].map((el) => { const r = el.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), text: (el.innerText ?? '').replace(/\n/g, ' | ').slice(0, 24) }; }), sel);

async function guestSignIn() {
  for (let i = 0; i < 14; i += 1) {
    const enter = page.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
    if (await enter.count()) { await enter.click().catch(() => undefined); await page.waitForTimeout(1500); }
    if (await page.getByTestId('profile-save').count()) { await page.getByTestId('profile-save').click().catch(() => undefined); await page.waitForTimeout(2600); return; }
    if (await page.getByTestId('home-new-plan').count()) return;
    await page.waitForTimeout(700);
  }
}

try {
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await guestSignIn();
  await page.getByTestId('home-new-plan').waitFor({ timeout: 15000 });

  // ① 마이 버전
  await page.getByRole('button', { name: /^마이/ }).last().click();
  await page.waitForTimeout(900);
  const adv = page.getByTestId('me-advanced-toggle');
  if (await adv.count()) { await adv.click(); await page.waitForTimeout(400); }
  const meText = await page.evaluate(() => document.body.innerText);
  // v23.39: 버전을 올릴 때마다 깨지지 않도록 '표기 모양 + package.json/version.ts/sw.js 세 곳 일치'를 본다.
  const shown = (meText.match(/0\.8\.\d+ \(v23\.\d+\)/) ?? ['(없음)'])[0];
  const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
  const ver = readFileSync('src/lib/version.ts', 'utf8');
  const sw = readFileSync('public/sw.js', 'utf8');
  const tag = (ver.match(/BUILD_TAG = '(v23\.\d+)'/) ?? [])[1];
  const consistent = shown === `${pkg.version} (${tag})` && sw.includes(`const VERSION = 'moaplan-${tag}'`);
  record('① 마이 버전 = package.json·version.ts·sw.js 표기', /^0\.8\.\d+ \(v23\.\d+\)$/.test(shown) && consistent, `${shown} · 세 곳 일치 ${consistent}`);

  // ② 오사카 Day 1 첫 구간 — 공항 ↔ 시내
  await page.getByRole('button', { name: /^내 일정/ }).last().click();
  await page.waitForTimeout(800);
  await page.getByRole('button', { name: /오사카 2박 3일/ }).first().click();
  await page.getByText('Day 1').first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(1800);
  const gaps = await page.evaluate(() => [...document.querySelectorAll('[data-testid="route-gap-km"]')].map((el) => el.textContent?.trim() ?? ''));
  record('② 공항 구간 라벨 = 공항 ↔ 시내 이동', gaps[0]?.includes('공항 ↔ 시내 이동') && gaps[0]?.includes('34.9km'), gaps[0] ?? '(없음)');
  record('② 일반 구간 라벨은 그대로(도보)', gaps[1]?.includes('도심 도보'), gaps[1] ?? '(없음)');
  await page.getByTestId('map-note').first().scrollIntoViewIfNeeded().catch(() => undefined);
  await page.waitForTimeout(1800);
  const mapCardText = await page.evaluate(() => {
    const note = document.querySelector('[data-testid="map-note"]');
    const card = note?.closest('.card') ?? note?.parentElement;
    return (card?.innerText ?? '').replace(/\n/g, ' | ');
  });
  record('② 지도 카드 구간 목록도 공항 구간을 짚는다', /1→2 직선 약 34\.9km/.test(mapCardText) && /공항 ↔ 시내 이동/.test(mapCardText) && !/34\.9km · 차로/.test(mapCardText), (mapCardText.match(/1→2[^|]{0,40}/) ?? ['(없음)'])[0]);
  await shot('c01-plan-gaps');
  await page.getByTestId('plan-map-card').scrollIntoViewIfNeeded().catch(() => undefined);
  await page.waitForTimeout(1500);
  await shot('c02-plan-map');

  // ③ 예산 칩·도착 현황 칩
  const budget = await box('[data-testid="budget-chip"]');
  const selfChip = await box('[data-testid="live-self-chip"]');
  const otherChips = await boxes('[data-testid="live-other-chip"]');
  record('③ 예산 칩 32px', Boolean(budget) && budget.h >= 32, `${budget?.h}px · ${budget?.text}`);
  record(
    '③ 도착 현황 칩 32px',
    Boolean(selfChip) && selfChip.h >= 32 && otherChips.every((c) => c.h >= 32),
    `내 ${selfChip?.h}px · 동행 ${otherChips.map((c) => c.h).join('/') || '(없음)'}`,
  );

  // ④ 정산 칩
  await page.getByRole('button', { name: /N빵|정산/ }).last().click();
  await page.waitForTimeout(1500);
  const splitIds = ['split-budget-edit', 'split-member-chip', 'split-member-add', 'split-transfer-done'];
  const splitHeights = {};
  for (const id of splitIds) {
    const rows = await boxes(`[data-testid="${id}"]`);
    splitHeights[id] = rows.map((r) => r.h);
  }
  const accountBtn = await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => /내 계좌|계좌 저장됨/.test(x.textContent ?? ''));
    const r = b?.getBoundingClientRect();
    return r ? Math.round(r.height) : null;
  });
  const copyBtn = await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => (x.textContent ?? '').trim() === '복사');
    const r = b?.getBoundingClientRect();
    return r ? Math.round(r.height) : null;
  });
  const allSplit = Object.values(splitHeights).flat().concat(accountBtn ?? [], copyBtn ?? []);
  record('④ 정산 칩 32px', allSplit.length > 0 && allSplit.every((h) => h >= 32), `예산 ${splitHeights['split-budget-edit']} · 계좌 ${accountBtn} · 복사 ${copyBtn} · 송금 ${splitHeights['split-transfer-done']} · 멤버 ${splitHeights['split-member-chip']} · 추가 ${splitHeights['split-member-add']}`);
  await shot('c03-split');

  // ⑤⑥ 보관함 — 첫 페인트 회색 + 좋아요 칩
  await page.goto(`${BASE}/#/stash`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(500);
  await shot('c04-stash-first');
  const first = await page.evaluate(() => {
    const card = document.querySelector('[data-testid="stash-map-card"]');
    const map = card?.querySelector('[data-map-provider]');
    return { provider: map?.getAttribute('data-map-provider') ?? null, tiles: card?.querySelectorAll('img.leaflet-tile').length ?? -1, pins: card?.querySelectorAll('.mp-pin').length ?? -1 };
  });
  await page.waitForTimeout(9000);
  const settled = await page.evaluate(() => {
    const card = document.querySelector('[data-testid="stash-map-card"]');
    const map = card?.querySelector('[data-map-provider]');
    const text = (card?.innerText ?? '').replace(/\n/g, ' | ');
    return {
      provider: map?.getAttribute('data-map-provider') ?? null,
      tiles: card?.querySelectorAll('img.leaflet-tile').length ?? -1,
      pins: card?.querySelectorAll('.mp-pin').length ?? -1,
      loading: /불러오는 중/.test(text),
    };
  });
  /* v23.43: 구글 타일이 정상으로 돌아온 날에는 구글맵이 캔버스로 타일을 그린다(leaflet-tile 0).
     그래서 '기본 지도 폴백'만 정답으로 두지 않고, 구글맵이 실제로 그려졌는지도 함께 본다. */
  const googlePainted = await page.evaluate(() => {
    const card = document.querySelector('[data-testid="stash-map-card"]');
    const map = card?.querySelector('[data-map-provider]');
    if (!map || map.getAttribute('data-map-provider') !== 'google') return null;
    return { canvas: map.querySelectorAll('canvas').length, tiles: map.querySelectorAll('.gm-style img').length };
  });
  const mapPaintedOk =
    !settled.loading &&
    ((settled.provider === 'basic' && settled.tiles > 0 && settled.pins >= 3) ||
      (settled.provider === 'google' && (googlePainted?.canvas ?? 0) > 0 && (googlePainted?.tiles ?? 0) >= 4));
  record(
    '⑥ 보관함 지도가 회색으로 남지 않는다',
    mapPaintedOk,
    `첫 페인트 ${first.provider}/${first.tiles}tiles → 8초 뒤 ${settled.provider} · 기본 ${settled.tiles}tiles·핀 ${settled.pins} · 구글 canvas ${googlePainted?.canvas ?? '-'}/img ${googlePainted?.tiles ?? '-'} · 로딩안내 ${settled.loading}`,
  );
  await shot('c05-stash-settled');
  const like = await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => /같이 가고 싶어요/.test(x.textContent ?? ''));
    const r = b?.getBoundingClientRect();
    return r ? { h: Math.round(r.height), text: (b.textContent ?? '').trim() } : null;
  });
  record('⑤ 보관함 좋아요 칩 32px', Boolean(like) && like.h >= 32, `${like?.h}px · ${like?.text}`);

  // ⑦ pageerror
  const ioErrors = errors.filter((e) => /IntersectionObserver/.test(e));
  record('⑦ pageerror 0 (IntersectionObserver 포함)', errors.length === 0, errors.length === 0 ? '0건' : `${errors.length}건 · IO ${ioErrors.length}건 · ${errors.slice(0, 2).join(' / ')}`);
} catch (error) {
  record('검사 실행', false, String(error?.message ?? error).slice(0, 200));
  await shot('c99-fail').catch(() => undefined);
} finally {
  const failed = results.filter((r) => !r.ok);
  writeFileSync(path.join(OUT, 'check.json'), JSON.stringify({ at: new Date().toISOString(), total: results.length, passed: results.length - failed.length, results, errors }, null, 1));
  console.log(`\n==== v23.38 화면 ${results.length - failed.length}/${results.length} 통과 ====`);
  await browser.close();
  if (server) await server.close();
  if (failed.length > 0) process.exitCode = 1;
}
