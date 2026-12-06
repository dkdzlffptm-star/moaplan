import { chromium } from 'playwright';
const BASE = 'https://dkdzlffptm-star.github.io/moaplan';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'ko-KR' });
const t = await ctx.newPage();
const wait = (ms) => t.waitForTimeout(ms);
t.on('response', (r) => { const u = r.url(); if (!u.includes('github.io')) console.log('NET', r.status(), u.slice(0, 110)); });
await t.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
await wait(3000);
await t.getByRole('button', { name: /둘러보기/ }).first().click().catch(() => {});
await wait(4000);
if (await t.getByTestId('profile-name').count()) {
  await t.getByTestId('profile-name').fill('박성우');
  await t.getByTestId('profile-handle').fill(`dbg${Date.now().toString().slice(-6)}`);
  await wait(1500);
  await t.getByTestId('profile-save').click().catch(() => {});
  await wait(4000);
}
await t.goto(`${BASE}/#/home`, { waitUntil: 'domcontentloaded' });
await wait(2500);
if (await t.getByTestId('tour-skip-x').count()) await t.getByTestId('tour-skip-x').click().catch(() => {});
await t.getByTestId('home-new-plan').click().catch(() => {});
await wait(1200);
await t.getByTestId('newplan-manual').click().catch(() => {});
await wait(900);
await t.getByTestId('newplan-dest-input').fill('아스완');
for (let i = 0; i < 12; i += 1) {
  await wait(1000);
  const g = await t.locator('[data-testid^="newplan-dest-global-"]').count();
  const s = await t.locator('[data-testid^="newplan-dest-suggest-"]').count();
  console.log(`t=${i + 1}s global=${g} suggest=${s}`);
  if (g + s > 0) break;
}
console.log('hint', await t.getByTestId('newplan-dest-global-empty').innerText().catch(() => 'none'));
await t.screenshot({ path: '/workspace/work/moaplan/v230_live_dest.png' });
await browser.close();
