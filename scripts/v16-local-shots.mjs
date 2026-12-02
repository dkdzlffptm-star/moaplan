/**
 * v16 로컬 확인용 — preview 서버(실서버 env)에서 검색 시트·하단 버튼 레이아웃을 390x844로 캡처.
 *   node scripts/v16-local-shots.mjs
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import path from 'node:path';

const ROOT = '/workspace/work/moaplan';
const PORT = 4189;
const BASE = `http://127.0.0.1:${PORT}`;
const STAMP = Date.now().toString().slice(-6);

const server = await preview({
  root: ROOT,
  preview: { host: '127.0.0.1', port: PORT, strictPort: true },
  logLevel: 'warn',
});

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
page.on('console', (m) => {
  if (m.type() === 'error') console.log('[console]', m.text().slice(0, 160));
});
const snap = async (name) => {
  await page.addStyleTag({ content: '*{animation:none!important;transition:none!important}' }).catch(() => undefined);
  await page.waitForTimeout(900);
  await page.screenshot({ path: path.join(ROOT, `v16_local_${name}.png`) });
  console.log('shot', `v16_local_${name}.png`);
};

try {
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  for (let i = 0; i < 20; i += 1) {
    if (await page.getByTestId('profile-name').count()) break;
    await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).first().click({ timeout: 8000 }).catch(() => undefined);
    await page.waitForTimeout(1500);
  }
  await page.getByTestId('profile-name').waitFor({ timeout: 30000 });
  await page.getByTestId('profile-name').fill(`로컬${STAMP}`);
  await page.getByTestId('profile-handle').fill(`lc${STAMP}`);
  await page.waitForTimeout(800);
  await page.getByTestId('profile-save').click();
  await page.waitForTimeout(4500);

  const osaka = page.locator('main').getByText(/오사카/).first();
  await osaka.click({ timeout: 15000 }).catch(() => undefined);
  await page.waitForURL(/#\/plan\//, { timeout: 30000 }).catch(() => undefined);
  await page.waitForTimeout(3500);
  await page.mouse.wheel(0, 3000);
  await snap('01_buttons');

  await page.getByTestId('timeline-add-place').first().click({ timeout: 10000 }).catch(() => undefined);
  await page.waitForTimeout(1200);
  const search = page.locator('input[placeholder*="장소명"]').first();
  await search.fill('도톤보리').catch(() => undefined);
  await page.waitForTimeout(9000);
  await snap('02_search_dotonbori');

  await search.fill('시부야 스카이').catch(() => undefined);
  await page.waitForTimeout(9000);
  await snap('03_search_shibuya');

  await page.keyboard.press('Escape').catch(() => undefined);
  await page.waitForTimeout(1200);
  await page.getByText(/지도 추가/).first().click({ timeout: 8000 }).catch(() => undefined);
  await page.waitForTimeout(2500);
  const msearch = page.getByTestId('map-picker-search').first();
  await msearch.fill('시부야 스카이').catch(() => undefined);
  await page.waitForTimeout(9000);
  await snap('04_mappicker_search');
} catch (error) {
  console.error('FAILED', error);
  await page.screenshot({ path: path.join(ROOT, 'v16_local_error.png') }).catch(() => undefined);
} finally {
  await browser.close();
  await server.httpServer.close();
}
