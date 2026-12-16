/**
 * 데모에서 라이브 스크립트의 '일정 만들기 → 장소 3곳 담기' 순서를 그대로 따라가며 어디서 멈추는지 본다.
 *   npm run build:demo && node scripts/_v2352-probe-addplace.mjs
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync, mkdirSync } from 'node:fs';

{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
    process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
}
mkdirSync('qa-results/v2352', { recursive: true });
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: process.cwd(), preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => {
  try {
    localStorage.setItem('moaplan.profile.skip', '1');
    localStorage.setItem('moaplan:tour:optout', '1');
    localStorage.setItem('moaplan.storeNotice.v1', 'done');
    localStorage.setItem('moaplan.guestSaveNudge.v1', 'done');
    localStorage.setItem('moaplan.guide.v1', 'done');
    localStorage.setItem('moaplan.lang.v1', 'ko');
  } catch {}
});
const p = await ctx.newPage();
p.on('pageerror', (e) => console.log('PAGEERROR', String(e?.message ?? e).slice(0, 120)));
await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await p.waitForTimeout(1200);
const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
if (await enter.count()) {
  await enter.click().catch(() => undefined);
  await p.waitForTimeout(1600);
}
if (await p.getByTestId('profile-save').count()) {
  await p.getByTestId('profile-save').click().catch(() => undefined);
  await p.waitForTimeout(2200);
}
// 데모 시드 일정을 지워 '새 사용자' 상태로
await p.evaluate(() => {
  const k = 'moaplan.demo.state.v2';
  const s = JSON.parse(localStorage.getItem(k) ?? '{}');
  s.plans = [];
  s.items = [];
  s.members = [];
  s.expenses = [];
  s.invites = [];
  localStorage.setItem(k, JSON.stringify(s));
});
await p.reload({ waitUntil: 'networkidle' });
await p.waitForTimeout(1800);

console.log('home testids', await p.evaluate(() => [...document.querySelectorAll('[data-testid]')].map((el) => el.getAttribute('data-testid')).filter((t) => t && t.startsWith('home')).join(',')));
const start = (await p.getByTestId('home-start-new').count()) ? p.getByTestId('home-start-new') : p.getByTestId('home-new-plan');
console.log('start buttons', await start.count());
await start.first().click();
await p.waitForTimeout(1400);
console.log('sheet testids', await p.evaluate(() => [...document.querySelectorAll('[data-testid]')].map((el) => el.getAttribute('data-testid')).filter((t) => t && t.startsWith('newplan')).slice(0, 12)));
console.log('title input', await p.locator('#plan-title').count(), await p.locator('input').count());
await p.locator('#plan-title').fill('v23.52 배지 검증').catch(() => undefined);
if (await p.getByTestId('newplan-manual').count()) await p.getByTestId('newplan-manual').click().catch(() => undefined);
await p.waitForTimeout(500);
await p.getByTestId('newplan-submit').click().catch(() => undefined);
await p.waitForTimeout(2800);
console.log('url', p.url());
console.log('add btns', await p.getByTestId('timeline-add-place').count(), 'nickname', await p.getByTestId('nickname-name').count());
await p.getByTestId('timeline-add-place').first().click().catch(() => undefined);
await p.waitForTimeout(1600);
console.log('after open: nickname', await p.getByTestId('nickname-name').count(), 'searchCtx', await p.getByTestId('place-search-context').count());
if (await p.getByTestId('nickname-name').count()) {
  await p.getByTestId('nickname-name').fill('성우').catch(() => undefined);
  await p.getByTestId('nickname-save').click().catch(() => undefined);
  await p.waitForTimeout(2400);
  console.log('after nickname: searchCtx', await p.getByTestId('place-search-context').count(), 'addBtns', await p.getByTestId('timeline-add-place').count());
  if (!(await p.getByTestId('place-search-context').count())) {
    await p.getByTestId('timeline-add-place').first().click().catch(() => undefined);
    await p.waitForTimeout(1600);
  }
}
const inputs = await p.evaluate(() => [...document.querySelectorAll('input')].map((el) => ({ cls: el.className, ph: el.placeholder })));
console.log('inputs', JSON.stringify(inputs).slice(0, 300));
await p.locator('input.input').first().fill('성수 카페').catch(() => undefined);
await p.waitForTimeout(6000);
console.log('results', await p.evaluate(() => ({ local: document.querySelectorAll('[data-testid="place-recommended-result"]').length, remote: document.querySelectorAll('[data-testid="place-remote-result"]').length, ctx: Boolean(document.querySelector('[data-testid="place-search-context"]')) })));
const row = (await p.getByTestId('place-recommended-result').count()) ? p.getByTestId('place-recommended-result').first() : p.getByTestId('place-remote-result').first();
await row.click().catch(() => undefined);
await p.waitForTimeout(1800);
console.log('after pick: save', await p.getByTestId('place-save').count(), 'inputs', await p.evaluate(() => [...document.querySelectorAll('input')].map((el) => el.placeholder).slice(0, 8)));
await p.screenshot({ path: 'qa-results/v2352/91-probe-pick.png' });
if (await p.getByTestId('place-save').count()) {
  await p.getByTestId('place-save').click().catch(() => undefined);
  await p.waitForTimeout(2400);
}
console.log('items', await p.locator('[data-item-id]').count(), 'url', p.url());
await p.screenshot({ path: 'qa-results/v2352/92-probe-after-save.png' });
await browser.close().catch(() => undefined);
if (server) await server.close();
