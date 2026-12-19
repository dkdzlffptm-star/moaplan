/**
 * v23.86 프로브 — 빈 일정 추천 랜드마크 칩 클릭 뒤 토스트(추가 피드백)가 실제로 보이는지.
 * npm run build:demo && node scripts/_v2386-probe-landmark.mjs
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2386-probe');
mkdirSync(OUT, { recursive: true });
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => {
  try {
    for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done' })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
});
const p = await ctx.newPage();
await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await p.waitForTimeout(900);
const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
await p.waitForTimeout(1200);
const startNew = (await p.getByTestId('home-start-new').count()) ? p.getByTestId('home-start-new') : p.getByTestId('home-new-plan');
await startNew.first().click().catch(() => undefined);
await p.waitForTimeout(1500);
if (await p.getByTestId('newplan-manual').count()) { await p.getByTestId('newplan-manual').click(); await p.waitForTimeout(1000); }
if (await p.getByTestId('newplan-dest-skip-none').count()) await p.getByTestId('newplan-dest-skip-none').click().catch(() => undefined);
await p.waitForTimeout(300);
if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
await p.waitForTimeout(3600);
for (const label of ['건너뛰기', '나중에', '닫기']) {
  const b = p.getByRole('button', { name: label, exact: true }).first();
  if (await b.count()) await b.click().catch(() => undefined);
  await p.waitForTimeout(300);
}
const chip = p.locator('[data-testid^="empty-landmark-chip-"]').first();
console.log('chip count', await p.locator('[data-testid^="empty-landmark-chip-"]').count(), 'text', JSON.stringify(await chip.innerText().catch(() => '')));
await chip.click().catch(() => undefined);
for (const ms of [150, 400, 800, 1500, 2600, 3500]) {
  await p.waitForTimeout(ms === 150 ? 150 : ms - [150, 400, 800, 1500, 2600, 3500][[150, 400, 800, 1500, 2600, 3500].indexOf(ms) - 1]);
  const st = await p.evaluate(() => {
    const role = [...document.querySelectorAll('[role="status"]')].map((el) => ({ text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), cls: el.className.slice(0, 80), top: Math.round(el.getBoundingClientRect().top), bottom: Math.round(el.getBoundingClientRect().bottom) }));
    const toastWrap = document.querySelector('.pointer-events-none.fixed');
    return { role, wrapHtml: toastWrap ? toastWrap.innerHTML.slice(0, 200) : null, stillEmpty: Boolean(document.querySelector('[data-testid="timeline-add-first"]')), cards: document.querySelectorAll('[data-testid="timeline-item-card"]').length };
  });
  console.log(`t=${ms}ms`, JSON.stringify(st));
}
await p.screenshot({ path: path.join(OUT, 'landmark-after.png') });
await browser.close();
if (server) await server.close().catch(() => undefined);
