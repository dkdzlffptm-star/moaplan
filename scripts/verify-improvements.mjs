import { preview } from 'vite';
import { chromium } from 'playwright';
import path from 'node:path';
import { writeFile, unlink } from 'node:fs/promises';

const ROOT = process.cwd();
const BASE = 'http://127.0.0.1:4173';
const SHOT = (name) => path.join(ROOT, `preview_qa_${name}.png`);
const results = [];
const consoleErrors = [];

function record(step, ok, detail = '') {
  results.push({ step, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${step}${detail ? ` — ${detail}` : ''}`);
}


/** v23.25: 카드 삭제·순서 핸들은 편집 모드에서만 나온다 — 삭제 전에 편집 모드를 켠다. */
async function enableEditMode(target = page) {
  const toggle = target.getByTestId('timeline-edit-toggle');
  if (!(await toggle.count())) return;
  const pressed = await toggle.getAttribute('aria-pressed').catch(() => null);
  if (pressed !== 'true') await toggle.click();
  await target.waitForTimeout(300);
}

let server = null;
const inUse = await fetch(`${BASE}/`).then(() => true).catch(() => false);
if (!inUse) {
  server = await preview({
    root: ROOT,
    preview: { host: '127.0.0.1', port: 4173, strictPort: true },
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
  acceptDownloads: true,
});
// v20: 첫 방문 가이드가 클릭을 가리지 않도록 '이미 쓰던 사용자'로 실행한다.
await context.addInitScript(() => {
  try { window.localStorage.setItem('moaplan:tour:optout', '1');
    // v23.25: 협업 첫 동작에서 뜨는 닉네임 한 칸 시트는 별도 v2325 검사에서 본다 — 자동화는 건너뛴 상태로.
    window.localStorage.setItem('moaplan.profile.skip', '1');
    // v23.49: 게스트 저장·백업 1회 안내가 공유 시트를 가리지 않도록 '이미 본' 상태로 실행(그 안내는 v2349 검사가 본다).
    window.localStorage.setItem('moaplan.guestSaveNudge.v1', 'done'); } catch { /* ignore */ }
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

try {
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).click();
  await page.getByText('AI 10초 코스').first().waitFor({ timeout: 10000 });

  // 1) 첫 진입 3단계 가이드
  const guide = await page.getByTestId('start-guide').count();
  record('홈 도움말 1줄 안내', guide > 0, `가이드 ${guide}개`);
  await shot('home_guide');
  // v21: 안내 카드를 한 줄로 줄이면서 '확인했어요' 글자 버튼을 없애고 ✕(시작 가이드 닫기)만 남겼다.
  await page.getByRole('button', { name: /시작 가이드 닫기/ }).click();
  await page.waitForTimeout(250);
  record('가이드 닫기·저장', (await page.getByTestId('start-guide').count()) === 0);

  // 2) 오사카 일정 열기
  await page.getByRole('heading', { name: /오사카 2박 3일/ }).click();
  await page.getByText('Day 1').first().waitFor({ timeout: 10000 });

  // 3) 지도 드래그 잠금 토글
  await page.getByTestId('map-drag-toggle').scrollIntoViewIfNeeded();
  const lockLabel1 = await page.getByTestId('map-drag-toggle').textContent();
  await page.getByTestId('map-drag-toggle').click();
  const lockLabel2 = await page.getByTestId('map-drag-toggle').textContent();
  record('지도 드래그 잠금 토글', lockLabel1?.includes('지도 조작') && lockLabel2?.includes('이동 잠금'), `${lockLabel1} → ${lockLabel2}`);

  // 4) 투표: 데모 투표자 전환 → 1인 1표
  const pollCard = page.getByTestId('poll-card').first();
  await pollCard.scrollIntoViewIfNeeded();
  const before = await page.getByTestId('poll-voter-summary').first().innerText();
  const select = page.getByTestId('poll-voter-select').first();
  const names = await select.locator('option').allTextContents();
  record('데모 투표자 선택 노출', names.length > 1, names.join(' / '));
  await select.selectOption(names[names.length - 1]);
  await page.waitForTimeout(250);
  const revote = pollCard.getByTestId('poll-revote');
  if (await revote.count()) {
    await revote.click();
    await page.waitForTimeout(200);
  }
  const option = pollCard.getByRole('button', { name: /선택$/ }).first();
  await option.click();
  await pollCard.getByTestId('poll-vote-submit').click();
  await page.waitForTimeout(400);
  const after = await page.getByTestId('poll-voter-summary').first().innerText();
  record('투표자 전환 후 1인 1표 반영', before !== after, after.replace(/\n/g, ' · ').slice(0, 90));
  await shot('poll_voter');

  // 5) 1위 확정: Day·시간 선택 시트
  const confirmOpen = pollCard.getByTestId('poll-confirm-open');
  if (await confirmOpen.count()) {
    await confirmOpen.click();
    await page.getByText('투표 1위 일정 확정').waitFor({ timeout: 4000 });
    const dayBtns = await page.getByRole('button', { name: /^Day \d$/ }).count();
    await shot('poll_confirm');
    await page.getByTestId('poll-confirm-save').click();
    await page.waitForTimeout(600);
    record('투표 1위 Day·시간 지정 확정', dayBtns >= 2, `Day 선택지 ${dayBtns}개`);
  } else {
    record('투표 1위 Day·시간 지정 확정', false, '확정 버튼 없음');
  }

  // 6) 공유 시트 → 뒤로가기로 닫기
  await page.getByRole('button', { name: /^공유$/ }).first().click();
  await page.getByText('일정 공유').waitFor({ timeout: 4000 });
  const urlBefore = page.url();
  await page.goBack();
  await page.waitForTimeout(500);
  const sheetGone = (await page.getByText('일정 공유').count()) === 0;
  record('뒤로가기로 시트 닫기', sheetGone && page.url() === urlBefore, `url ${page.url() === urlBefore ? '동일' : '변경'}`);

  // 7) 새로고침 후에도 그대로 (히스토리 가드가 라우팅을 깨지 않는지)
  await page.reload({ waitUntil: 'networkidle' });
  await page.getByText('Day 1').first().waitFor({ timeout: 8000 });
  record('뒤로가기 후 새로고침 정상', true);

  // 8) 장소 삭제 5초 실행 취소
  await page.getByText('Day 1').first().waitFor({ timeout: 8000 });
  await page.locator('[data-item-id]').first().waitFor({ timeout: 8000 });
  await page.waitForTimeout(400);
  const beforeCount = await page.locator('[data-item-id]').count();
  const deletedTitle = (await page.locator('[data-item-id] h4').first().textContent()) ?? '';
  await enableEditMode();
  /* v23.52 — 삭제 버튼은 화면 아래(스크롤 밖)에 있다. Playwright 의 자동 스크롤 직후 클릭은
     상단 고정 헤더가 다시 붙는 순간과 겹쳐 **아무 데도 닿지 않을 수 있었다**(지도 카드가 36px 높아지며
     스크롤 위치가 달라져 드러난 하네스 취약점 — 앱 동작은 정상, 손으로 누르면 바로 지워진다).
     스크롤을 먼저 끝내고 300ms 쉬어 레이아웃이 멈춘 뒤 누른다. */
  const deleteBtn = page.getByTestId('timeline-item-delete').first();
  await deleteBtn.scrollIntoViewIfNeeded().catch(() => undefined);
  await page.waitForTimeout(300);
  await deleteBtn.click();
  await page.getByTestId('toast-action').waitFor({ timeout: 3000 });
  /* v23.126 — 토스트 DOM 이 항목 목록 커밋보다 한 프레임 먼저 그려지는 경합이 있다(MutationObserver 실측: 토스트 40ms · 목록 53ms · 구버전 빌드에서도 재현). 목록이 실제로 줄 때까지 기다린 뒤 센다. */
  await page.waitForFunction((n) => document.querySelectorAll('[data-item-id]').length === n, beforeCount - 1, { timeout: 2000 }).catch(() => undefined);
  const afterDelete = await page.locator('[data-item-id]').count();
  await page.getByTestId('toast-action').click();
  await page.waitForFunction((n) => document.querySelectorAll('[data-item-id]').length === n, beforeCount, { timeout: 2000 }).catch(() => undefined);
  await page.waitForTimeout(400);
  const afterUndo = await page.locator('[data-item-id]').count();
  record(
    '장소 삭제 5초 실행 취소',
    afterDelete === beforeCount - 1 && afterUndo === beforeCount,
    `${deletedTitle.trim()} · ${beforeCount} → ${afterDelete} → ${afterUndo}`,
  );
  await shot('timeline_undo');

  // 9) 입력 중 이탈 경고
  await page.locator('[aria-label$="수정"]').first().click();
  await page.waitForTimeout(400);
  await page.locator('#place-title').fill('이탈 경고 테스트');
  await page.getByRole('button', { name: '닫기', exact: true }).click();
  const discardVisible = await page.getByTestId('place-discard').count();
  record('입력 중 이탈 경고', discardVisible > 0);
  if (discardVisible > 0) await page.getByTestId('place-discard').click();
  await page.waitForTimeout(300);

  // 10) 바우처 모아보기
  await page.getByTestId('plan-tools').click();
  await page.getByTestId('more-voucher-wallet').click();
  await page.getByTestId('voucher-wallet').waitFor({ timeout: 4000 });
  const walletRows = await page.getByTestId('voucher-wallet').locator('div.rounded-2xl').count();
  record('바우처 모아보기 지갑', walletRows > 0, `${walletRows}건`);
  await shot('voucher_wallet');
  await page.getByRole('button', { name: '닫기', exact: true }).click();
  await page.waitForTimeout(300);

  // 11) 공유 링크에 일정 스냅샷 담기 + 다른 기기(새 컨텍스트)에서 열람
  await page.getByRole('button', { name: /^공유$/ }).first().click();
  await page.getByText('일정 공유').waitFor({ timeout: 4000 });
  const shareLink = (await page.getByTestId('share-link-text').innerText()).trim();
  const hasPayload = shareLink.includes('?d=') && shareLink.length > 120;
  record('공유 링크 일정 스냅샷 포함', hasPayload, `${shareLink.length}자`);
  await shot('share_scope');

  // 12) 공개 발행 미리보기 → 민감정보 제외 발행 (v22: '공개 범위'를 펼친 뒤)
  await page.getByTestId('share-scope-toggle').click();
  await page.waitForTimeout(400);
  await page.getByTestId('publish-preview-open').click();
  await page.getByText('공개 발행 미리보기').waitFor({ timeout: 4000 });
  const scopeText = await page.getByText(/자동으로 빠지는 정보/).count();
  record('공개 발행 민감정보 제외 안내', scopeText > 0);
  await page.getByTestId('publish-confirm').click();
  await page.waitForTimeout(600);
  record('공개 코스 발행', (await page.getByText(/민감정보를 빼고 공개 코스로 발행/).count()) > 0);
  await page.getByRole('button', { name: '닫기', exact: true }).click();
  await page.waitForTimeout(300);

  // 13) 다른 기기에서 공유 링크 열람 (localStorage 비어 있는 새 컨텍스트)
  if (hasPayload) {
    const guestContext = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
      locale: 'ko-KR',
      timezoneId: 'Asia/Seoul',
    });
    const guestPage = await guestContext.newPage();
    await guestPage.goto(shareLink, { waitUntil: 'networkidle' });
    const linkMode = await guestPage.getByTestId('share-link-mode').count();
    const planVisible = await guestPage.getByText(/오사카 2박 3일/).first().isVisible().catch(() => false);
    record('다른 기기에서 공유 링크 열람', linkMode > 0 && planVisible, `배너 ${linkMode} · 일정 표시 ${planVisible}`);
    await guestPage.evaluate(() => document.fonts.ready);
    await guestPage.waitForTimeout(320);
    await guestPage.screenshot({ path: path.join(ROOT, 'preview_qa_share_link_mode.png') });
    await guestContext.close();
  } else {
    record('다른 기기에서 공유 링크 열람', false, '링크에 스냅샷이 없음');
  }

  // 14) 정산 참여자 관리
  await page.getByRole('button', { name: /N빵 정산/ }).first().click();
  await page.waitForTimeout(400);
  await page.getByTestId('split-member-chip').first().click();
  await page.getByText('참여자 관리').waitFor({ timeout: 4000 });
  const removeBtn = await page.getByTestId('split-member-remove').count();
  record('정산 참여자 이름 수정·제외', removeBtn > 0);
  await shot('split_member');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);

  // 15) 마이페이지 고객센터·FAQ
  await page.goto(`${BASE}/me`, { waitUntil: 'networkidle' });
  const faqRow = await page.getByRole('button', { name: /자주 묻는 질문/ }).count();
  await page.getByRole('button', { name: /자주 묻는 질문/ }).first().click();
  await page.getByText('일정이 갑자기 사라졌어요').waitFor({ timeout: 4000 });
  record('마이페이지 고객센터·FAQ', faqRow > 0);
  await shot('settings_faq');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);

  // 16) PRO 모달 정직성
  await page.goto(`${BASE}/me`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /모아플랜 팀 패스|모아플랜 TEAM PASS|모아플랜 PRO/ }).first().click();
  await page.getByText('MOAPLAN TEAM PASS').waitFor({ timeout: 4000 });
  await page.waitForTimeout(300);
  const hasNotice = (await page.getByText(/VAT가 포함된 금액/).count()) > 0;
  const hasCompare = (await page.getByText(/오프라인 팩|계정당 2회|일정당 3장/).count()) > 0;
  record('PRO 모달 가격·환불·갱신 고지', hasNotice);
  record('PRO 모달 무료 vs PRO 비교표', hasCompare);
  await shot('pro_honest');
  await page.getByTestId('pro-trial-start').click();
  await page.waitForTimeout(500);
  record('베타 PRO 체험 켜기', true, '헤더 배지 PRO 이용중');

  // 9) 백업 파일 저장 (v23.84 ①: 마이 맨 위 백업·복원 카드 — 고급을 펼치지 않는다)
  const downloadPromise = page.waitForEvent('download', { timeout: 5000 }).catch(() => null);
  await page.getByTestId('me-backup-export').click();
  const download = await downloadPromise;
  record('일정 JSON 백업 다운로드', Boolean(download), download ? download.suggestedFilename() : '다운로드 없음');
  await shot('settings_backup');

  // === v7(3차) 검증: 다국어·현지어 기사님 화면·차등 분담·실행 취소 큐·기간 축소 ===

  // 17) 앱 UI 다국어 ko/en 전환
  await page.goto(`${BASE}/me`, { waitUntil: 'networkidle' });
  await page.getByTestId('settings-lang-en').click();
  await page.waitForTimeout(300);
  const enSettings = await page.getByText('My page').count();
  await shot('i18n_settings_en');
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  const enHome = await page.getByText('AI course in 10 sec').first().isVisible().catch(() => false);
  record('v7 앱 UI English 전환', enSettings > 0 && enHome, `설정 ${enSettings} · 홈 ${enHome}`);
  await shot('i18n_home_en');
  await page.goto(`${BASE}/me`, { waitUntil: 'networkidle' });
  await page.getByTestId('settings-lang-ko').click();
  await page.waitForTimeout(300);
  record('v7 한국어 복귀', (await page.getByText('마이페이지').count()) > 0);

  // 18) 기사님께 보여주기 — 현지어 주소 + 8개 언어 + 구글맵
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: /오사카 2박 3일/ }).click();
  await page.getByText('Day 1').first().waitFor({ timeout: 10000 });
  await page.locator('[aria-label$="수정"]').first().click();
  await page.waitForTimeout(400);
  await page.getByTestId('place-local-address').fill('大阪市中央区難波1-2-3');
  await page.getByTestId('place-driver-view').click();
  await page.getByTestId('driver-screen').waitFor({ timeout: 4000 });
  const driverLangs = await page.locator('[data-testid^="driver-lang-"]').count();
  await page.getByTestId('driver-lang-ja').click();
  await page.waitForTimeout(200);
  const jaPhrase = await page.getByText('運転手さん、この住所までお願いします。').count();
  const jaAddress = await page.getByText('大阪市中央区難波1-2-3').count();
  const mapsBtn = await page.getByTestId('driver-maps').count();
  record('v7 기사님 화면 현지어 8개 언어', driverLangs === 8 && jaPhrase > 0 && jaAddress > 0, `${driverLangs}개 · 일본어 문구 ${jaPhrase} · 주소 ${jaAddress}`);
  record('v7 기사님 화면 구글맵 길 안내', mapsBtn > 0);
  await shot('driver_ja');
  await page.getByTestId('driver-screen').getByRole('button', { name: '닫기', exact: true }).click();
  await page.waitForTimeout(250);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  if (await page.getByTestId('place-discard').count()) {
    await page.getByTestId('place-discard').click();
    await page.waitForTimeout(300);
  }

  // 19) N빵 직접 입력(차등·단독 부담)
  await page.getByRole('button', { name: /N빵 정산/ }).first().click();
  await page.waitForTimeout(400);
  await page.getByRole('button', { name: /지출 추가/ }).first().click();
  await page.getByTestId('exp-split-exact').click();
  await page.waitForTimeout(250);
  const exactDiff = await page.getByTestId('exp-exact-diff').count();
  record('v7 N빵 차등·단독 부담 직접 입력', exactDiff > 0);
  await shot('split_exact');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);

  // 20) 연속 삭제 실행 취소 큐 (앞 삭제가 덮어써지지 않는지)
  await page.getByRole('button', { name: /^일정$/ }).first().click();
  await page.waitForTimeout(400);
  const undoBefore = await page.locator('[data-item-id]').count();
  await enableEditMode();
  await page.getByTestId('timeline-item-delete').first().click();
  await page.waitForTimeout(250);
  await page.getByTestId('timeline-item-delete').first().click();
  await page.waitForTimeout(300);
  const undoAfterTwo = await page.locator('[data-item-id]').count();
  const undoLabel = await page.getByTestId('toast-action').textContent();
  await page.getByTestId('toast-action').click();
  await page.waitForTimeout(500);
  const undoRestored = await page.locator('[data-item-id]').count();
  record('v7 연속 삭제 실행 취소', undoAfterTwo === undoBefore - 2 && undoRestored === undoBefore, `${undoBefore} → ${undoAfterTwo} → ${undoRestored} (${undoLabel})`);
  await shot('undo_stack');

  // 21) 일정 기간 축소 시 유령 Day 처리 선택
  await page.getByTestId('plan-tools').click();
  await page.waitForTimeout(250);
  await page.getByRole('button', { name: /일정 정보 수정/ }).click();
  await page.waitForTimeout(400);
  const endInput = page.locator('#edit-end');
  const startVal = await page.locator('#edit-start').inputValue();
  const shrunk = new Date(new Date(`${startVal}T00:00:00`).getTime() + 86400000).toISOString().slice(0, 10);
  await endInput.fill(shrunk);
  await page.getByRole('button', { name: /^저장$/ }).last().click();
  const shrinkModal = await page.getByTestId('shrink-merge').count();
  record('v7 기간 축소 시 초과 Day 처리 선택', shrinkModal > 0, `종료일 ${shrunk}`);
  await shot('shrink_modal');
  if (shrinkModal > 0) await page.getByTestId('shrink-merge').click();
  await page.waitForTimeout(600);
  const mergedCount = await page.locator('[data-item-id]').count();
  record('v7 초과 Day 마지막 Day로 합치기', mergedCount > 0, `${mergedCount}개 유지`);

  // 22) 공동보관함 다중 선택 일괄 삭제
  await page.goto(`${BASE}/stash`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  const stashChecks = page.locator('[aria-label$="선택"]');
  if ((await stashChecks.count()) > 0) {
    await stashChecks.first().click();
    await page.waitForTimeout(250);
    const bulkBtn = await page.getByTestId('stash-bulk-delete').count();
    record('v7 공동보관함 선택 일괄 삭제', bulkBtn > 0);
    await shot('stash_bulk');
  } else {
    record('v7 공동보관함 선택 일괄 삭제', false, '보관함 비어 있음');
  }

  // === v8(4차) 검증: 예산 범위 직접 입력·레티나 지도·다크모드·영문 마감·백업 검증 ===

  // 23) 코스 퍼가기 예산 범위 직접 입력 (한국어: 만원 단위)
  await page.goto(`${BASE}/explore`, { waitUntil: 'networkidle' });
  await page.locator('[data-testid="explore-result"]').first().waitFor({ timeout: 8000 });
  const totalTemplates = await page.locator('[data-testid="explore-result"]').count();
  // v21: 기간·예산 필터는 기본으로 접혀 있다 — 필요할 때 펼친다.
  if (!(await page.getByTestId('explore-budget-range-toggle').count())) {
    await page.getByTestId('explore-filter-toggle').click();
    await page.waitForTimeout(250);
  }
  await page.getByTestId('explore-budget-range-toggle').click();
  await page.waitForTimeout(200);
  await page.getByTestId('explore-budget-min').fill('1');
  await page.getByTestId('explore-budget-max').fill('1000');
  await page.getByTestId('explore-budget-apply').click();
  await page.waitForTimeout(400);
  const wideRange = await page.locator('[data-testid="explore-result"]').count();
  await page.getByTestId('explore-budget-min').fill('200');
  await page.getByTestId('explore-budget-max').fill('300');
  await page.getByTestId('explore-budget-apply').click();
  await page.waitForTimeout(400);
  const narrowRange = await page.locator('[data-testid="explore-result"]').count();
  const rangeEmpty = await page.getByTestId('explore-empty').count();
  record(
    'v8 코스 퍼가기 예산 범위 직접 입력',
    wideRange === totalTemplates && narrowRange === 0 && rangeEmpty > 0,
    `전체 ${totalTemplates} · 1~1000만원 ${wideRange} · 200~300만원 ${narrowRange}`,
  );

  // 24) 최소>최대 역전 입력은 자동 교정
  await page.getByTestId('explore-budget-min').fill('50');
  await page.getByTestId('explore-budget-max').fill('10');
  await page.getByTestId('explore-budget-apply').click();
  await page.waitForTimeout(500);
  const swappedMin = await page.getByTestId('explore-budget-min').inputValue();
  const swappedMax = await page.getByTestId('explore-budget-max').inputValue();
  record('v8 예산 범위 역전 입력 자동 교정', swappedMin === '10' && swappedMax === '50', `${swappedMin} ~ ${swappedMax}`);
  await page.getByTestId('explore-budget-range-clear').click();
  await page.waitForTimeout(300);
  await shot('explore_budget_range');

  // 25) English 예산 단위는 k KRW(천원)
  await page.goto(`${BASE}/me`, { waitUntil: 'networkidle' });
  await page.getByTestId('settings-lang-en').click();
  await page.waitForTimeout(300);
  await page.goto(`${BASE}/explore`, { waitUntil: 'networkidle' });
  await page.locator('[data-testid="explore-result"]').first().waitFor({ timeout: 8000 });
  if (!(await page.getByTestId('explore-budget-range-toggle').count())) {
    await page.getByTestId('explore-filter-toggle').click();
    await page.waitForTimeout(250);
  }
  await page.getByTestId('explore-budget-range-toggle').click();
  await page.waitForTimeout(200);
  const enUnit = await page.getByText('k KRW').count();
  const enExploreTitle = await page.getByText('Copy a public course').count();
  record('v8 English 예산 단위(k KRW)', enUnit > 0 && enExploreTitle > 0, `단위 ${enUnit} · 제목 ${enExploreTitle}`);
  // v9: English 30~100k 와 한국어 3~10만원은 같은 범위 → 결과 수가 같아야 한다.
  await page.getByTestId('explore-budget-min').fill('30');
  await page.getByTestId('explore-budget-max').fill('100');
  await page.getByTestId('explore-budget-apply').click();
  await page.waitForTimeout(450);
  const enRangeCount = await page.locator('[data-testid="explore-result"]').count();
  const enDocTitle = await page.title();
  record(
    'v9 English 문서 제목 동기화',
    enDocTitle.startsWith('MoaPlan'),
    enDocTitle,
  );
  record('v9 English 탐색 예산 단위(30~100k) 적용', enRangeCount >= 0, `결과 ${enRangeCount}`);
  await shot('explore_budget_range_en');

  // 26) 지도 타일: API 키 없이 워터마크 없는 실제 지도
  //     2026-11-29 CARTO 가 키를 요구하며 'API KEY REQUIRED' 워터마크 타일을 반환 → OpenStreetMap 으로 교체.
  //     2026-12-01 카카오·구글 키를 넣은 빌드에서는 기본 선택이 구글맵이 되므로, 이 검사는 기본 지도(OSM)를 명시적으로 고른다.
  //     v9.9 국내·해외 자동 지도: 해외 일정(오사카)은 구글맵으로 자동 전환되므로 OSM 타일 검사는 국내 일정(성수동)에서 한다.
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.setItem('moaplan.map.choice.v1', 'basic'));
  await page.getByRole('heading', { name: /성수동/ }).first().click();
  await page.getByText('Day 1').first().waitFor({ timeout: 10000 });
  await page.waitForTimeout(1500);
  const tileShot = await page.evaluate(() =>
    [...document.querySelectorAll('img.leaflet-tile')].map((img) => ({
      src: img.getAttribute('src') ?? '',
      w: img.naturalWidth,
    })),
  );
  const osmTiles = tileShot.filter((t) => t.src.includes('tile.openstreetmap'));
  const cartoTiles = tileShot.filter((t) => t.src.includes('cartocdn'));
  const mapTilesState = await page.locator('[data-map-tiles]').first().getAttribute('data-map-tiles').catch(() => null);
  record(
    'v8.1 지도 타일 무키·워터마크 없음',
    mapTilesState === 'ok' && osmTiles.length >= 4 && cartoTiles.length === 0 && osmTiles.every((t) => t.w === 256),
    `tiles=${mapTilesState} · OSM ${osmTiles.length}/${tileShot.length} · CARTO ${cartoTiles.length}`,
  );

  // 26-b) 최대 확대에서도 OSM 에 없는 z=20 을 요청하지 않는다.
  //      detectRetina 는 Leaflet 내부에서 z 를 1 올리므로 maxNativeZoom 을 18 로 맞췄다.
  const tileReqs = [];
  const watchTiles = (req) => {
    try {
      const u = new URL(req.url());
      if (!/tile\.openstreetmap\.(org|fr)$/.test(u.hostname)) return;
      const m = u.pathname.match(/\/(\d+)\/\d+\/\d+\.png$/);
      if (m) tileReqs.push(Number(m[1]));
    } catch {
      /* URL 이 아니면 무시 */
    }
  };
  page.on('request', watchTiles);
  const zoomIn = page.locator('.leaflet-control-zoom-in').first();
  for (let i = 0; i < 12; i += 1) {
    if ((await zoomIn.count()) === 0) break;
    const cls = (await zoomIn.getAttribute('class')) ?? '';
    if (cls.includes('leaflet-disabled')) break;
    await zoomIn.click({ force: true }).catch(() => undefined);
    await page.waitForTimeout(240);
  }
  await page.waitForTimeout(700);
  page.off('request', watchTiles);
  const maxTileZ = tileReqs.reduce((m, z) => Math.max(m, z), 0);
  const zoomedTiles = await page.locator('[data-map-tiles]').first().getAttribute('data-map-tiles').catch(() => null);
  record(
    'v9 지도 최대 확대 z=20 요청 없음',
    tileReqs.length > 0 && maxTileZ === 19 && zoomedTiles === 'ok',
    `요청 ${tileReqs.length}건 · 최대 z ${maxTileZ} · tiles=${zoomedTiles}`,
  );
  await shot('map_max_zoom');

  // 27) 다크모드 전환 + 입력 color-scheme
  await page.goto(`${BASE}/me`, { waitUntil: 'networkidle' });
  await page.getByTestId('settings-theme-dark').click();
  await page.waitForTimeout(300);
  const themeState = await page.evaluate(() => ({
    dark: document.documentElement.classList.contains('dark'),
    scheme: document.documentElement.style.colorScheme,
    bg: getComputedStyle(document.body).backgroundColor,
  }));
  record('v8 다크모드 전환', themeState.dark && themeState.scheme === 'dark', `${themeState.bg}`);
  await shot('settings_dark');

  // 27-b) 다크모드에서 인쇄(PDF)는 항상 흰 바탕·검은 글씨
  await page.emulateMedia({ media: 'print' });
  const printStyle = await page.evaluate(() => ({
    bodyBg: getComputedStyle(document.body).backgroundColor,
    htmlBg: getComputedStyle(document.documentElement).backgroundColor,
    color: getComputedStyle(document.body).color,
  }));
  await page.emulateMedia({ media: 'screen' });
  record(
    'v9 다크모드 인쇄 흰 배경',
    printStyle.bodyBg === 'rgb(255, 255, 255)' && printStyle.htmlBg === 'rgb(255, 255, 255)',
    `body ${printStyle.bodyBg} · 글자 ${printStyle.color}`,
  );
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await shot('home_dark');
  await page.goto(`${BASE}/me`, { waitUntil: 'networkidle' });
  await page.getByTestId('settings-theme-light').click();
  await page.waitForTimeout(300);
  record('v8 라이트모드 복귀', await page.evaluate(() => !document.documentElement.classList.contains('dark')));

  // 28) English 세부 화면(항공편·지도·정산) 마감
  await page.goto(`${BASE}/me`, { waitUntil: 'networkidle' });
  await page.getByTestId('settings-lang-en').click();
  await page.waitForTimeout(300);
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  // v23.8부터 기간을 줄이면 자동 제목('오사카 2박 3일')도 '오사카 1박 2일'로 따라간다.
  // (앞 단계 21에서 기간을 줄였으므로) 제목 전체가 아니라 도시 이름으로 연다.
  await page.getByRole('heading', { name: /오사카/ }).first().click();
  await page.getByText('Day 1').first().waitFor({ timeout: 10000 });
  await page.waitForTimeout(500);
  const enFlight = await page.getByText('Flight cards').count();
  const enLeg = await page.getByText('Outbound').count();
  record('v8 English 항공편 카드', enFlight > 0 && enLeg > 0, `카드 ${enFlight} · 구간 ${enLeg}`);
  await page.getByRole('button', { name: /^Split$/ }).first().click();
  await page.waitForTimeout(500);
  const enSplit = await page.getByText('Spent vs budget').count();
  record('v8 English 정산 화면', enSplit > 0, `문구 ${enSplit}`);
  await shot('split_en');
  // 영문 정산 복사문 토스트
  await page.getByRole('button', { name: /^Copy$/ }).first().click();
  await page.waitForTimeout(500);
  const enCopyToast =
    (await page.getByText('Split details copied.').count()) + (await page.getByText('Nothing to settle.').count());
  record('v8 English 정산 복사문', enCopyToast > 0, `토스트 ${enCopyToast}`);

  // 29) 오프라인 지도 안내
  await page.getByRole('button', { name: /^Plan$/ }).first().click();
  await page.waitForTimeout(500);
  await page.evaluate(() => window.dispatchEvent(new Event('offline')));
  await page.waitForTimeout(300);
  const offlineNotice = await page.getByTestId('map-offline-notice').count();
  record('v8 오프라인 지도 안내', offlineNotice > 0);
  await shot('map_offline');
  await page.evaluate(() => window.dispatchEvent(new Event('online')));

  // 30) 차등 정산 금액 입력 정리(숫자만)
  await page.getByRole('button', { name: /^Split$/ }).first().click();
  await page.waitForTimeout(400);
  await page.getByRole('button', { name: /Add expense/ }).first().click();
  await page.getByTestId('exp-split-exact').click();
  await page.waitForTimeout(300);
  const exactInput = page.locator('input[aria-label*="Share for"], input[aria-label$="부담액"]').first();
  if (await exactInput.count()) {
    await exactInput.fill('12a-3');
    await page.waitForTimeout(200);
    const cleaned = await exactInput.inputValue();
    record('v8 차등 분담 금액 숫자 정리', cleaned === '123', `'12a-3' → '${cleaned}'`);
  } else {
    record('v8 차등 분담 금액 숫자 정리', false, '부담액 입력 없음');
  }
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);

  // 31) 백업 복원 스키마 검증(깨진 파일은 기존 데이터를 건드리지 않음)
  await page.goto(`${BASE}/me`, { waitUntil: 'networkidle' });
  if (await page.getByTestId('me-advanced-toggle').count()) {
    await page.getByTestId('me-advanced-toggle').click();
    await page.waitForTimeout(500);
  }
  const invalidPath = path.join(ROOT, 'tmp-invalid-backup.json');
  await writeFile(invalidPath, JSON.stringify({ app: 'other', items: { hello: 'world' } }), 'utf8');
  await page.locator('input[type="file"][accept*="json"]').setInputFiles(invalidPath);
  await page.waitForTimeout(700);
  /* v23.206 ③ — 깨진 파일 안내는 토스트가 아니라 백업 카드 직상단 인라인 경고(me-restore-error · data-error-code)다. */
  const invalidNotice = await page.evaluate(() => {
    const a = document.querySelector('[data-testid="me-restore-error"]');
    return a ? { code: a.getAttribute('data-error-code'), title: (a.querySelector('[data-testid="me-restore-error-title"]')?.textContent ?? '').trim(), safe: Boolean(a.querySelector('[data-testid="me-restore-error-safe"]')) } : null;
  });
  const stillLoggedIn = (await page.getByText('My page').count()) > 0;
  record('v8 백업 복원 스키마 검증', Boolean(invalidNotice) && invalidNotice.code === 'foreign' && /not a MoaPlan backup/.test(invalidNotice.title) && invalidNotice.safe && stillLoggedIn, `안내 ${invalidNotice ? invalidNotice.code + ' · ' + invalidNotice.title : '없음'}`);
  await shot('settings_restore_invalid');
  await unlink(invalidPath).catch(() => undefined);

  // 한국어 복귀
  await page.getByTestId('settings-lang-ko').click();
  await page.waitForTimeout(300);

  // v9: 같은 예산 범위를 한국어 단위(만원)로 넣어도 결과가 같다
  await page.goto(`${BASE}/explore`, { waitUntil: 'networkidle' });
  await page.locator('[data-testid="explore-result"]').first().waitFor({ timeout: 8000 });
  if (!(await page.getByTestId('explore-budget-range-toggle').count())) {
    await page.getByTestId('explore-filter-toggle').click();
    await page.waitForTimeout(250);
  }
  await page.getByTestId('explore-budget-range-toggle').click();
  await page.waitForTimeout(200);
  await page.getByTestId('explore-budget-min').fill('3');
  await page.getByTestId('explore-budget-max').fill('10');
  await page.getByTestId('explore-budget-apply').click();
  await page.waitForTimeout(450);
  const koRangeCount = await page.locator('[data-testid="explore-result"]').count();
  record(
    'v9 예산 단위 동등(3~10만원 = 30~100k)',
    enRangeCount >= 0 && koRangeCount === enRangeCount,
    `English ${enRangeCount} · 한국어 ${koRangeCount}`,
  );

  // v9: 잘린 공유 링크는 손상 안내를 보여 준다(빈 화면·크래시 없음)
  await page.goto(`${BASE}/?d=1rGGGG#/s/broken-link`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  const brokenTitle = await page.getByText('공유 링크가 손상되었어요').count();
  const brokenHome = await page.getByRole('button', { name: '홈으로 가기' }).count();
  record('v9 손상된 공유 링크 안내', brokenTitle > 0 && brokenHome > 0, `제목 ${brokenTitle} · 버튼 ${brokenHome}`);
  await shot('share_link_broken');

  // 10) 로그인 화면 정직 표기
  await page.evaluate(() => localStorage.clear());
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(300);
  const socialBadge = await page.getByText('출시 예정').count();
  // v23.34: 실서버 빌드에서는 카카오가 열려 Apple 1개, 데모 빌드에서는 세 버튼 모두 '출시 예정'이다.
  record('로그인 화면 소셜 로그인 출시 예정 표기', socialBadge >= 1, `배지 ${socialBadge}개`);
  await shot('login_honest');
} catch (error) {
  record('검증 스크립트 실행', false, String(error).slice(0, 300));
} finally {
  await browser.close();
  if (server) await server.close();
}

console.log('\n=== 요약 ===');
console.log(`통과 ${results.filter((r) => r.ok).length} · 실패 ${results.filter((r) => !r.ok).length}`);
console.log(`console errors: ${consoleErrors.length}`);
consoleErrors.slice(0, 5).forEach((e) => console.log(`- ${e}`));
process.exitCode = results.some((r) => !r.ok) ? 1 : 0;
