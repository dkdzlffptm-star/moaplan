/**
 * Google Maps JS API 연결 점검 (v9.6 · 2단계)
 *
 * VITE_GOOGLE_MAPS_API_KEY 를 넣고 빌드한 dist/ 를 띄워, 지도 화면이 실제로
 * Google 지도로 그려지는지 확인한다. 실패하면 브라우저가 띄우는 Google 오류
 * (BillingNotEnabledMapError / ApiNotActivatedMapError / RefererNotAllowedMapError)를 그대로 기록한다.
 *
 * 실행: VITE_GOOGLE_MAPS_API_KEY=AIza... npm run build:demo && node scripts/verify-google-maps.mjs
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import path from 'node:path';

const ROOT = process.cwd();
const PORT = Number(process.env.GMAP_PORT ?? 4175);
const BASE = `http://127.0.0.1:${PORT}`;
const results = [];
const googleErrors = [];
const record = (step, ok, detail = '') => {
  results.push({ step, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${step}${detail ? ` — ${detail}` : ''}`);
};

const server = await preview({
  root: ROOT,
  preview: { host: '127.0.0.1', port: PORT, strictPort: true },
  logLevel: 'warn',
});
const launchOptions = { args: ['--no-sandbox', '--disable-dev-shm-usage'] };
if (process.env.CHROME_PATH) launchOptions.executablePath = process.env.CHROME_PATH;
const browser = await chromium.launch(launchOptions);
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'ko-KR',
  timezoneId: 'Asia/Seoul',
});
const page = await context.newPage();
page.on('console', (msg) => {
  const text = msg.text();
  if (/google|maps|billing|api/i.test(text) && /error|not enabled|denied|forbidden|invalid/i.test(text)) {
    googleErrors.push(text.slice(0, 300));
  }
});
page.on('pageerror', (err) => {
  if (/google|maps/i.test(String(err))) googleErrors.push(String(err).slice(0, 300));
});

try {
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).click();
  await page.getByText('AI 10초 코스 생성').first().waitFor({ timeout: 12000 });
  const guide = page.getByRole('button', { name: '확인했어요' });
  if (await guide.count()) await guide.click();
  await page.getByRole('heading', { name: /오사카 2박 3일/ }).click();
  await page.getByText('Day 1').first().waitFor({ timeout: 10000 });
  await page.waitForTimeout(6000);

  const provider = await page.locator('[data-map-provider]').first().getAttribute('data-map-provider').catch(() => null);
  const googleDom = await page.locator('.gm-style').count();
  const leafletDom = await page.locator('.leaflet-container').count();
  record(
    '지도 제공자 전환(키 설정 시 Google)',
    provider === 'google' && googleDom > 0,
    `data-map-provider=${provider} · .gm-style ${googleDom}개 · leaflet ${leafletDom}개`,
  );

  // 지도 타일(이미지)이 실제로 그려졌는지
  const tiles = await page.locator('.gm-style img').count();
  record('Google 지도 타일 렌더링', tiles > 0, `이미지 ${tiles}개`);
  await page.getByTestId('map-provider-switch').scrollIntoViewIfNeeded();
  await page.waitForTimeout(2500);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(ROOT, 'gmap_google.png') });

  // 전환 탭: 기본 지도(OpenStreetMap) ↔ 구글맵
  const switchVisible = await page.getByTestId('map-provider-switch').count();
  await page.getByTestId('map-provider-basic').click();
  await page.waitForTimeout(2500);
  const basicContainer = await page.locator('.leaflet-container').count();
  const basicTiles = await page.locator('.mp-leaflet .leaflet-tile').count();
  record(
    '기본 지도로 전환(OpenStreetMap 타일)',
    switchVisible > 0 && basicContainer > 0 && basicTiles > 0,
    `탭 ${switchVisible}개 · leaflet ${basicContainer} · 타일 ${basicTiles}`,
  );
  await page.getByTestId('map-provider-switch').scrollIntoViewIfNeeded();
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(ROOT, 'gmap_basic.png') });

  await page.getByTestId('map-provider-google').click();
  await page.waitForTimeout(3000);
  const backGoogle = await page.locator('.gm-style').count();
  record('다시 구글맵으로 전환', backGoogle > 0, `.gm-style ${backGoogle}`);

  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(ROOT, 'gmap_check.png') });
  record('Google 오류 메시지 없음', googleErrors.length === 0, googleErrors.slice(0, 2).join(' | '));
} catch (error) {
  record('실행', false, error instanceof Error ? error.message : String(error));
  await page.screenshot({ path: path.join(ROOT, 'gmap_check.png') }).catch(() => undefined);
} finally {
  await browser.close();
  await server.close();
}

console.log('\nGoogle 오류:', googleErrors.length ? googleErrors.join('\n') : '(없음)');
const passed = results.filter((r) => r.ok).length;
console.log(`${passed}/${results.length} 통과`);
process.exit(0);
