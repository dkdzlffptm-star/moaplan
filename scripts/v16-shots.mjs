/**
 * v16 라이브 대표 스크린샷 (390x844) — 검색 썸네일 + 하단 액션 바 + 전 화면 스윕
 *   BASE=https://dkdzlffptm-star.github.io/moaplan node scripts/v16-shots.mjs
 */
import { chromium } from 'playwright';
import path from 'node:path';

const ROOT = '/workspace/work/moaplan';
const BASE = (process.env.BASE || 'https://dkdzlffptm-star.github.io/moaplan').replace(/\/$/, '');
const STAMP = Date.now().toString().slice(-6);

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'ko-KR',
  timezoneId: 'Asia/Seoul',
});
const page = await ctx.newPage();
const settle = async (ms = 900) => {
  await page.addStyleTag({ content: '*{animation:none!important;transition:none!important}' }).catch(() => undefined);
  await page.evaluate(() => document.fonts.ready).catch(() => undefined);
  await page.waitForTimeout(ms);
};
async function snap(name) {
  await settle();
  await page.screenshot({ path: path.join(ROOT, `v16_${name}.png`), timeout: 25000 });
  console.log('shot', `v16_${name}.png`);
}
async function openPlan(match) {
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2600);
  await page.locator('main').getByText(match).first().click({ timeout: 15000 }).catch(() => undefined);
  await page.waitForURL(/#\/plan\//, { timeout: 40000 }).catch(() => undefined);
  await page.waitForTimeout(4200);
}
async function openAddPlace() {
  await page.mouse.wheel(0, 3200);
  await page.waitForTimeout(700);
  await page.getByTestId('timeline-add-place').first().click({ timeout: 15000 }).catch(() => undefined);
  await page.waitForTimeout(1600);
}

try {
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  for (let i = 0; i < 20; i += 1) {
    if (await page.getByTestId('profile-name').count()) break;
    await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).first().click({ timeout: 8000 }).catch(() => undefined);
    await page.waitForTimeout(2500);
  }
  await page.getByTestId('profile-name').waitFor({ timeout: 30000 });
  await page.getByTestId('profile-name').fill(`사진${STAMP}`);
  await page.getByTestId('profile-handle').fill(`ph${STAMP}`);
  await page.waitForTimeout(1000);
  await page.getByTestId('profile-save').click();
  await page.waitForTimeout(5000);

  const uid = await page.evaluate(() => {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (!key) continue;
      try {
        const v = JSON.parse(localStorage.getItem(key) ?? '{}');
        if (v?.user?.id) return v.user.id;
      } catch { /* ignore */ }
    }
    return '';
  });
  console.log('uid', uid);

  await snap('01_home');

  // ── 해외 일정: 하단 버튼 + 검색 썸네일 ──
  await openPlan(/오사카/);
  await snap('02_plan_top');
  await page.mouse.wheel(0, 3200);
  await snap('03_timeline_actions');

  await page.getByTestId('timeline-add-place').first().click({ timeout: 15000 }).catch(() => undefined);
  await page.waitForTimeout(1500);
  const search = page.locator('input[placeholder*="장소명"]').first();
  await search.fill('도톤보리').catch(() => undefined);
  await page.waitForTimeout(8500);
  await snap('04_search_overseas_photo');
  await search.fill('시부야 스카이').catch(() => undefined);
  await page.waitForTimeout(8500);
  await snap('05_search_overseas_mixed');
  await page.keyboard.press('Escape').catch(() => undefined);
  await page.waitForTimeout(1200);

  // ── 지도에서 추가(맵 픽커) ──
  await page.getByText(/지도 추가/).first().click({ timeout: 10000 }).catch(() => undefined);
  await page.waitForTimeout(2600);
  await page.getByTestId('map-picker-search').first().fill('시부야 스카이').catch(() => undefined);
  await page.waitForTimeout(8500);
  await snap('06_mappicker_search');
  await page.keyboard.press('Escape').catch(() => undefined);
  await page.waitForTimeout(1000);

  // 포토북(사진 0장) — PRO 가치 미리보기
  await page.getByTestId('plan-subtab-photobook').click({ timeout: 12000 }).catch(() => undefined);
  await page.waitForTimeout(1800);
  await snap('07_photobook_pro_preview');
  await page.getByTestId('plan-subtab-timeline').click({ timeout: 12000 }).catch(() => undefined);
  await page.waitForTimeout(1200);

  // ── 국내 일정: 카카오 검색 ──
  await openPlan(/성수/);
  await openAddPlace();
  const search2 = page.locator('input[placeholder*="장소명"]').first();
  await search2.fill('성수 카페').catch(() => undefined);
  await page.waitForTimeout(8000);
  await snap('08_search_domestic_kakao');
  await search2.fill('경복궁').catch(() => undefined);
  await page.waitForTimeout(8000);
  await snap('09_search_domestic_photo');
  await page.keyboard.press('Escape').catch(() => undefined);
  await page.waitForTimeout(1000);

  // ── 전 화면 스윕 ──
  await page.goto(`${BASE}/#/stash`, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
  await page.waitForTimeout(3500);
  await snap('10_stash');
  await page.goto(`${BASE}/#/explore`, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
  await page.waitForTimeout(3500);
  await snap('11_explore');
  await page.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
  await page.waitForTimeout(3000);
  await snap('12_settings');
} catch (error) {
  console.error('FAILED', error);
  await page.screenshot({ path: path.join(ROOT, 'v16_error.png') }).catch(() => undefined);
} finally {
  await browser.close();
}
