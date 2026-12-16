/** v23.51 실측 탐침 — 홈 빈 상태·샘플 시트·상단 헤더·지도 배지 (390×844 데모). */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2351-probe');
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
const results = [];
const rec = (name, ok, detail) => { results.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'} · ${name} — ${detail}`); };
const errors = [];

/* --- A. 일정이 하나도 없는 새 게스트 홈 --- */
const ctxA = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctxA.addInitScript(() => {
  try {
    localStorage.setItem('moaplan.profile.skip', '1');
    localStorage.setItem('moaplan.guide.v1', 'done');
    localStorage.setItem('moaplan:tour:optout', '1');
    localStorage.setItem('moaplan.storeNotice.v1', 'done');
    localStorage.setItem('moaplan.lang.v1', 'ko');
    localStorage.setItem('moaplan.guestSaveNudge.v1', 'done');
    /* 데모 시드 일정을 지워 '빈 홈'을 만든다(데모는 브라우저 저장). */
    for (const k of Object.keys(localStorage)) if (/moaplan.*(plan|seed)/i.test(k)) localStorage.removeItem(k);
  } catch {}
});
const pA = await ctxA.newPage();
pA.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 160)));
await pA.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await pA.waitForTimeout(700);
/* 로딩 순간 — 스켈레톤 대신 무엇이 보이는지 */
const loadingSeen = await pA.getByTestId('home-loading-sample').count().catch(() => 0);
await pA.screenshot({ path: path.join(OUT, '01-home-loading-or-empty.png') });
await pA.waitForTimeout(1500);
const enter = pA.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
if (await enter.count()) { await enter.click().catch(() => undefined); await pA.waitForTimeout(1200); }
if (await pA.getByTestId('profile-save').count()) { await pA.getByTestId('profile-save').click().catch(() => undefined); await pA.waitForTimeout(2000); }
/* 데모 시드 일정을 지워 '빈 홈'을 만든다(데모는 브라우저 저장). */
await pA.evaluate(() => {
  const k = 'moaplan.demo.state.v2';
  const raw = localStorage.getItem(k);
  if (!raw) return;
  const s = JSON.parse(raw);
  s.plans = [];
  s.items = [];
  s.members = [];
  s.expenses = [];
  s.invites = [];
  localStorage.setItem(k, JSON.stringify(s));
});
await pA.reload({ waitUntil: 'networkidle' });
await pA.waitForTimeout(1600);
const emptyBtn = pA.getByTestId('home-empty-sample');
const emptyCount = await emptyBtn.count();
rec('A1 빈 홈에 샘플 둘러보기 진입점', emptyCount > 0 || loadingSeen > 0, `empty=${emptyCount} loading=${loadingSeen}`);
const skel = await pA.evaluate(() => document.querySelectorAll('.animate-pulse').length);
rec('A2 회색 뼈대 카드 없음', skel <= 1, `animate-pulse 요소 ${skel}개(로딩 점 1개 허용)`);
await pA.screenshot({ path: path.join(OUT, '02-home-empty.png') });

if (emptyCount > 0) {
  await emptyBtn.click();
  await pA.waitForTimeout(700);
  const sheet = await pA.getByTestId('sample-sheet').count();
  rec('A3 샘플 시트 열림', sheet > 0, `sample-sheet ${sheet}`);
  const badge = (await pA.getByTestId('sample-badge').innerText().catch(() => '')) ?? '';
  rec('A4 저장되지 않아요 배지', /저장되지 않아요/.test(badge), badge.trim());
  const items = await pA.getByTestId('sample-item').count();
  const gaps = await pA.getByTestId('sample-gap').count();
  rec('A5 Day 타임라인 3곳 + 이동 추정', items === 3 && gaps === 2, `items=${items} gaps=${gaps}`);
  await pA.getByTestId('sample-poll-option').first().click();
  await pA.waitForTimeout(250);
  const pollTxt = await pA.getByTestId('sample-poll').innerText();
  rec('A6 투표 로컬 반응', /3표/.test(pollTxt) && /눌러 보세요|75%/.test(pollTxt), pollTxt.replace(/\n/g, ' | ').slice(0, 90));
  const transfers = await pA.getByTestId('sample-split-transfer').allInnerTexts();
  rec('A7 정산 송금 2건 22,000원', transfers.length === 2 && transfers.every((t) => /22,000원/.test(t)), transfers.join(' / '));
  await pA.screenshot({ path: path.join(OUT, '03-sample-sheet.png') });
  /* 시트를 연 채로 DB·저장소에 일정이 생기지 않았는지 */
  const wrote = await pA.evaluate(() => {
    const raw = localStorage.getItem('moaplan.plans.v1') ?? localStorage.getItem('moaplan.plan') ?? '';
    return raw.length;
  });
  rec('A8 샘플 체험이 저장소에 쓰지 않음', wrote === 0, `저장소 길이 ${wrote}`);
  await pA.getByTestId('sample-dismiss').click();
  await pA.waitForTimeout(400);
  rec('A9 시트 닫힘', (await pA.getByTestId('sample-sheet').count()) === 0, 'closed');
}

/* --- B. 데모 시드 일정의 상단 헤더·지도 배지 --- */
const ctxB = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctxB.addInitScript(() => {
  try {
    localStorage.setItem('moaplan.profile.skip', '1');
    localStorage.setItem('moaplan.guide.v1', 'done');
    localStorage.setItem('moaplan:tour:optout', '1');
    localStorage.setItem('moaplan.storeNotice.v1', 'done');
    localStorage.setItem('moaplan.lang.v1', 'ko');
    localStorage.setItem('moaplan.guestSaveNudge.v1', 'done');
  } catch {}
});
const pB = await ctxB.newPage();
pB.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 160)));
await pB.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await pB.waitForTimeout(900);
const enterB = pB.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
if (await enterB.count()) { await enterB.click().catch(() => undefined); await pB.waitForTimeout(1300); }
if (await pB.getByTestId('profile-save').count()) { await pB.getByTestId('profile-save').click().catch(() => undefined); await pB.waitForTimeout(2000); }
if (await pB.getByTestId('home-hero').count()) { await pB.getByTestId('home-hero').click(); await pB.waitForTimeout(1600); }
const head = await pB.evaluate(() => {
  const row = document.querySelector('[data-plan-destination]');
  if (!row) return null;
  const dest = document.querySelector('[data-testid="plan-destination-open"]');
  const badge = document.querySelector('[data-testid="plan-owner-badge"]');
  const live = document.querySelector('[data-testid="plan-live-toggle"]');
  const sw = document.querySelector('[role="switch"][aria-label="여행 모드"]');
  const box = (el) => (el ? { x: Math.round(el.getBoundingClientRect().x), w: Math.round(el.getBoundingClientRect().width), h: Math.round(el.getBoundingClientRect().height) } : null);
  return { row: Math.round(row.getBoundingClientRect().width), dest: box(dest), badge: box(badge), live: box(live), sw: box(sw), scrollW: document.documentElement.scrollWidth };
});
rec('B1 목적지 버튼 폭 ≥ 100px', (head?.dest?.w ?? 0) >= 100, `dest ${head?.dest?.w}px (v23.50 63px)`);
rec('B2 주최자에게 중복 배지 없음', head?.badge === null, `badge=${JSON.stringify(head?.badge)}`);
rec('B3 도착 현황·여행 모드 스위치 유지', Boolean(head?.live) && Boolean(head?.sw), `live=${head?.live?.w}px switch=${head?.sw?.w}px`);
rec('B4 390px 가로 넘침 없음', (head?.scrollW ?? 999) <= 390, `scrollWidth ${head?.scrollW}`);
await pB.screenshot({ path: path.join(OUT, '04-plan-header.png') });
/* 지도 배지 */
const mapOpen = pB.locator('[aria-label="지도 열기"]').first();
if (await mapOpen.count()) { await mapOpen.scrollIntoViewIfNeeded().catch(() => undefined); await mapOpen.click().catch(() => undefined); await pB.waitForTimeout(1500); }
const badges = await pB.getByTestId('map-badges').count();
const badgeTexts = badges ? await pB.getByTestId('map-badges').innerText().catch(() => '') : '';
rec('B5 지도 배지 4종', badges > 0 && /OpenStreetMap/.test(badgeTexts) && /추정/.test(badgeTexts) && /대중교통/.test(badgeTexts) && /이름·좌표/.test(badgeTexts), badgeTexts.replace(/\n/g, ' | '));
/* 길찾기 시트의 대중교통 고지 */
const seg = pB.getByTestId('item-directions').first();
if (await seg.count()) {
  await seg.scrollIntoViewIfNeeded().catch(() => undefined);
  await seg.click().catch(() => undefined);
  await pB.waitForTimeout(900);
  const note = await pB.getByTestId('directions-transit-note').count();
  const noteText = note ? await pB.getByTestId('directions-transit-note').innerText() : '';
  rec('B6 길찾기 시트 대중교통 고지', note > 0 && /대중교통/.test(noteText), noteText.slice(0, 60));
  await pB.keyboard.press('Escape');
}
await pB.evaluate(() => window.scrollTo(0, 0));
await pB.waitForTimeout(300);
await pB.screenshot({ path: path.join(OUT, '05-plan-map-badges.png') });
rec('B7 pageerror 0', errors.length === 0, errors.join(' | ') || 'none');

console.log(`\n==== 탐침 ${results.length}건 · 통과 ${results.filter((r) => r.ok).length} · 실패 ${results.filter((r) => !r.ok).length} ====`);
await browser.close();
if (server) await server.close();
