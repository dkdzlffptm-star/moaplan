/**
 * v23.44 탐침 — 바꾸기 전/후 실측(390×844).
 * ① 홈: 저장 안내 배너·첫 카드 위치  ② 일정 타임라인: 요약 상자·예산 줄 높이
 * ③ 페이월: 비교표 머리 위치·3,900원 표기  ④ 마이 › 고급: 백업 줄
 *
 *   npm run build:demo && node scripts/_v2344-probe.mjs before
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const TAG = process.argv[2] ?? 'before';
const OUT = path.join(ROOT, 'qa-results', 'v2344', TAG);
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
await ctx.addInitScript(() => {
  try {
    localStorage.setItem('moaplan.profile.skip', '1');
    localStorage.setItem('moaplan.guide.v1', '');
  } catch {
    /* ignore */
  }
});
const p = await ctx.newPage();
const errors = [];
p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 160)));
await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await p.waitForTimeout(900);
const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
if (await enter.count()) {
  await enter.click().catch(() => undefined);
  await p.waitForTimeout(1400);
}
if (await p.getByTestId('profile-save').count()) {
  await p.getByTestId('profile-save').click().catch(() => undefined);
  await p.waitForTimeout(2200);
}
await p.waitForTimeout(800);

const rectOf = `(sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { top: Math.round(r.top), h: Math.round(r.height), w: Math.round(r.width), left: Math.round(r.left), right: Math.round(r.right), bottom: Math.round(r.bottom) }; }`;

const home = await p.evaluate((rectSrc) => {
  const rect = eval(rectSrc);
  return {
    guide: rect('[data-testid="start-guide"]'),
    note: rect('[data-testid="home-store-note"]'),
    noteText: document.querySelector('[data-testid="home-store-note"]')?.textContent?.trim() ?? null,
    pwa: rect('[data-testid="home-pwa-hint"]'),
    hero: rect('[data-testid="home-hero"]'),
    footer: rect('[data-testid="home-store-footer"]'),
  };
}, rectOf);
await p.screenshot({ path: path.join(OUT, '01-home.png') });

/* 타임라인 — 오사카 여행 일정(예산 800,000) */
await p.getByRole('button', { name: /오사카 2박 3일 먹방/ }).first().click();
await p.getByText('Day 1').first().waitFor({ timeout: 12000 });
await p.waitForTimeout(900);
const plan = await p.evaluate((rectSrc) => {
  const rect = eval(rectSrc);
  const sum = document.querySelector('[data-testid="timeline-summary"]');
  const kids = sum ? [...sum.children].map((el) => ({ h: Math.round(el.getBoundingClientRect().height), text: (el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 80) })) : [];
  const firstItem = document.querySelector('[data-timeline-item], [data-testid="timeline-item"], .timeline-item');
  const budgetRow = document.querySelector('[data-testid="timeline-budget-total"]')?.closest('div');
  return {
    summary: rect('[data-testid="timeline-summary"]'),
    summaryKids: kids,
    budgetTotal: rect('[data-testid="timeline-budget-total"]'),
    budgetText: document.querySelector('[data-testid="timeline-budget-total"]')?.textContent?.trim().replace(/\s+/g, ' ') ?? null,
    budgetRow: budgetRow ? { h: Math.round(budgetRow.getBoundingClientRect().height), top: Math.round(budgetRow.getBoundingClientRect().top) } : null,
    chip: rect('[data-testid="budget-chip"]'),
    chipText: document.querySelector('[data-testid="budget-chip"]')?.textContent?.trim() ?? null,
    estimate: rect('[data-testid="timeline-estimate"]'),
    estimateText: document.querySelector('[data-testid="timeline-estimate"]')?.textContent?.trim() ?? null,
    edit: rect('[data-testid="timeline-edit-toggle"]'),
    firstItem: firstItem ? rect('[data-timeline-item]') : null,
    dayTabsBottom: rect('[data-day="1"]')?.bottom ?? null,
    topText: document.querySelector('main')?.innerText?.slice(0, 500) ?? null,
  };
}, rectOf);
await p.screenshot({ path: path.join(OUT, '02-plan-top.png') });
await p.screenshot({ path: path.join(OUT, '02b-plan-top-crop.png'), clip: { x: 0, y: 0, width: 390, height: 420 } });

/* 페이월 */
await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' });
await p.waitForTimeout(700);
const paywallOpened = await p
  .getByRole('button', { name: /팀 패스/ })
  .first()
  .click()
  .then(() => true)
  .catch(() => false);
await p.waitForTimeout(900);
const pay = await p.evaluate((rectSrc) => {
  const rect = eval(rectSrc);
  const dlg = document.querySelector('[role="dialog"]');
  if (!dlg) return null;
  const head = [...dlg.querySelectorAll('div')].find((el) => /혜택/.test(el.textContent ?? '') && el.children.length >= 3 && el.getBoundingClientRect().height < 40);
  const nonScrolled = (sel) => {
    const el = dlg.querySelector(sel);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { top: Math.round(r.top), h: Math.round(r.height), visible: r.top < 830 && r.bottom > 0 };
  };
  return {
    headline: dlg.querySelector('h2, [data-testid="pro-headline"]')?.textContent?.trim().replace(/\s+/g, ' ') ?? null,
    tableHead: head ? { top: Math.round(head.getBoundingClientRect().top), h: Math.round(head.getBoundingClientRect().height), text: (head.textContent ?? '').trim().replace(/\s+/g, ' ') } : null,
    freeNote: nonScrolled('[data-testid="pro-free-note"]'),
    freeBasis: nonScrolled('[data-testid="pro-free-basis"]'),
    baseline: nonScrolled('[data-testid="pro-free-baseline"]'),
    money: (dlg.innerText.match(/3,900원/g) ?? []).length,
    betaVisible: (dlg.innerText.match(/베타/g) ?? []).length,
    scrollH: dlg.scrollHeight,
    clientH: dlg.clientHeight,
    cta: nonScrolled('[data-testid="pro-trial-start"]'),
  };
}, rectOf);
await p.screenshot({ path: path.join(OUT, '03-paywall.png') });

/* 마이 › 고급 */
await p.keyboard.press('Escape').catch(() => undefined);
await p.waitForTimeout(600);
await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' });
await p.waitForTimeout(800);
const adv = await p.evaluate(async (rectSrc) => {
  const rect = eval(rectSrc);
  const btn = [...document.querySelectorAll('button')].find((el) => /고급/.test(el.textContent ?? ''));
  if (btn) {
    btn.click();
    await new Promise((r) => setTimeout(r, 500));
  }
  const body = document.querySelector('[data-testid="me-advanced-body"]');
  const rows = body ? [...body.children].map((el) => ({ h: Math.round(el.getBoundingClientRect().height), text: (el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 70) })) : [];
  return { opened: Boolean(body), rows, hint: rect('[data-testid="me-backup-hint"]'), scrollTop: window.scrollY };
}, rectOf);
await p.waitForTimeout(300);
await p.screenshot({ path: path.join(OUT, '04-mypage-advanced.png') });

const report = { tag: TAG, at: new Date().toISOString(), home, plan, paywallOpened, pay, adv, errors };
writeFileSync(path.join(OUT, 'probe.json'), JSON.stringify(report, null, 1));
console.log(JSON.stringify(report, null, 1));
await browser.close();
await new Promise((r) => server.httpServer.close(r));
