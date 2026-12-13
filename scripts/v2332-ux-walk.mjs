/**
 * v23.32 실사용자 UX 집중 탐색 — 390×844, 데모 빌드(dist) 대상 복수 여정 연속 탐색.
 *
 *   node scripts/v2332-ux-walk.mjs
 *
 * 여정: 첫 진입/홈 → 새 일정(장소 검색·AI 코스) → 타임라인(상단·스크롤·Day) →
 *       지도·동선/길찾기 → 공유 → N빵 정산/영수증/리포트 → 공동보관함 → 팀 패스 → 도구
 *
 * 단계마다 스크린샷 + 공통 감사(tap target < 32px, 가로 넘침, 11px 미만 글자, 잘린 글자)를 남긴다.
 * 산출물: qa-results/v2332/ux/*.png · walk.json
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2332', 'ux');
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
  userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36',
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
const problems = [];
const steps = [];
page.on('dialog', (d) => d.accept().catch(() => undefined));
page.on('pageerror', (e) => problems.push(`pageerror: ${String(e).slice(0, 200)}`));

const wait = (ms) => page.waitForTimeout(ms);
const AUDIT = () => {
  const vw = window.innerWidth;
  const els = [...document.querySelectorAll('button, a, [role="button"], input, select, textarea, summary')];
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) > 0.05;
  };
  const label = (el) =>
    (el.getAttribute('aria-label') || el.innerText || el.getAttribute('placeholder') || el.getAttribute('data-testid') || el.tagName)
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 40);
  const smallTargets = els
    .filter(visible)
    .map((el) => ({ el, r: el.getBoundingClientRect() }))
    .filter(({ r }) => r.height < 32 || r.width < 32)
    .map(({ el, r }) => ({ label: label(el), w: Math.round(r.width), h: Math.round(r.height), testid: el.getAttribute('data-testid') }))
    .filter((t) => !t.testid?.includes('day-tab'));
  const overflowX = [...document.querySelectorAll('body *')]
    .filter((el) => el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0 && ['hidden', 'clip'].includes(getComputedStyle(el).overflowX))
    .map((el) => ({ tag: el.tagName, cls: (el.className || '').toString().slice(0, 60), sw: el.scrollWidth, cw: el.clientWidth, label: label(el) }))
    .filter((o) => o.sw - o.cw > 4)
    .slice(0, 12);
  const docOverflow = document.documentElement.scrollWidth - vw;
  const tinyText = [...document.querySelectorAll('p, span, li, button, a, div')]
    .filter((el) => el.children.length === 0 && visible(el) && el.innerText.trim().length > 1)
    .map((el) => ({ fs: parseFloat(getComputedStyle(el).fontSize), text: el.innerText.trim().slice(0, 40) }))
    .filter((x) => x.fs < 11)
    .slice(0, 10);
  const ellipsis = [...document.querySelectorAll('p, span, div, li, button')]
    .filter((el) => el.children.length === 0 && visible(el) && getComputedStyle(el).textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth + 2)
    .map((el) => ({ text: el.innerText.trim().slice(0, 50), cw: el.clientWidth, sw: el.scrollWidth }))
    .slice(0, 12);
  return { smallTargets, overflowX, docOverflow, tinyText, ellipsis };
};

const capture = async (name) => {
  await page.screenshot({ path: path.join(OUT, `${name}.png`) });
  const audit = await page.evaluate(AUDIT);
  steps.push({ step: name, url: page.url(), ...audit });
  return audit;
};

const click = async (locator, ms = 900) => {
  const l = typeof locator === 'string' ? page.locator(locator) : locator;
  await l.first().click({ timeout: 4000 }).catch(() => undefined);
  await wait(ms);
};

// 1) 첫 진입
await page.goto(`${BASE}/`, { waitUntil: 'networkidle' }).catch(() => undefined);
await wait(1200);
await capture('01-first-entry');

// 2) 게스트 홈
await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).click().catch(() => undefined);
await wait(1800);
await capture('02-home');

// 3) 새 일정 시트 — 장소 검색 진입점 포함
await page.getByTestId('home-new-plan').click().catch(async () => {
  await page.getByRole('button', { name: /새 일정|일정 만들기|\+ ?일정/ }).first().click().catch(() => undefined);
});
await wait(900);
await capture('03-new-plan-sheet');
await page.keyboard.press('Escape').catch(() => undefined);
await wait(500);

// 4) 여행 일정 타임라인
await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
await wait(800);
await page.getByText('오사카 2박 3일 먹방', { exact: false }).first().click().catch(() => undefined);
await wait(1600);
await capture('04-timeline-top');
await page.evaluate(() => window.scrollTo(0, 520));
await wait(500);
await capture('05-timeline-scrolled');
await page.evaluate(() => window.scrollTo(0, 0));
await wait(400);

// 5) 동선 지도
await page.getByRole('button', { name: /지도|동선/ }).first().click().catch(() => undefined);
await wait(1500);
await capture('06-route-map');
await page.keyboard.press('Escape').catch(() => undefined);
await wait(600);

// 6) 길찾기(구간)
await page.getByTestId('route-go').first().click().catch(() => undefined);
await wait(1200);
await capture('07-directions');
await page.keyboard.press('Escape').catch(() => undefined);
await wait(600);

// 7) 장소 추가 — 검색 결과
await page.getByTestId('timeline-add-first').click().catch(async () => {
  await page.getByRole('button', { name: /장소 추가|추가/ }).first().click().catch(() => undefined);
});
await wait(900);
await capture('08-add-place');
await page.keyboard.press('Escape').catch(() => undefined);
await wait(500);

// 8) 공유 시트
await page.getByRole('button', { name: /공유/ }).first().click().catch(() => undefined);
await wait(1200);
await capture('09-share');
await page.keyboard.press('Escape').catch(() => undefined);
await wait(500);

// 9) N빵 정산
await page.getByTestId('plan-subtab-split').click().catch(() => undefined);
await wait(1200);
await capture('10-split');
await page.evaluate(() => window.scrollTo(0, 400));
await wait(400);
await capture('11-split-scrolled');
await page.evaluate(() => window.scrollTo(0, 0));
await wait(300);

// 10) 준비물 탭
await page.getByTestId('plan-subtab-prep').click().catch(() => undefined);
await wait(900);
await capture('12-prep');

// 11) 공동보관함
await page.goto(`${BASE}/#/stash`, { waitUntil: 'networkidle' }).catch(() => undefined);
await wait(1400);
await capture('13-stash');

// 12) 팀 패스
await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
await wait(900);
await page.getByRole('button', { name: /팀 패스/ }).first().click().catch(() => undefined);
await wait(1000);
await capture('14-team-pass');
await page.keyboard.press('Escape').catch(() => undefined);
await wait(500);

// 13) 도구 시트
await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
await wait(900);
await page.getByText('오사카 2박 3일 먹방', { exact: false }).first().click().catch(() => undefined);
await wait(1500);
await page.getByRole('button', { name: /도구|더보기/ }).first().click().catch(() => undefined);
await wait(900);
await capture('15-tools');

writeFileSync(path.join(OUT, 'walk.json'), JSON.stringify({ at: new Date().toISOString(), steps, problems }, null, 1));
console.log(JSON.stringify({ steps: steps.map((s) => ({ step: s.step, small: s.smallTargets.length, overflow: s.overflowX.length, doc: s.docOverflow, tiny: s.tinyText.length, ellipsis: s.ellipsis.length })), problems }, null, 1));
console.log('--- 작은 타깃 상위 ---');
console.log(steps.flatMap((s) => s.smallTargets.map((t) => `${s.step} · ${t.label} ${t.w}×${t.h}`)).slice(0, 40).join('\n'));
console.log('--- 가로 넘침 ---');
console.log(steps.flatMap((s) => s.overflowX.map((o) => `${s.step} · ${o.tag}.${o.cls} ${o.sw}/${o.cw} "${o.label}"`)).slice(0, 30).join('\n'));
console.log('--- 11px 미만 ---');
console.log(steps.flatMap((s) => s.tinyText.map((t) => `${s.step} · ${t.fs}px "${t.text}"`)).slice(0, 20).join('\n'));
console.log('--- 말줄임으로 잘린 글자 ---');
console.log(steps.flatMap((s) => s.ellipsis.map((t) => `${s.step} · "${t.text}" ${t.cw}/${t.sw}`)).slice(0, 30).join('\n'));

await browser.close();
if (server) await server.close();
