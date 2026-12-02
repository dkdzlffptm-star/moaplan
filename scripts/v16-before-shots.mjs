/**
 * v16 검색 사진·하단 버튼 개선 전 스크린샷 (라이브, 390x844)
 *   BASE=https://dkdzlffptm-star.github.io/moaplan node scripts/v16-before-shots.mjs
 */
import { chromium } from 'playwright';
import path from 'node:path';

const ROOT = '/workspace/work/moaplan';
const BASE = (process.env.BASE || 'https://dkdzlffptm-star.github.io/moaplan').replace(/\/$/, '');
const PREFIX = process.env.PREFIX || 'v16_before';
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
const settle = async (ms = 800) => {
  await page.addStyleTag({ content: '*{animation:none!important;transition:none!important}' }).catch(() => undefined);
  await page.evaluate(() => document.fonts.ready).catch(() => undefined);
  await page.waitForTimeout(ms);
};
async function snap(name) {
  await settle();
  await page.screenshot({ path: path.join(ROOT, `${PREFIX}_${name}.png`), timeout: 25000 });
  console.log('shot', `${PREFIX}_${name}.png`);
}

try {
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  const deadline = Date.now() + 90000;
  while (Date.now() < deadline) {
    if (await page.getByTestId('profile-name').count()) break;
    await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).first().click({ timeout: 15000 }).catch(() => undefined);
    await page.waitForTimeout(3000);
  }
  await page.getByTestId('profile-name').waitFor({ timeout: 30000 });
  await page.getByTestId('profile-name').fill(`검색${STAMP}`);
  await page.getByTestId('profile-handle').fill(`sc${STAMP}`);
  await page.waitForTimeout(1200);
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

  // ---- 오사카 일정 (해외 검색) ----
  const osaka = page.locator('main').getByText(/오사카/).first();
  await osaka.click({ timeout: 15000 }).catch(() => undefined);
  await page.waitForURL(/#\/plan\//, { timeout: 40000 }).catch(() => undefined);
  await page.waitForTimeout(4500);

  // 하단 액션 버튼이 보이도록 맨 아래로
  await page.mouse.wheel(0, 3000);
  await snap('01_timeline_buttons');

  // 장소 추가 → 검색 시트
  const addBtn = page.getByTestId('timeline-add-place').first();
  await addBtn.click({ timeout: 15000 }).catch(() => undefined);
  await page.waitForTimeout(1500);
  const search = page.locator('input[placeholder*="장소명"]').first();
  await search.fill('시부야 스카이').catch(() => undefined);
  await page.waitForTimeout(6500);
  await snap('02_search_overseas');

  await search.fill('도톤보리').catch(() => undefined);
  await page.waitForTimeout(6500);
  await snap('03_search_overseas2');

  await search.fill('이치란 라멘').catch(() => undefined);
  await page.waitForTimeout(6500);
  await snap('04_search_overseas3');

  // 시트 닫기
  await page.keyboard.press('Escape').catch(() => undefined);
  await page.waitForTimeout(1200);

  // ---- 홈 → 성수 일정 (국내 검색) ----
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3000);
  const seongsu = page.locator('main').getByText(/성수/).first();
  await seongsu.click({ timeout: 15000 }).catch(() => undefined);
  await page.waitForURL(/#\/plan\//, { timeout: 40000 }).catch(() => undefined);
  await page.waitForTimeout(4000);
  await page.mouse.wheel(0, 3000);
  const addBtn2 = page.getByTestId('timeline-add-place').first();
  await addBtn2.click({ timeout: 15000 }).catch(() => undefined);
  await page.waitForTimeout(1500);
  const search2 = page.locator('input[placeholder*="장소명"]').first();
  await search2.fill('성수 카페').catch(() => undefined);
  await page.waitForTimeout(7000);
  await snap('05_search_domestic');

  await search2.fill('경복궁').catch(() => undefined);
  await page.waitForTimeout(7000);
  await snap('06_search_domestic2');

  // 지도에서 장소 추가(맵 픽커) 검색
  await page.keyboard.press('Escape').catch(() => undefined);
  await page.waitForTimeout(1000);
  const mapAdd = page.getByText(/지도에서 추가/).first();
  await mapAdd.click({ timeout: 10000 }).catch(() => undefined);
  await page.waitForTimeout(2500);
  const msearch = page.getByTestId('map-picker-search').first();
  await msearch.fill('광화문').catch(() => undefined);
  await page.waitForTimeout(7000);
  await snap('07_mappicker_domestic');
} catch (error) {
  console.error('FAILED', error);
  await page.screenshot({ path: path.join(ROOT, `${PREFIX}_error.png`) }).catch(() => undefined);
} finally {
  await browser.close();
}
