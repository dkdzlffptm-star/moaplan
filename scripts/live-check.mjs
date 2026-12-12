import { chromium } from 'playwright';
import path from 'node:path';

const ROOT = process.cwd();
const BASE = 'https://dkdzlffptm-star.github.io/moaplan';
const results = [];
const consoleErrors = [];
const record = (step, ok, detail = '') => {
  results.push({ step, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${step}${detail ? ` — ${detail}` : ''}`);
};

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'ko-KR',
  timezoneId: 'Asia/Seoul',
});
// v23.25: 협업 첫 동작의 닉네임 시트는 별도 v2325 검사에서 본다 — 자동화는 건너뛴 상태로.
await context.addInitScript(() => {
  try {
    window.localStorage.setItem('moaplan.profile.skip', '1');
    window.localStorage.setItem('moaplan:tour:optout', '1');
  } catch {
    /* ignore */
  }
});
const page = await context.newPage();
page.on('console', (m) => {
  if (m.type() === 'error') consoleErrors.push(m.text());
});
page.on('pageerror', (e) => consoleErrors.push(String(e)));

const shot = async (name) => {
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(ROOT, `live_${name}.png`) });
};

try {
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  const browse = page.getByText('로그인 없이 둘러보기', { exact: false }).first();
  if (await browse.isVisible().catch(() => false)) {
    await browse.click();
    await page.waitForTimeout(800);
  }
  record('라이브 첫 화면', (await page.locator('body').innerText()).includes('모아플랜'));

  // 2026-11-29부터 라이브는 실서버(Supabase) 모드입니다. 이 스크립트의 나머지 단계는
  // 데모 모드의 샘플 일정(성수동·오사카·제주)을 전제하므로, 실서버 모드에서는 건너뜁니다.
  // 실서버 라이브 검증: VERIFY_LIVE=1 VERIFY_BASE=https://dkdzlffptm-star.github.io/moaplan npm run verify:backend
  await page.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  const liveMode = (await page.locator('body').innerText()).includes('Supabase 연결됨');
  if (liveMode) {
    record('라이브가 실서버(Supabase) 모드 → 데모 전제 검증은 건너뜀', true, 'verify:backend 로 라이브 검증');
    console.log('\n※ 이 라이브 배포는 실서버 모드입니다. 라이브 연동 검증은 아래를 쓰세요:');
    console.log('   VERIFY_LIVE=1 VERIFY_BASE=' + BASE + ' npm run verify:backend\n');
    await page.screenshot({ path: path.join(ROOT, 'live_supabase_mode.png') });
    await browser.close();
    process.exit(0);
  }
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await page.getByText('AI 10초 코스').first().waitFor({ timeout: 15000 });

  await page.getByText('성수동 토요일 데이트 코스', { exact: false }).first().click();
  await page.waitForTimeout(1200);
  await page.locator('[data-map-tiles="ok"]').first().waitFor({ timeout: 15000 }).catch(() => undefined);
  const tiles = await page.locator('[data-map-tiles]').first().getAttribute('data-map-tiles');
  const pins = await page.locator('.mp-pin').count();
  record('실제 지도 타일·번호 핀', tiles === 'ok' && pins >= 5, `tiles=${tiles} · pins=${pins}`);
  await page.locator('.leaflet-container').first().scrollIntoViewIfNeeded();
  await page.waitForTimeout(800);
  await shot('plan_map');

  await page.getByTestId('map-add-place').first().click();
  await page.getByTestId('map-picker').waitFor();
  await page.getByTestId('map-picker-search').fill('경복궁');
  await page.waitForTimeout(400);
  await page.getByTestId('map-picker-result').first().click();
  await page.waitForTimeout(600);
  await shot('map_picker');
  await page.getByTestId('map-picker-save').click();
  await page.waitForTimeout(1000);
  record('지도에서 일정 장소 추가', (await page.locator('body').innerText()).includes('경복궁'));

  await page.getByRole('button', { name: '공유', exact: true }).first().click();
  await page.getByTestId('share-link-panel').waitFor({ timeout: 8000 });
  record(
    '공유 시트 · 이름 수동 입력 없음(닉네임·@아이디 / 링크만)',
    (await page.getByTestId('share-guest-name').count()) === 0 &&
      (await page.getByTestId('share-guest-role').count()) === 0 &&
      (await page.getByTestId('invite-search').count()) === 1 &&
      (await page.getByTestId('share-native').count()) === 1,
  );
  await shot('share');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  record('약속 라이브 표시', (await page.getByTestId('live-guests').innerText()).trim().length > 0);
  await page.getByTestId('live-guests').scrollIntoViewIfNeeded();
  await shot('livebar');
  // 실제 지인 참여(닉네임 수락)는 실서버 2계정 E2E(verify:share / verify:invite)에서 검증한다.

  await page.getByTestId('poll-create').click();
  await page.getByTestId('poll-question').fill('Day 1 카페 어디 갈까요?');
  await page.getByTestId('poll-mode-multi').click();
  await page.getByPlaceholder('선택지 1').fill('어니언 성수');
  await page.getByPlaceholder('선택지 2').fill('대림창고');
  await page.getByTestId('poll-save').click();
  await page.waitForTimeout(900);
  const lastPoll = page.getByTestId('poll-card').last();
  await lastPoll.getByRole('button', { name: '어니언 성수 선택' }).click();
  await lastPoll.getByRole('button', { name: '대림창고 선택' }).click();
  await lastPoll.getByTestId('poll-vote-submit').click();
  await page.waitForTimeout(800);
  const pollText = await lastPoll.innerText();
  const voterText = await lastPoll.getByTestId('poll-voter-summary').innerText();
  record(
    '새 투표(복수)·1인 1표·투표자 명단',
    pollText.includes('총 2표') && voterText.includes('투표 완료') && voterText.includes('미투표'),
    `${pollText.match(/총 \d+표/)?.[0]} · ${voterText.replace(/\n/g, ' ')}`,
  );
  await lastPoll.getByTestId('poll-revote').click();
  await lastPoll.getByTestId('poll-vote-submit').click();
  await page.waitForTimeout(700);
  record('이중 투표 방지', (await lastPoll.innerText()).includes('총 2표'));
  await lastPoll.scrollIntoViewIfNeeded();
  await shot('poll');

  await page.goto(`${BASE}/#/explore`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  const total = await page.getByTestId('explore-result').count();
  await page.getByTestId('explore-category-overseas').click();
  // v21: 기간·예산 필터는 기본으로 접혀 있다 — 필요할 때 펼친다.
  if (!(await page.getByTestId('explore-budget-high').count())) {
    await page.getByTestId('explore-filter-toggle').click();
    await page.waitForTimeout(250);
  }
  await page.getByTestId('explore-budget-high').click();
  await page.waitForTimeout(500);
  const overseasHigh = await page.getByTestId('explore-result').count();
  record('퍼가기 12개 코스·분류/예산 필터', total >= 12 && overseasHigh >= 2, `전체 ${total} · 해외+30만원+ ${overseasHigh}`);
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot('explore');

  // v6: 공유 링크 타 기기 열람 · 삭제 실행 취소 · 바우처 모아보기 · 공개 발행 미리보기
  await page.goto(`${BASE}/#/plan/plan_osaka`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
  // v23.25: 삭제는 편집 모드에서만 — 먼저 편집을 켠다.
  await page.getByTestId('timeline-edit-toggle').first().waitFor({ timeout: 15000 });
  await page.getByTestId('timeline-edit-toggle').first().click();
  await page.waitForTimeout(300);
  await page.getByTestId('timeline-item-delete').first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(400);

  const beforeDel = await page.locator('[data-item-id]').count();
  await page.getByTestId('timeline-item-delete').first().click();
  await page.getByTestId('toast-action').waitFor({ timeout: 5000 });
  await page
    .waitForFunction((n) => document.querySelectorAll('[data-item-id]').length === n - 1, beforeDel, { timeout: 5000 })
    .catch(() => undefined);
  const afterDel = await page.locator('[data-item-id]').count();
  await page.getByTestId('toast-action').click();
  await page.waitForTimeout(400);
  const afterUndo = await page.locator('[data-item-id]').count();
  record('라이브 장소 삭제 실행 취소', afterDel === beforeDel - 1 && afterUndo === beforeDel, `${beforeDel} → ${afterDel} → ${afterUndo}`);

  await page.getByTestId('plan-tools').click();
  await page.getByTestId('more-voucher-wallet').click();
  await page.getByTestId('voucher-wallet').waitFor({ timeout: 6000 });
  const voucherRows = await page.getByTestId('voucher-wallet').locator('div.rounded-2xl').count();
  record('라이브 바우처 모아보기', voucherRows > 0, `${voucherRows}건`);
  await shot('voucher_wallet');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);

  await page.getByRole('button', { name: /^공유$/ }).first().click();
  await page.getByText('일정 공유').waitFor({ timeout: 6000 });
  const liveShareLink = (await page.getByTestId('share-link-text').innerText()).trim();
  const liveHasPayload = liveShareLink.includes('?d=');
  await page.getByTestId('publish-preview-open').click();
  const publishScope = await page.getByText(/자동으로 빠지는 정보/).count();
  record('라이브 공개 발행 민감정보 제외 안내', publishScope > 0);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);

  if (liveHasPayload) {
    const guest = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'ko-KR' });
    const guestPage = await guest.newPage();
    await guestPage.goto(liveShareLink, { waitUntil: 'networkidle' });
    const linkMode = await guestPage.getByTestId('share-link-mode').count();
    const titleVisible = await guestPage.getByText(/오사카 2박 3일/).first().isVisible().catch(() => false);
    record('라이브 공유 링크 타 기기 열람', linkMode > 0 && titleVisible, `${liveShareLink.length}자`);
    await guestPage.screenshot({ path: path.join(ROOT, 'live_share_link_mode.png') });
    await guest.close();
  } else {
    record('라이브 공유 링크 타 기기 열람', false, '링크에 스냅샷 없음');
  }

  await page.goto(`${BASE}/#/stash`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  await page.locator('[data-map-tiles]').first().waitFor({ timeout: 12000 }).catch(() => undefined);
  const stashPins = await page.locator('.mp-pin').count();
  await page.getByTestId('stash-map-add').click();
  await page.getByTestId('map-picker').waitFor();
  await page.waitForTimeout(700);
  const mapEl = page.locator('[data-testid="map-picker"] .leaflet-container').first();
  const box = await mapEl.boundingBox();
  if (box) await mapEl.click({ position: { x: box.width * 0.3, y: box.height * 0.25 } });
  await page
    .waitForFunction(() => (document.querySelector('[data-testid="map-picker-name"]')?.value?.length ?? 0) > 0, null, { timeout: 8000 })
    .catch(() => undefined);
  await page.getByTestId('map-picker-name').fill('성수 팝업 스팟');
  await page.getByTestId('map-picker-save').click();
  await page.waitForTimeout(1200);
  const stashText = await page.locator('body').innerText();
  const stashPinsAfter = await page.locator('.mp-pin').count();
  record(
    '보관함 지도 핀 추가',
    stashPins >= 3 && stashText.includes('성수 팝업 스팟') && stashPinsAfter > stashPins,
    `핀 ${stashPins}→${stashPinsAfter}`,
  );
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(500);
  await shot('stash');

  // === v7 라이브: 다국어 + 기사님 화면 현지어 ===
  await page.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' });
  await page.getByTestId('settings-lang-en').click();
  await page.waitForTimeout(400);
  const enMe = await page.getByText('My page').count();
  await shot('settings_en');
  await page.getByTestId('settings-lang-ko').click();
  await page.waitForTimeout(300);
  record('라이브 마이페이지 English 전환', enMe > 0);

  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await page.getByText('성수동 토요일 데이트 코스', { exact: false }).first().click();
  await page.getByText('Day 1').first().waitFor({ timeout: 10000 });
  await page.locator('[aria-label$="수정"]').first().click();
  await page.waitForTimeout(500);
  await page.getByTestId('place-local-address').fill('성수동 연무장길 1-2');
  await page.getByTestId('place-driver-view').click();
  await page.getByTestId('driver-screen').waitFor({ timeout: 4000 });
  const driverLangs = await page.locator('[data-testid^="driver-lang-"]').count();
  await page.getByTestId('driver-lang-en').click();
  await page.waitForTimeout(250);
  const driverEn = await page.getByText('Driver, please take me to this address.').count();
  const mapsBtn = await page.getByTestId('driver-maps').count();
  await shot('driver_en');
  record('라이브 기사님 화면 8개 언어·현지어 안내', driverLangs === 8 && driverEn > 0, `${driverLangs}개 언어`);
  record('라이브 구글맵 길 안내 버튼', mapsBtn > 0);

  // === v8 라이브: 예산 범위·레티나 지도·다크모드·영문 마감 ===
  await page.goto(`${BASE}/#/explore`, { waitUntil: 'networkidle' });
  await page.locator('[data-testid="explore-result"]').first().waitFor({ timeout: 15000 });
  if (!(await page.getByTestId('explore-budget-range-toggle').count())) {
    await page.getByTestId('explore-filter-toggle').click();
    await page.waitForTimeout(250);
  }
  await page.getByTestId('explore-budget-range-toggle').click();
  await page.waitForTimeout(300);
  await page.getByTestId('explore-budget-min').fill('200');
  await page.getByTestId('explore-budget-max').fill('300');
  await page.getByTestId('explore-budget-apply').click();
  await page.waitForTimeout(600);
  const liveRangeEmpty = await page.getByTestId('explore-empty').count();
  const liveRangeChip = (await page.getByTestId('explore-count').innerText()).replace(/\s+/g, '');
  await shot('explore_budget_range');
  record('라이브 예산 범위 직접 입력', liveRangeEmpty > 0 && liveRangeChip.includes('200~300만원'), liveRangeChip);

  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await page.getByText('성수동 토요일 데이트 코스', { exact: false }).first().click();
  await page.getByText('Day 1').first().waitFor({ timeout: 10000 });
  await page.waitForTimeout(1500);
  const liveTiles = await page.evaluate(() =>
    [...document.querySelectorAll('img.leaflet-tile')].map((img) => ({ src: img.getAttribute('src') ?? '', w: img.naturalWidth })),
  );
  const liveOsm = liveTiles.filter((t) => t.src.includes('tile.openstreetmap') && t.w === 256);
  const liveCarto = liveTiles.filter((t) => t.src.includes('cartocdn'));
  record('라이브 지도 타일 무키·워터마크 없음', liveOsm.length >= 4 && liveCarto.length === 0, `OSM ${liveOsm.length}/${liveTiles.length} · CARTO ${liveCarto.length}`);

  await page.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' });
  await page.getByTestId('settings-theme-dark').click();
  await page.waitForTimeout(400);
  const liveDark = await page.evaluate(() => document.documentElement.classList.contains('dark'));
  await shot('settings_dark');
  record('라이브 다크모드', liveDark);
  await page.getByTestId('settings-theme-light').click();
  await page.waitForTimeout(300);

  // English 세부 화면(항공편·정산) 마감 확인
  await page.getByTestId('settings-lang-en').click();
  await page.waitForTimeout(400);
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: /오사카 2박 3일/ }).click();
  await page.getByText('Day 1').first().waitFor({ timeout: 10000 });
  const liveEnFlight = await page.getByText('Flight cards').count();
  await page.getByRole('button', { name: /^Split$/ }).first().click();
  await page.waitForTimeout(500);
  const liveEnSplit = await page.getByText('Spent vs budget').count();
  record('라이브 English 항공편·정산 문구', liveEnFlight > 0 && liveEnSplit > 0, `항공 ${liveEnFlight} · 정산 ${liveEnSplit}`);
  await page.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' });
  await page.getByTestId('settings-lang-ko').click();
  await page.waitForTimeout(300);
} finally {
  await browser.close();
}

const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} PASS · console errors ${consoleErrors.length}`);
console.log(consoleErrors.slice(0, 5).join('\n'));
process.exit(failed > 0 ? 1 : 0);
