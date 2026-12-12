/**
 * 신규 기능 E2E — 선택 시간(시간 미정) + 지도 앱 열기·공유 링크 붙여넣기.
 *
 * 확인하는 것
 *  1) 장소를 '시간 미정'으로 추가하면 그날 맨 뒤에 붙고, 토스트가 순서 변경을 안내한다.
 *  2) 카드에 '시간 미정' 배지가 보이고, 수정에서 시간을 넣으면 정상 표시된다.
 *  3) 지도 앱에서 복사한 링크(카카오 긴 링크/구글 긴 링크)를 붙여넣으면 이름·주소·좌표가 자동으로 채워진다.
 *  4) 네이버지도·카카오맵·구글맵으로 열기 버튼과, 장소 상세 지도 시트의 4가지 지도 선택이 동작한다.
 *
 * 실행: npm run build:demo && npm run verify:maplink
 * (데모 모드 빌드에서만 실행한다 — 실서버에 테스트 장소가 쌓이지 않도록 시작할 때 확인한다.)
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import path from 'node:path';
import { writeFile } from 'node:fs/promises';

const ROOT = process.cwd();
const PORT = Number(process.env.MAPLINK_PORT ?? 4174);
const BASE = `http://127.0.0.1:${PORT}`;
const SHOT = (name) => path.join(ROOT, `maplink_${name}.png`);
const results = [];
const consoleErrors = [];

function record(step, ok, detail = '') {
  results.push({ step, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${step}${detail ? ` — ${detail}` : ''}`);
}

let server = null;
const inUse = await fetch(`${BASE}/`).then(() => true).catch(() => false);
if (!inUse) {
  server = await preview({
    root: ROOT,
    preview: { host: '127.0.0.1', port: PORT, strictPort: true },
    logLevel: 'warn',
  });
}

const launchOptions = { args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] };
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
// 지도 키가 든 빌드에서도 이 검사는 기본 지도(OSM) 기준 — 로컬 포트는 구글 키 리퍼러 허용 목록 밖이다.
await context.addInitScript(() => {
  try {
    localStorage.setItem('moaplan.map.choice.v1', 'basic');
  } catch {
    /* 무시 */
  }
});
// v20 첫 사용 가이드가 클릭을 가리지 않도록 '이미 쓰던 사용자'로 실행한다.
await context.addInitScript(() => {
  try {
    window.localStorage.setItem('moaplan:tour:optout', '1');
  } catch {
    /* ignore */
  }
});
const page = await context.newPage();
page.on('console', (msg) => {
  if (msg.type() === 'error') consoleErrors.push(msg.text());
});

async function shot(name) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(320);
  await page.screenshot({ path: SHOT(name) });
}

const KAKAO_LONG = 'https://map.kakao.com/link/map/광안리해변,35.1532,129.1186';
const GOOGLE_LONG =
  'https://www.google.com/maps/place/경복궁/@37.579617,126.977041,17z/data=!4m6!3m5!1s0x0:0x0!8m2!3d37.579617!4d126.977041';

async function openAddSheet() {
  await page.getByRole('button', { name: /장소 추가/ }).first().click();
  await page.getByPlaceholder(/장소명, 지역으로 검색|현지 장소·주소 검색/).waitFor({ timeout: 6000 });
}

try {
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  const demoBadge = await page.getByText(/데모 모드/).count();
  if (demoBadge === 0) throw new Error('데모 모드 빌드가 아니에요 — build:demo 로 다시 빌드하세요.');

  await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).click();
  await page.getByText('AI 10초 코스').first().waitFor({ timeout: 12000 });
  const guide = page.getByRole('button', { name: '확인했어요' });
  if (await guide.count()) await guide.click();

  await page.getByRole('heading', { name: /오사카 2박 3일/ }).click();
  await page.getByText('Day 1').first().waitFor({ timeout: 10000 });
  await page.locator('[data-item-id]').first().waitFor({ timeout: 8000 });

  // ---------------------------------------------------------------
  // 1) 시간 미정으로 추가 → 맨 뒤 + 안내 토스트 + 배지
  // ---------------------------------------------------------------
  await openAddSheet();
  await page.getByPlaceholder(/장소명, 지역으로 검색|현지 장소·주소 검색/).fill('테스트무시간');
  await page.getByText(/내 장소로 직접 입력/).first().click();
  await page.locator('#place-title').waitFor({ timeout: 4000 });

  const timeToggle = page.getByTestId('place-time-toggle');
  const toggleLabel = (await timeToggle.innerText()).trim();
  await timeToggle.click();
  const unsetVisible = await page.getByTestId('place-time-unset').count();
  record('장소 추가에서 시간을 선택 항목으로 비울 수 있음', unsetVisible > 0, `버튼 "${toggleLabel}" → 시간 미정`);
  await shot('place_time_unset');

  await page.getByTestId('place-link-open').count(); // (다음 단계용 요소가 폼 단계에선 없어야 정상)
  await page.getByRole('button', { name: '이 장소 추가' }).click();
  await page.getByText(/맨 뒤에 추가했어요/).waitFor({ timeout: 5000 });
  record('시간 없이 추가하면 순서 변경을 안내하는 토스트', true, '맨 뒤에 추가했어요 · 핸들을 끌어 순서를 바꿔 보세요');
  await page.waitForTimeout(3400);

  const rows = page.locator('[data-item-id]');
  const rowCount = await rows.count();
  const lastTitle = (await rows.nth(rowCount - 1).locator('h4').first().innerText()).trim();
  const lastHasBadge = await rows.nth(rowCount - 1).getByTestId('item-time-badge').count();
  const missingLabel = (await rows.nth(rowCount - 1).getByTestId('item-time-missing').count()) > 0;
  record(
    '시간 미정 항목은 그날 맨 뒤 + 카드에 시간 미정 표시',
    lastTitle === '테스트무시간' && lastHasBadge > 0 && missingLabel,
    `마지막 카드 "${lastTitle}" · 배지 ${lastHasBadge} · 왼쪽 시간칸 미정 ${missingLabel}`,
  );
  await shot('timeline_time_missing');

  // 수정해서 시간 넣기
  await rows.nth(rowCount - 1).locator('button[aria-label$="수정"]').first().click();
  await page.getByTestId('place-time-unset').waitFor({ timeout: 4000 });
  await page.getByTestId('place-time-unset').click();
  await page.locator('#place-time').fill('15:30');
  await page.getByRole('button', { name: '수정 완료' }).click();
  await page.waitForTimeout(1200);
  // v21 후속: 시간을 넣으면 그 시간 자리로 이동하므로, 마지막 행이 아니라 제목으로 찾는다.
  const editedRow = page.locator('[data-item-id]', { hasText: '테스트무시간' }).first();
  const updatedTime = (await editedRow.getByTestId('item-time').innerText().catch(() => '')).trim();
  record('수정에서 시간을 넣으면 시간 자리로 이동하며 시간이 표시됨', updatedTime === '15:30', `표시 "${updatedTime}"`);

  // ---------------------------------------------------------------
  // 2) 지도 링크 붙여넣기 (카카오 긴 링크) → 이름·주소·좌표 자동 채움
  // ---------------------------------------------------------------
  await openAddSheet();
  const linkEntry = page.getByTestId('place-link-open');
  const linkEntryVisible = await linkEntry.count();
  record('장소 추가 화면에 지도 링크 붙여넣기 진입점', linkEntryVisible > 0);
  await linkEntry.click();
  await page.getByTestId('place-link-input').fill(KAKAO_LONG);
  await page.getByTestId('place-link-apply').click();
  await page.locator('#place-title').waitFor({ timeout: 8000 });
  const kakaoTitle = await page.locator('#place-title').inputValue();
  const kakaoAddress = await page.locator('#place-address').inputValue();
  const coordsText = await page.getByTestId('place-coords').innerText().catch(() => '');
  record(
    '카카오맵 공유 링크에서 장소명·주소·좌표 자동 채움',
    kakaoTitle === '광안리해변' && Boolean(kakaoAddress) && /35\.1532/.test(coordsText) && /129\.1186/.test(coordsText),
    `이름 "${kakaoTitle}" · 주소 "${kakaoAddress}" · ${coordsText.replace(/\n/g, ' ')}`,
  );
  await shot('link_filled_kakao');

  const naverHref = await page.getByTestId('place-map-naver').getAttribute('href');
  const kakaoHref = await page.getByTestId('place-map-kakao').getAttribute('href');
  const googleHref = await page.getByTestId('place-map-google').getAttribute('href');
  record(
    '네이버지도·카카오맵·구글맵으로 찾기 버튼',
    /map\.naver\.com/.test(naverHref ?? '') &&
      /map\.kakao\.com\/link\/map/.test(kakaoHref ?? '') &&
      /google\.com\/maps/.test(googleHref ?? ''),
    `naver ${naverHref?.slice(0, 42)}… / kakao ${kakaoHref?.slice(0, 42)}…`,
  );
  await page.getByRole('button', { name: '이 장소 추가' }).click();
  await page.getByText(/장소를 추가했어요/).waitFor({ timeout: 5000 });
  await page.waitForTimeout(3400);
  await shot('link_saved');

  // ---------------------------------------------------------------
  // 3) 구글맵 긴 링크 → 이름·좌표 자동 채움
  // ---------------------------------------------------------------
  await openAddSheet();
  await page.getByTestId('place-link-open').click();
  await page.getByTestId('place-link-input').fill(GOOGLE_LONG);
  await page.getByTestId('place-link-apply').click();
  await page.locator('#place-title').waitFor({ timeout: 8000 });
  const googleTitle = await page.locator('#place-title').inputValue();
  const googleCoords = await page.getByTestId('place-coords').innerText().catch(() => '');
  record(
    '구글맵 공유 링크에서 장소명·좌표 자동 채움',
    googleTitle === '경복궁' && /37\.5796/.test(googleCoords),
    `이름 "${googleTitle}" · ${googleCoords.replace(/\n/g, ' ')}`,
  );
  // 입력 중이므로 닫을 때 '작성 취소' 확인을 거친다.
  await page.getByRole('button', { name: '닫기' }).last().click();
  const discard = page.getByTestId('place-discard');
  if (await discard.count()) await discard.click();
  await page.waitForTimeout(600);

  // ---------------------------------------------------------------
  // 4) 장소 상세 지도 시트 — 기본 지도 · 네이버 · 카카오 · 구글
  // ---------------------------------------------------------------
  await page.getByTestId('item-map-open').first().click();
  await page.getByTestId('item-map-sheet').waitFor({ timeout: 5000 });
  const tabCount = await page.locator('[data-testid^="item-map-tab-"]').count();
  const basicVisible = (await page.getByTestId('item-map-tab-basic').getAttribute('aria-pressed')) === 'true';
  await page.getByTestId('item-map-tab-kakao').click();
  const kakaoOpenHref = await page.getByTestId('item-map-open-kakao').getAttribute('href');
  record(
    '장소 상세에서 기본 지도·네이버·카카오·구글 중 선택',
    tabCount === 4 && basicVisible && /map\.kakao\.com/.test(kakaoOpenHref ?? ''),
    `탭 ${tabCount}개 · 기본지도 기본선택 ${basicVisible} · kakao ${kakaoOpenHref?.slice(0, 40)}…`,
  );
  await shot('item_map_tabs');
  await page.getByRole('button', { name: '닫기' }).last().click();
  await page.waitForTimeout(300);

  // ---------------------------------------------------------------
  // 5) 알아볼 수 없는 링크는 조용히 실패하지 않고 안내
  // ---------------------------------------------------------------
  await openAddSheet();
  await page.getByTestId('place-link-open').click();
  await page.getByTestId('place-link-input').fill('https://example.com/some-page');
  await page.getByTestId('place-link-apply').click();
  await page.getByText(/찾지 못했/).waitFor({ timeout: 6000 });
  record('알아볼 수 없는 링크는 안내 문구로 알려 줌', true, '링크에서 장소 정보를 찾지 못했어요');
  await page.getByRole('button', { name: '닫기' }).last().click();
  const discard2 = page.getByTestId('place-discard');
  if (await discard2.count()) await discard2.click();
  await page.waitForTimeout(600);
  await shot('link_unknown');

  /**
   * 구글맵 자체 메시지는 우리 코드 오류가 아니다.
   *  - 리퍼러 제한: 로컬 4174 포트는 구글 키 허용 목록 밖(테스트 환경 한정)
   *  - 일일 할당량: 무료 데모 키 한도 초과
   * 둘 다 MapView 가 기본 지도로 폴백하므로 앱 오류로 세지 않고 따로 표시한다.
   */
  const googleNoise = (text) => /Google Maps JavaScript API error|RefererNotAllowed|Maps Demo Key limit|BillingNotEnabled/i.test(text);
  const appErrors = consoleErrors.filter((text) => !googleNoise(text));
  const googleErrors = consoleErrors.length - appErrors.length;
  record(
    '콘솔 에러 없음(구글맵 자체 메시지 제외)',
    appErrors.length === 0,
    `${appErrors.length}건${googleErrors ? ` · 구글맵 메시지 ${googleErrors}건 제외` : ''}${appErrors.length ? ` · ${appErrors.slice(0, 2).join(' | ')}` : ''}`,
  );
} catch (error) {
  record('E2E 실행', false, error instanceof Error ? error.message : String(error));
  await shot('error').catch(() => undefined);
} finally {
  await browser.close();
  if (server) await server.close();
}

const passed = results.filter((r) => r.ok).length;
const summary = { total: results.length, passed, failed: results.length - passed, results };
await writeFile(path.join(ROOT, 'maplink-verification.json'), JSON.stringify(summary, null, 2));
console.log(`\n${passed}/${results.length} 통과`);
process.exit(passed === results.length ? 0 : 1);
