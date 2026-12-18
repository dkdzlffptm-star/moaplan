/** v23.75 레이아웃 실측용 임시 프로브 (데모). */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
mkdirSync(path.join(ROOT, 'qa-results', 'v2375-probe'), { recursive: true });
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
    const one = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { t: (el.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 80), w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom), fs: parseFloat(cs.fontSize), bg: cs.backgroundColor }; };
    const cards = [...document.querySelectorAll('[data-testid="plan-card"], [data-testid="home-hero"]')].map((el) => { const r = el.getBoundingClientRect(); return { id: el.getAttribute('data-testid'), h: Math.round(r.height), text: (el.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 120) }; });
    return {
      nudge: one('[data-testid="home-guest-backup-nudge"]'),
      hero: one('[data-testid="home-hero"]'),
      poll: one('[data-testid="plan-card-poll-badge"], [data-testid="hero-poll-badge"]'),
      people: one('[data-testid="plan-card-people-badge"], [data-testid="hero-people-badge"]'),
      stash: one('[data-testid="home-stash-link"]'),
      cards,
      scrollW: document.documentElement.scrollWidth,
    };
  });
  console.log('HOME', JSON.stringify(home, null, 1));
  await p.screenshot({ path: path.join(ROOT, 'qa-results/v2375-probe/00-home.png') });

  /* 빈 일정 만들기 */
  const startNew = (await p.getByTestId('home-start-new').count()) ? p.getByTestId('home-start-new') : p.getByTestId('home-new-plan');
  await startNew.first().click().catch(() => undefined);
  await p.waitForTimeout(1500);
  if (await p.getByTestId('newplan-quickcity-osaka').count()) { await p.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined); await p.waitForTimeout(1300); }
  if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
  await p.waitForTimeout(3600);
  for (const label of ['건너뛰기', '나중에', '닫기']) { const b = p.getByRole('button', { name: label, exact: true }).first(); if (await b.count()) await b.click().catch(() => undefined); await p.waitForTimeout(300); }
  const empty = await p.evaluate(() => {
    const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { t: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), fs: parseFloat(cs.fontSize), bg: cs.backgroundColor }; };
    return {
      add: one('timeline-add-first'), ai: one('empty-ai-fill'), note: one('empty-guest-note'), hint: one('live-hint-empty'), flow: one('empty-flow'),
      memo: one('memo-add-empty'), map: one('map-add-place-empty'), course: one('empty-course-fill'), invite: one('empty-invite-chip'), poll: one('empty-poll-chip'),
      quick: one('empty-quick-fill'), collab: document.querySelectorAll('[data-testid="empty-collab-chips"]').length,
      guide: one('day-tab-empty-guide'), scrollW: document.documentElement.scrollWidth,
    };
  });
  console.log('EMPTY', JSON.stringify(empty, null, 1));
  await p.screenshot({ path: path.join(ROOT, 'qa-results/v2375-probe/01-empty.png'), fullPage: false });

  /* 지도 — 성수동 일정 */
  await p.setViewportSize({ width: 360, height: 800 });
  await p.waitForTimeout(300);
  const empty360 = await p.evaluate(() => {
    const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); return { t: (el.innerText ?? '').trim().slice(0, 30), top: Math.round(r.top), left: Math.round(r.left), right: Math.round(r.right), w: Math.round(r.width) }; };
    return { memo: one('memo-add-empty'), map: one('map-add-place-empty'), course: one('empty-course-fill'), invite: one('empty-invite-chip'), poll: one('empty-poll-chip'), guide: one('day-tab-empty-guide'), scrollW: document.documentElement.scrollWidth };
  });
  console.log('EMPTY360', JSON.stringify(empty360));
  await p.setViewportSize({ width: 390, height: 844 });

  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1400);
  const card = p.getByRole('button', { name: /성수동/ }).first();
  if (await card.count()) { await card.click().catch(() => undefined); await p.waitForTimeout(2400); }
  const mapTab = p.getByTestId('plan-subtab-map');
  if (await mapTab.count()) { await mapTab.click().catch(() => undefined); await p.waitForTimeout(1400); }
  for (let i = 0; i < 10; i += 1) {
    if (await p.getByTestId('map-note').count()) break;
    await p.evaluate(() => window.scrollBy(0, 320));
    await p.waitForTimeout(300);
  }
  await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
  await p.waitForTimeout(900);
  const map = await p.evaluate(() => {
    const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { t: (el.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 50), w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom), fs: parseFloat(cs.fontSize), color: cs.color, lines: Math.round(r.height / (parseFloat(cs.lineHeight) || 15)) }; };
    return {
      block: one('map-fallback-block'), notice: one('map-route-fallback-notice'), link: one('map-google-route'),
      limit: one('map-transit-limit'), toggle: one('map-meta-toggle'), more: one('map-note-more'), note: one('map-note'),
      active: document.querySelector('[data-map-active]')?.getAttribute('data-map-active') ?? null, scrollW: document.documentElement.scrollWidth,
    };
  });
  console.log('MAP(closed)', JSON.stringify(map, null, 1));
  await p.screenshot({ path: path.join(ROOT, 'qa-results/v2375-probe/03-map.png') });
  await p.getByTestId('map-meta-toggle').click().catch(() => undefined);
  await p.waitForTimeout(500);
  const mapOpen = await p.evaluate(() => {
    const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { t: (el.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 40), h: Math.round(r.height), fs: parseFloat(cs.fontSize) }; };
    return { line: one('map-note-default-line'), note: one('map-note'), badges: [...document.querySelectorAll('[data-testid="map-badges"] button')].map((b) => Math.round(b.getBoundingClientRect().top)) };
  });
  console.log('MAP(open)', JSON.stringify(mapOpen, null, 1));
  await p.screenshot({ path: path.join(ROOT, 'qa-results/v2375-probe/03c-map-open.png') });
} catch (e) {
  console.error('ERR', e);
} finally {
  await browser.close().catch(() => undefined);
  await server.close().catch(() => undefined);
}
