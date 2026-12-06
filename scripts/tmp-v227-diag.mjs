import { chromium } from 'playwright';

const BASE = 'https://dkdzlffptm-star.github.io/moaplan/';
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
const page = await ctx.newPage();
page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text().slice(0, 200)); });
page.on('request', (r) => { if (r.url().includes('search-flights')) console.log('REQ', r.method(), r.url()); });
page.on('response', async (r) => {
  if (!r.url().includes('search-flights')) return;
  console.log('RES', r.status(), (await r.text().catch(() => '')).slice(0, 300));
});
page.on('requestfailed', (r) => { if (r.url().includes('search-flights')) console.log('REQFAIL', r.failure()?.errorText); });
try {
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2500);
  for (let i = 0; i < 4; i++) {
    await page.getByRole('button', { name: /로그인 없이 둘러보기|Try it without signing in/ }).first().click({ timeout: 15000 }).catch(() => {});
    if (await page.getByTestId('profile-name').count()) {
      await page.getByTestId('profile-name').fill('임시진단').catch(() => {});
      await page.getByTestId('profile-handle').fill('tmpdiag01').catch(() => {});
      await page.getByTestId('profile-save').click().catch(() => {});
      break;
    }
    if (await page.getByTestId('home-new-plan').count()) break;
    await page.waitForTimeout(1500);
  }
  await page.waitForTimeout(3000);
  await page.getByTestId('home-new-plan').click({ timeout: 20000 });
  await page.waitForTimeout(1000);
  await page.getByTestId('newplan-quickcity-tokyo').click({ timeout: 15000 });
  await page.waitForTimeout(1200);
  console.log('TITLE', await page.locator('#plan-title').inputValue().catch(() => ''));
  await page.getByTestId('newplan-flight-toggle').click({ timeout: 15000 });
  await page.waitForTimeout(700);
  console.log('PICKER', await page.getByTestId('flight-picker-date').innerText().catch(() => ''));
  await page.getByTestId('flight-picker-run').click({ timeout: 15000 });
  for (let i = 0; i < 12; i++) {
    await page.waitForTimeout(3000);
    const sheet = await page.locator('[role="dialog"]').last().innerText().catch(() => '');
    const list = await page.getByTestId('flight-picker-list').count();
    const err = await page.getByTestId('flight-picker-error').innerText().catch(() => '');
    console.log(`t=${(i + 1) * 3}s list=${list} err="${err.slice(0, 80)}"`);
    if (list) { console.log((await page.getByTestId('flight-picker-list').innerText()).slice(0, 200)); break; }
  }
  await page.screenshot({ path: '/workspace/work/moaplan/tmp_v227_diag.png' });
  const token = await page.evaluate(() => {
    for (const k of Object.keys(localStorage)) {
      if (!k.includes('auth-token')) continue;
      try { const v = JSON.parse(localStorage.getItem(k) || '{}'); if (v.access_token) return v.access_token; } catch {}
    }
    return '';
  });
  console.log('TOKEN', token ? 'yes' : 'no');
} finally {
  await browser.close();
}
