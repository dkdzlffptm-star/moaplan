/** v23.80 레이아웃 실측용 임시 프로브 (데모). */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
mkdirSync(path.join(ROOT, 'qa-results', 'v2380-probe'), { recursive: true });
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
  p.on('pageerror', (e) => console.log('PAGEERROR', String(e?.message ?? e).slice(0, 160)));
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }

  /* ① 홈 AI 카드 / 하단 보조 */
  const home = await p.evaluate(() => {
    const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(r.width), h: Math.round(r.height), right: Math.round(r.right), fs: parseFloat(cs.fontSize) }; };
    return { ai: one('home-quick-ai'), stash: one('home-stash-link'), footer: one('home-store-footer'), pwa: one('home-pwa-hint'), scrollW: document.documentElement.scrollWidth };
  });
  console.log('HOME390', JSON.stringify(home));

  /* ② 새 일정 → 빈 일정 */
  const startNew = (await p.getByTestId('home-start-new').count()) ? p.getByTestId('home-start-new') : p.getByTestId('home-new-plan');
  if (await startNew.count()) {
    await startNew.first().click().catch(() => undefined);
    await p.waitForTimeout(1500);
    if (await p.getByTestId('newplan-manual').count()) { await p.getByTestId('newplan-manual').click().catch(() => undefined); await p.waitForTimeout(1000); }
    if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
    await p.waitForTimeout(3600);
    for (const label of ['건너뛰기', '나중에', '닫기']) {
      const b = p.getByRole('button', { name: label, exact: true }).first();
      if (await b.count()) await b.click().catch(() => undefined);
      await p.waitForTimeout(300);
    }
  }
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(500);
    if (!(await p.getByTestId('timeline-add-first').count())) {
      await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
      await p.waitForTimeout(1200);
      const c = p.getByRole('button', { name: /새 일정/ }).first();
      if (await c.count()) { await c.click().catch(() => undefined); await p.waitForTimeout(1800); }
    }
    const empty = await p.evaluate(() => {
      const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), right: Math.round(r.right), fs: parseFloat(cs.fontSize), bg: cs.backgroundColor, color: cs.color }; };
      return { flow: one('empty-flow'), note: one('empty-guest-note'), hint: one('live-hint-empty'), ai: one('empty-ai-fill'), add: one('timeline-add-first'), memo: one('memo-add-empty'), map: one('map-add-place-empty'), course: one('empty-course-fill'), invite: one('empty-invite-chip'), poll: one('empty-poll-chip'), quick: one('empty-quick-fill'), land: one('empty-landmark-suggest'), landChips: [...document.querySelectorAll('[data-testid^="empty-landmark-chip-"]')].map((b) => ({ t: (b.innerText ?? '').trim(), w: Math.round(b.getBoundingClientRect().width), h: Math.round(b.getBoundingClientRect().height), top: Math.round(b.getBoundingClientRect().top), fs: parseFloat(getComputedStyle(b).fontSize) })), art: one('empty-art') || null, scrollW: document.documentElement.scrollWidth };
    });
    console.log(`EMPTY${w}`, JSON.stringify(empty));
    if (w === 390) await p.screenshot({ path: path.join(ROOT, 'qa-results/v2380-probe/empty390.png') });
  }
  await p.setViewportSize({ width: 390, height: 844 });

  /* ③ 지도 폴백 카드 — 성수동 일정 */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  const card = p.getByRole('button', { name: /성수동/ }).first();
  if (await card.count()) { await card.click().catch(() => undefined); await p.waitForTimeout(2400); }
  const mapTab = p.getByTestId('plan-subtab-map');
  if (await mapTab.count()) { await mapTab.click().catch(() => undefined); await p.waitForTimeout(1400); }
  for (let i = 0; i < 10; i += 1) {
    if (await p.getByTestId('map-note').count()) break;
    const ob = p.locator('[aria-label="지도 열기"]').first();
    if (await ob.count()) { await ob.click().catch(() => undefined); await p.waitForTimeout(800); }
    await p.evaluate(() => window.scrollBy(0, 320));
    await p.waitForTimeout(300);
  }
  await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
  await p.waitForTimeout(900);
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(400);
    const map = await p.evaluate(() => {
      const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), fs: parseFloat(cs.fontSize), bg: cs.backgroundColor, color: cs.color, title: el.getAttribute('title') ?? '', aria: el.getAttribute('aria-label') ?? '' }; };
      const scope = document.querySelector('[data-map-scope]');
      return { active: scope?.getAttribute('data-map-active') ?? null, block: one('map-fallback-block'), notice: one('map-route-fallback-notice'), link: one('map-google-route'), limit: one('map-transit-limit'), note: one('map-note'), toggle: one('map-meta-toggle'), more: one('map-note-more'), scrollW: document.documentElement.scrollWidth };
    });
    console.log(`MAP${w}`, JSON.stringify(map));
    if (w === 390) await p.screenshot({ path: path.join(ROOT, 'qa-results/v2380-probe/map390.png') });
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.getByTestId('map-meta-toggle').click().catch(() => undefined);
  await p.waitForTimeout(500);
  const open = await p.evaluate(() => {
    const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), right: Math.round(r.right), fs: parseFloat(cs.fontSize), color: cs.color }; };
    return { line: one('map-note-default-line'), detail: one('map-note-detail'), more: one('map-note-more'), badges: [...document.querySelectorAll('[data-testid="map-badges"] button')].map((b) => ({ t: (b.innerText ?? '').trim(), top: Math.round(b.getBoundingClientRect().top), w: Math.round(b.getBoundingClientRect().width), h: Math.round(b.getBoundingClientRect().height), fs: parseFloat(getComputedStyle(b).fontSize) })), note: one('map-note'), limit: one('map-transit-limit'), scrollW: document.documentElement.scrollWidth };
  });
  console.log('MAPOPEN390', JSON.stringify(open));
  await p.screenshot({ path: path.join(ROOT, 'qa-results/v2380-probe/map-open390.png') });

  /* ④ 추천 랜드마크 1탭 추가 */
  await p.getByTestId('map-meta-toggle').click().catch(() => undefined);
  await p.waitForTimeout(300);
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1200);
  const newBtn = p.getByTestId('home-start-new');
  if (await newBtn.count()) { await newBtn.first().click().catch(() => undefined); await p.waitForTimeout(1300); }
  if (await p.getByTestId('newplan-manual').count()) { await p.getByTestId('newplan-manual').click().catch(() => undefined); await p.waitForTimeout(900); }
  if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
  await p.waitForTimeout(3200);
  for (const label of ['건너뛰기', '나중에', '닫기']) { const b = p.getByRole('button', { name: label, exact: true }).first(); if (await b.count()) { await b.click().catch(() => undefined); await p.waitForTimeout(300); } }
  const before = await p.evaluate(() => document.querySelectorAll('[data-testid^=\"item-card\"], [data-item-id]').length);
  const chip = p.locator('[data-testid^="empty-landmark-chip-"]').first();
  console.log('LANDCHIPS', await p.locator('[data-testid^="empty-landmark-chip-"]').allInnerTexts());
  if (await chip.count()) { await chip.click().catch(() => undefined); await p.waitForTimeout(1600); }
  const after = await p.evaluate(() => ({ addFirst: Boolean(document.querySelector('[data-testid="timeline-add-first"]')), text: document.body.innerText.includes('경복궁') || document.body.innerText.includes('서울숲') || document.body.innerText.includes('국립중앙박물관') || document.body.innerText.includes('해운대') || document.body.innerText.includes('성산일출봉'), cards: document.querySelectorAll('[data-testid^="item-card"]').length, body: document.body.innerText.slice(0, 400) }));
  console.log('LANDTAP', JSON.stringify({ before, after }));
  await p.screenshot({ path: path.join(ROOT, 'qa-results/v2380-probe/landmark-added390.png') });

} finally {
  await browser.close().catch(() => undefined);
  await server.close().catch(() => undefined);
}
