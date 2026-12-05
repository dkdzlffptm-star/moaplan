/**
 * v22.7 그날 운항편 선택기 — 로컬 스모크(스크린샷 포함).
 *   node scripts/probe-v227-flight.mjs [--base=http://127.0.0.1:4227]
 */
import { chromium } from 'playwright';
import path from 'node:path';
import { preview } from 'vite';

const ROOT = '/workspace/work/moaplan';
const argBase = process.argv.find((a) => a.startsWith('--base='));
const LIVE = Boolean(argBase);
const BASE = (argBase ? argBase.slice('--base='.length) : 'http://127.0.0.1:4227').replace(/\/$/, '');
const stamp = Date.now().toString().slice(-6);

const wait = (p, ms) => p.waitForTimeout(ms);

async function signIn(page) {
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await wait(page, 2200);
  await page.getByRole('button', { name: /로그인 없이 둘러보기|Try it without signing in/ }).first().click({ timeout: 45000 }).catch(() => undefined);
  const deadline = Date.now() + 45000;
  while (Date.now() < deadline) {
    if (await page.getByTestId('profile-name').count()) {
      await page.getByTestId('profile-name').fill(`검증${stamp}`).catch(() => undefined);
      await page.getByTestId('profile-handle').fill(`v227${stamp}`).catch(() => undefined);
      await wait(page, 1500);
      await page.getByTestId('profile-save').click().catch(() => undefined);
      await wait(page, 2500);
      return true;
    }
    if (await page.getByTestId('home-new-plan').count()) return true;
    await wait(page, 900);
  }
  return false;
}

async function main() {
  let server = null;
  if (!LIVE) server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4227, strictPort: true }, logLevel: 'error' });
  const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
  });
  await ctx.addInitScript(() => {
    try { localStorage.setItem('moaplan:tour:optout', '1'); } catch { /* ignore */ }
  });
  const page = await ctx.newPage();
  page.on('console', (m) => {
    if (m.type() === 'error') console.log('  console.error:', m.text().slice(0, 200));
  });
  page.on('pageerror', (e) => console.log('  pageerror:', String(e).slice(0, 200)));

  console.log('signIn', await signIn(page));
  await page.goto(`${BASE}/#/home`, { waitUntil: 'domcontentloaded' });
  await wait(page, 2000);

  // 새 일정 만들기 → 직접 입력 → 해외 도쿄
  await page.getByTestId('home-new-plan').click({ timeout: 25000 });
  await wait(page, 800);
  await page.getByTestId('newplan-manual').click({ timeout: 15000 });
  await wait(page, 800);
  await page.locator('#plan-title').fill(`도쿄 검증 ${stamp}`);
  await page.getByTestId('newplan-dest-scope-overseas').click({ timeout: 12000 });
  await wait(page, 400);
  await page.getByTestId('newplan-dest-input').fill('도쿄');
  const deadline = Date.now() + 30000;
  let clicked = false;
  while (Date.now() < deadline && !clicked) {
    const rows = page.locator('[data-testid="newplan-dest-suggest"] button, [data-testid^="newplan-dest-global-"]');
    const n = await rows.count();
    for (let i = 0; i < n; i += 1) {
      const t = (await rows.nth(i).innerText().catch(() => '')).replace(/\s+/g, ' ');
      if (/도쿄/.test(t)) {
        console.log('dest row:', t);
        await rows.nth(i).click({ timeout: 12000 }).catch(() => undefined);
        clicked = true;
        break;
      }
    }
    if (!clicked) await wait(page, 700);
  }
  await wait(page, 1200);

  // 항공편 섹션 열기
  await page.getByTestId('newplan-flight-toggle').click({ timeout: 12000 });
  await wait(page, 600);
  const pickerVisible = await page.getByTestId('flight-picker').count();
  console.log('picker visible:', pickerVisible, 'date:', await page.getByTestId('flight-picker-date').innerText().catch(() => ''));
  await page.screenshot({ path: path.join(ROOT, 'probe_v227_01_picker.png') });

  await page.getByTestId('flight-picker-run').click({ timeout: 12000 });
  const listDeadline = Date.now() + 45000;
  let count = 0;
  while (Date.now() < listDeadline) {
    count = await page.getByTestId('flight-picker-list').count();
    if (count) break;
    await wait(page, 800);
  }
  console.log('list:', count, 'count text:', await page.getByTestId('flight-picker-count').innerText().catch(() => ''), 'err:', await page.getByTestId('flight-picker-error').innerText().catch(() => ''));
  await page.screenshot({ path: path.join(ROOT, 'probe_v227_02_list.png') });

  const first = page.getByTestId('flight-picker-list').locator('button').first();
  console.log('first option:', (await first.innerText().catch(() => '')).replace(/\s+/g, ' '));
  await first.click({ timeout: 12000 }).catch(() => undefined);
  await wait(page, 800);
  console.log('code:', await page.getByTestId('newplan-flight-code').inputValue().catch(() => ''));
  console.log('airline:', await page.getByTestId('newplan-flight-airline').inputValue().catch(() => ''));
  console.log('dep:', await page.getByTestId('newplan-flight-dep').inputValue().catch(() => ''), await page.getByTestId('newplan-flight-dep-time').inputValue().catch(() => ''));
  console.log('arr:', await page.getByTestId('newplan-flight-arr').inputValue().catch(() => ''), await page.getByTestId('newplan-flight-arr-time').inputValue().catch(() => ''));
  await page.screenshot({ path: path.join(ROOT, 'probe_v227_03_filled.png') });

  await browser.close();
  if (server) await server.close();
}

main().catch((e) => {
  console.error('FAILED', e);
  process.exit(1);
});
