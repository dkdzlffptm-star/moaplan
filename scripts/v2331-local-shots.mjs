/**
 * v23.31 로컬 대표 화면 — 390×844, 데모 빌드(dist) 대상.
 *   node scripts/v2331-local-shots.mjs
 * 결과: qa-results/v2331/local/*.png
 *
 * 확인하려는 것(외부 평가 v23.30 결함 8건 중 화면으로 보이는 것):
 *   ② 환율 칩 `¥100 = 821.88원`
 *   ③ 첫 화면 하단·출시 예정 배지·페이월 안내문 대비
 *   ④ 홈 히어로가 목록 첫 카드 — 필터 카운터와 목록 건수 일치 + 시드 `예시` 배지
 *   ⑤ 페이월 무료 한도 기준 한 곳 + 결제 조건 아코디언
 *   ⑦ 스크롤 시 상단 칩 접힘
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2331', 'local');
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

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] });
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'ko-KR',
  timezoneId: 'Asia/Seoul',
});
await context.addInitScript(() => {
  try {
    localStorage.setItem('moaplan:tour:optout', '1');
    localStorage.setItem('moaplan.lang.v1', 'ko');
    localStorage.setItem('moaplan.profile.skip', '1');
  } catch {
    /* ignore */
  }
});
const page = await context.newPage();
const notes = [];
const wait = (ms) => page.waitForTimeout(ms);
const shot = async (name) => {
  await page.screenshot({ path: path.join(OUT, `${name}.png`) });
  return `${name}.png`;
};

await page.goto(`${BASE}/`, { waitUntil: 'networkidle' }).catch(() => undefined);
await wait(1200);
// 첫 화면(로그인) 먼저 — 대비 확인용
await shot('00-login-first');
const firstColors = await page.evaluate(() => {
  const soon = [...document.querySelectorAll('span')].find((el) => el.innerText.trim() === '출시 예정');
  const note = [...document.querySelectorAll('p')].find((el) => el.innerText.includes('계정으로 로그인하면') || el.innerText.includes('가입 없이 바로'));
  const color = (el) => (el ? getComputedStyle(el).color : null);
  return { soon: color(soon), note: color(note) };
});
notes.push({ 화면: '00-login-first', ...firstColors });

// 게스트 둘러보기 → 홈
await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).click().catch(() => undefined);
await wait(1800);
await shot('01-home');

// 홈: 필터 카운터와 목록 카드 수, 예시 배지
const home = await page.evaluate(() => {
  const seg = [...document.querySelectorAll('.seg-item')].map((el) => el.innerText.replace(/\n/g, ' ').trim());
  const hero = document.querySelector('[data-testid="home-hero"]');
  const cards = [...document.querySelectorAll('main button.list-card, main [data-testid="home-hero"]')];
  const badges = [...document.querySelectorAll('[data-testid="plan-example-badge"]')].map((el) => el.innerText.trim());
  return {
    filters: seg,
    heroInList: Boolean(hero && hero.closest('section')),
    listCards: cards.length,
    badges,
  };
});
notes.push({ 화면: '01-home', ...home });

// 페이월
await page.getByRole('button', { name: /팀 패스/ }).first().click().catch(() => undefined);
await wait(900);
await shot('02-paywall');
const pay = await page.evaluate(() => {
  const free = document.querySelector('[data-testid="pro-free-note"]');
  const basis = document.querySelector('[data-testid="pro-free-basis"]');
  const details = document.querySelector('[data-testid="pro-terms-accordion"]');
  const beta = document.querySelector('[data-testid="pro-beta-note"]');
  return {
    freeNote: free?.innerText.replace(/\n/g, ' ').trim() ?? null,
    basis: basis?.innerText.replace(/\n/g, ' ').trim() ?? null,
    detailsOpen: details ? details.hasAttribute('open') : null,
    beta: beta?.innerText.replace(/\n/g, ' ').trim() ?? null,
    openHeight: details ? details.getBoundingClientRect().height : null,
  };
});
notes.push({ 화면: '02-paywall', ...pay });
await page.evaluate(() => document.querySelector('[data-testid="pro-terms-accordion"] summary')?.click());
await wait(300);
await page.evaluate(() => document.querySelector('[data-testid="pro-terms-accordion"]')?.scrollIntoView({ block: 'center' }));
await wait(300);
await shot('03-paywall-details');

// 로그인 화면(로그아웃)
await page.keyboard.press('Escape').catch(() => undefined);
await page.getByRole('button', { name: /닫기/ }).first().click().catch(() => undefined);
await wait(500);
await page.goto(`${BASE}/#/settings`, { waitUntil: 'networkidle' }).catch(() => undefined);
await wait(900);
const loggedOut = await page.getByText('로그아웃', { exact: true }).count();
if (loggedOut) {
  await page.getByText('로그아웃', { exact: true }).first().click();
  await wait(900);
  const confirm = page.getByRole('button', { name: /로그아웃/ });
  if (await confirm.count()) await confirm.last().click().catch(() => undefined);
  await wait(1200);
}
await shot('04-login');
const login = await page.evaluate(() => {
  const soon = [...document.querySelectorAll('span')].find((el) => el.innerText.trim() === '출시 예정');
  const note = [...document.querySelectorAll('p')].find((el) => el.innerText.includes('계정으로 로그인하면'));
  const color = (el) => (el ? getComputedStyle(el).color : null);
  return { soonColor: color(soon), noteColor: color(note), note: note?.innerText.trim() ?? null };
});
notes.push({ 화면: '04-login', ...login });

// 일정 화면(오사카 시드) — 상단 칩 / 스크롤 접힘 / 환율 칩
await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
await wait(800);
// 오사카(여행) 일정 카드로 들어가야 상단 환율 칩이 있다 — 히어로는 성수동(모임)이다.
await page.getByText('오사카 2박 3일 먹방', { exact: false }).first().click().catch(() => undefined);
await wait(1600);
await shot('05-plan-top');
const top = await page.evaluate(() => {
  const rate = document.querySelector('[data-testid="travelbar-rate"]');
  const wrap = document.querySelector('[data-testid="plan-travelbar-wrap"]');
  const live = document.querySelector('[data-testid="plan-live-toggle"]');
  return {
    rate: rate?.innerText.replace(/\n/g, ' ').trim() ?? null,
    wrapCompact: wrap?.getAttribute('data-compact') ?? null,
    liveColor: live ? getComputedStyle(live).color : null,
    livePressed: live?.getAttribute('aria-pressed') ?? null,
  };
});
notes.push({ 화면: '05-plan-top', ...top });

await page.evaluate(() => window.scrollTo(0, 600));
await wait(500);
await shot('06-plan-scrolled');
const scrolled = await page.evaluate(() => {
  const wrap = document.querySelector('[data-testid="plan-travelbar-wrap"]');
  return { compact: wrap?.getAttribute('data-compact') ?? null, height: wrap?.getBoundingClientRect().height ?? null };
});
notes.push({ 화면: '06-plan-scrolled', ...scrolled });
await page.evaluate(() => window.scrollTo(0, 0));
await wait(500);

// 1초 환율 계산기 — 머리말이 칩과 같은 100단위인지
await page.getByTestId('travelbar-rate').click().catch(() => undefined);
await wait(900);
await shot('08-quickfx');
const fx = await page.evaluate(() => document.querySelector('[data-testid="quickfx-rate"]')?.innerText.trim() ?? null);
notes.push({ 화면: '08-quickfx', rate: fx });
await page.getByTestId('quickfx-close').click().catch(async () => {
  await page.keyboard.press('Escape').catch(() => undefined);
});
await wait(500);

// 정산 탭 — 이체 목록 이름
await page.getByTestId('plan-subtab-split').click().catch(() => undefined);
await wait(1000);
await shot('07-split');
const split = await page.evaluate(() => {
  const rows = [...document.querySelectorAll('[data-testid="split-transfer-done"]')].map((el) => el.closest('div.flex')?.innerText.replace(/\n/g, ' ').trim());
  const chips = [...document.querySelectorAll('[data-testid="split-member-chip"]')].map((el) => el.innerText.replace(/\n/g, ' ').trim());
  return { rows: rows.slice(0, 4), chips };
});
notes.push({ 화면: '07-split', ...split });

writeFileSync(path.join(OUT, 'shots.json'), JSON.stringify({ at: new Date().toISOString(), notes }, null, 1));
console.log(JSON.stringify(notes, null, 1));

await browser.close();
if (server) await server.close();
