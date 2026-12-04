/** v22.1 유료 흐름 대표 스크린샷 — 라이브에서 패스 활성·종료일·오프라인 팩 최신화 안내를 담는다. */
import { chromium } from 'playwright';
import path from 'node:path';
const ROOT = '/workspace/work/moaplan';
const BASE = 'https://dkdzlffptm-star.github.io/moaplan';
const stamp = String(Date.now()).slice(-5);
const shot = async (p, name) => {
  await p.screenshot({ path: path.join(ROOT, `v221_paid_${name}.png`), timeout: 25000 }).catch(() => undefined);
};
const wait = (p, ms) => p.waitForTimeout(ms);

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
const page = await ctx.newPage();
await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
await wait(page, 2500);
await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).first().click({ timeout: 45000 });
for (let i = 0; i < 40; i += 1) {
  if (await page.getByTestId('profile-name').count()) {
    await page.getByTestId('profile-name').fill(`패스샷${stamp}`);
    await page.getByTestId('profile-handle').fill(`ps${stamp}`);
    await wait(page, 1800);
    await page.getByTestId('profile-save').click();
    await wait(page, 3500);
    break;
  }
  if (await page.getByTestId('home-new-plan').count()) break;
  await wait(page, 1000);
}
await page.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
await wait(page, 3000);
await page.getByRole('button', { name: /여행 패스/ }).first().click({ timeout: 15000 });
await wait(page, 1500);
await shot(page, '01_modal');
await page.getByTestId('pro-trial-start').click({ timeout: 12000 });
await wait(page, 1600);
await page.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
await wait(page, 2500);
await shot(page, '02_settings_active');
await page.getByTestId('me-pro-status').scrollIntoViewIfNeeded().catch(() => undefined);
await shot(page, '03_pro_status');
// 오프라인 팩 열어 최신 상태 확인
await page.goto(`${BASE}/#/home`, { waitUntil: 'domcontentloaded' });
await wait(page, 2200);
await page.getByTestId('home-hero').click({ timeout: 15000 }).catch(() => undefined);
for (let i = 0; i < 30; i += 1) {
  if (/#\/plan\//.test(page.url())) break;
  await wait(page, 900);
}
await wait(page, 2200);
if (await page.getByTestId('tour-overlay').count()) await page.getByTestId('tour-skip-x').click();
await page.getByTestId('plan-tools').click({ timeout: 15000 });
await wait(page, 900);
await page.getByTestId('more-offline-pack').click({ timeout: 12000 });
await wait(page, 1400);
await shot(page, '04_offline_pack');
const save = page.getByTestId('offline-pack-save');
if (await save.count()) {
  await save.click({ timeout: 12000 });
  await wait(page, 2200);
}
await page.keyboard.press('Escape');
await wait(page, 800);
// 일정을 하나 바꾼 뒤 다시 열어 '바뀌었어요' 안내
if (await page.getByTestId('timeline-add-place').count()) {
  await page.getByTestId('timeline-add-place').click({ timeout: 12000 });
  await wait(page, 1000);
  await page.getByPlaceholder(/장소명, 지역으로 검색/).fill('도톤보리');
  for (let i = 0; i < 20; i += 1) {
    if (await page.getByTestId('place-remote-result').count()) break;
    await wait(page, 900);
  }
  await page.getByTestId('place-remote-result').first().click({ timeout: 12000 }).catch(() => undefined);
  await wait(page, 1200);
  await page.getByTestId('place-save').click({ timeout: 12000 }).catch(() => undefined);
  await wait(page, 2200);
  await page.keyboard.press('Escape');
  await wait(page, 800);
}
await page.getByTestId('plan-tools').click({ timeout: 15000 });
await wait(page, 900);
await page.getByTestId('more-offline-pack').click({ timeout: 12000 });
await wait(page, 1600);
await shot(page, '05_offline_stale');
console.log('shots done');
await browser.close();
