/** v23.76 레이아웃 실측용 임시 프로브 (데모). */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
mkdirSync(path.join(ROOT, 'qa-results', 'v2376-probe'), { recursive: true });
{
  const extra = ['/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib/x86_64-linux-gnu'].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const BASE = 'http://127.0.0.1:4174';
const server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4174, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done' })) localStorage.setItem(k, v);
  } catch { /* */ }
};
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  const p = await ctx.newPage();
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
  const home = await p.evaluate(() => {
    const box = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { t: (el.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 40), w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), right: Math.round(r.right), fs: parseFloat(cs.fontSize), color: cs.color }; };
    const cards = [...document.querySelectorAll('[data-testid="plan-card"], [data-testid="home-hero"]')].map((el) => {
      const r = el.getBoundingClientRect();
      return {
        id: el.getAttribute('data-testid'), h: Math.round(r.height), text: (el.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 160),
        poll: box(el.querySelector('[data-testid="plan-card-poll-badge"], [data-testid="hero-poll-badge"]')),
        people: box(el.querySelector('[data-testid="plan-card-people-badge"], [data-testid="hero-people-badge"]')),
        state: el.querySelector('[data-testid="plan-card-poll-badge"], [data-testid="hero-poll-badge"]')?.getAttribute('data-state'),
      };
    });
    return { nudge: box(document.querySelector('[data-testid="home-guest-backup-nudge"]')), cards, scrollW: document.documentElement.scrollWidth };
  });
  console.log('HOME390', JSON.stringify(home, null, 1));
  await p.screenshot({ path: path.join(ROOT, 'qa-results/v2376-probe/00-home390.png') });
  await p.setViewportSize({ width: 360, height: 800 });
  await p.waitForTimeout(400);
  const home360 = await p.evaluate(() => ({ cards: [...document.querySelectorAll('[data-testid="plan-card"], [data-testid="home-hero"]')].map((el) => { const r = el.getBoundingClientRect(); return { id: el.getAttribute('data-testid'), h: Math.round(r.height), pollRight: Math.round(el.querySelector('[data-testid="plan-card-poll-badge"], [data-testid="hero-poll-badge"]')?.getBoundingClientRect().right ?? 0) }; }), scrollW: document.documentElement.scrollWidth }));
  console.log('HOME360', JSON.stringify(home360));
  await p.setViewportSize({ width: 390, height: 844 });

  /* 빈 일정 */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1200);
  const startNew = (await p.getByTestId('home-start-new').count()) ? p.getByTestId('home-start-new') : p.getByTestId('home-new-plan');
  await startNew.first().click().catch(() => undefined);
  await p.waitForTimeout(1500);
  if (await p.getByTestId('newplan-quickcity-osaka').count()) { await p.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined); await p.waitForTimeout(1300); }
  if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
  await p.waitForTimeout(3600);
  for (const label of ['건너뛰기', '나중에', '닫기']) { const b = p.getByRole('button', { name: label, exact: true }).first(); if (await b.count()) await b.click().catch(() => undefined); await p.waitForTimeout(300); }
  const empty = await p.evaluate(() => { const el = document.querySelector('[data-testid="empty-flow"]'); const r = el?.getBoundingClientRect(); return { flow: el ? { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), fs: parseFloat(getComputedStyle(el).fontSize), h: Math.round(r.height), top: Math.round(r.top), right: Math.round(r.right) } : null, scrollW: document.documentElement.scrollWidth }; });
  console.log('EMPTY', JSON.stringify(empty));

  /* 마이 → 게스트 저장 시트 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1400);
  const warn = p.getByTestId('guest-warning-toggle');
  if (await warn.count()) { await warn.first().click().catch(() => undefined); await p.waitForTimeout(600); }
  const info = p.getByTestId('me-guest-save-info');
  if (await info.count()) { await info.first().click().catch(() => undefined); await p.waitForTimeout(900); }
  const sheet = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const b = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), w: Math.round(r.width), top: Math.round(r.top), bottom: Math.round(r.bottom), fs: parseFloat(cs.fontSize), bg: cs.backgroundColor, color: cs.color }; };
    const stepEls = [...document.querySelectorAll('[data-testid="guest-sheet-steps"] > span')].map((el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').trim(), h: Math.round(r.height), w: Math.round(r.width), fs: parseFloat(cs.fontSize), bg: cs.backgroundColor, color: cs.color, active: el.getAttribute('data-active') }; });
    return { dlg: dlg ? { h: Math.round(dlg.getBoundingClientRect().height), scrollH: dlg.scrollHeight, clientH: dlg.clientHeight } : null, next: b('guest-sheet-next-step'), steps: b('guest-sheet-steps'), stepEls, backup: b('guest-sheet-backup'), note: b('guest-sheet-login-note'), demoNote: b('guest-sheet-demo-note'), path: b('guest-sheet-backup-path'), scrollW: document.documentElement.scrollWidth };
  });
  console.log('SHEET390', JSON.stringify(sheet, null, 1));
  await p.screenshot({ path: path.join(ROOT, 'qa-results/v2376-probe/05-sheet390.png') });
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);

  /* 정산 → 리포트 연결 (성수동 일정 정산 탭) */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1200);
  const card = p.getByRole('button', { name: /성수동/ }).first();
  if (await card.count()) { await card.click().catch(() => undefined); await p.waitForTimeout(2400); }
  const splitTab = p.getByTestId('plan-subtab-split');
  if (await splitTab.count()) { await splitTab.click().catch(() => undefined); await p.waitForTimeout(1400); }
  for (let i = 0; i < 8; i += 1) { if (await p.getByTestId('split-report-connect').count()) break; await p.evaluate(() => window.scrollBy(0, 300)); await p.waitForTimeout(300); }
  const split = await p.evaluate(() => { const b = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(r.width), h: Math.round(r.height), fs: parseFloat(cs.fontSize), bg: cs.backgroundColor, color: cs.color }; }; return { connect: b('split-report-connect'), sample: b('report-sample-preview'), card: b('settlement-report-card'), scrollW: document.documentElement.scrollWidth }; });
  console.log('SPLIT', JSON.stringify(split, null, 1));
  await p.evaluate(() => document.querySelector('[data-testid="split-report-connect"]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
  await p.waitForTimeout(400);
  await p.screenshot({ path: path.join(ROOT, 'qa-results/v2376-probe/06-split.png') });

  /* 지도 메타 '자세히' 크기 — 지도 탭 */
  const mapTab = p.getByTestId('plan-subtab-map');
  if (await mapTab.count()) { await mapTab.click().catch(() => undefined); await p.waitForTimeout(1400); }
  for (let i = 0; i < 10; i += 1) {
    if (await p.getByTestId('map-note').count()) break;
    const ob = p.locator('[aria-label="지도 열기"]').first();
    if (await ob.count()) { await ob.click().catch(() => undefined); await p.waitForTimeout(800); }
    await p.evaluate(() => window.scrollBy(0, 320)); await p.waitForTimeout(300);
  }
  const map = await p.evaluate(() => { const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), fs: parseFloat(cs.fontSize) }; }; return { more: one('map-note-more'), toggle: one('map-meta-toggle'), limit: one('map-transit-limit'), note: one('map-note') }; });
  console.log('MAP', JSON.stringify(map, null, 1));
} finally {
  await browser.close().catch(() => undefined);
  await server.close().catch(() => undefined);
}
