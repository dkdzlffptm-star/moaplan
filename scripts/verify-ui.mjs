import { preview } from 'vite';
import { chromium } from 'playwright';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';

const ROOT = process.cwd();
const BASE = 'http://127.0.0.1:4173';
const SHOT = (name) => path.join(ROOT, `preview_${name}.png`);
const results = [];
const consoleErrors = [];
const pageErrors = [];
const failedRequests = [];

function record(step, ok, detail = '') {
  results.push({ step, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${step}${detail ? ` — ${detail}` : ''}`);
}

// 4173 포트에 이미 preview 서버가 떠 있으면 그것을 그대로 사용한다.
let server = null;
const inUse = await fetch('http://127.0.0.1:4173/').then(() => true).catch(() => false);
if (!inUse) {
  server = await preview({
    root: ROOT,
    preview: { host: '127.0.0.1', port: 4173, strictPort: true },
    logLevel: 'warn',
  });
}

const launchOptions = {
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'],
};
// 기본은 Playwright가 설치한 Chromium을 사용한다. 다른 브라우저를 쓰려면 CHROME_PATH 지정.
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

// v20: 첫 방문 가이드가 클릭을 가리지 않도록 '이미 쓰던 사용자'로 실행한다.
await context.addInitScript(() => {
  try { window.localStorage.setItem('moaplan:tour:optout', '1');
    // v23.25: 협업 첫 동작에서 뜨는 닉네임 한 칸 시트는 별도 v2325 검사에서 본다 — 자동화는 건너뛴 상태로.
    window.localStorage.setItem('moaplan.profile.skip', '1');
    // v23.49: 게스트 저장·백업 1회 안내가 공유 시트 앞을 가리지 않도록 '이미 본' 상태로 실행한다(별도 v2349 검사가 이 안내를 본다).
    window.localStorage.setItem('moaplan.guestSaveNudge.v1', 'done'); } catch { /* ignore */ }
});
const page = await context.newPage();
page.on('console', (msg) => {
  if (msg.type() === 'error') consoleErrors.push(msg.text());
});
page.on('pageerror', (err) => pageErrors.push(String(err)));
page.on('requestfailed', (req) => {
  const reason = req.failure()?.errorText ?? '';
  // 지도 타일은 화면을 넘길 때 Leaflet 이 img 를 치우며 취소되는 것이 정상이다(ERR_ABORTED) — 실패로 세지 않는다.
  if (req.resourceType() === 'image' && reason.includes('ERR_ABORTED')) return;
  failedRequests.push(`${req.method()} ${req.url()} — ${reason}`);
});

async function settle(ms = 320) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(ms);
}

async function shot(name, waitToast = false) {
  if (waitToast) await page.waitForTimeout(2900);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(350);
  await page.screenshot({ path: SHOT(name) });
}

async function closeSheet() {
  const close = page.locator('button[aria-label="닫기"]').last();
  if (await close.count()) await close.click();
  else await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
}


let guestSeq = 0;
/** v22: 새 게스트는 첫 진입에서 닉네임·@아이디를 정해야 홈이 열린다. */
async function guestSignIn() {
  await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).click();
  const deadline = Date.now() + 35000;
  while (Date.now() < deadline) {
    if (await page.getByTestId('profile-name').count()) {
      guestSeq += 1;
      const suffix = `${Date.now().toString().slice(-4)}${guestSeq}`;
      await page.getByTestId('profile-name').fill(`검증${suffix}`);
      await page.getByTestId('profile-handle').fill(`ui${suffix}`);
      await page.waitForTimeout(1700);
      await page.getByTestId('profile-save').click().catch(() => undefined);
      await page.waitForTimeout(2800);
      return;
    }
    if (await page.getByTestId('home-new-plan').count()) return;
    await page.waitForTimeout(800);
  }
}

try {
  // 1) 로그인 화면
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: '모아플랜' }).first().waitFor({ timeout: 10000 });
  await shot('login');
  record('로그인 화면 렌더링', true);

  // 2) 둘러보기
  await guestSignIn();
  await page.getByText('AI 10초 코스').first().waitFor({ timeout: 10000 });
  await shot('home', true);
  const sampleCards = await page.locator('h3').allTextContents();
  record('홈 화면·샘플 일정 렌더링', sampleCards.length >= 2, `카드 ${sampleCards.length}개: ${sampleCards.join(' / ')}`);

  // 3) AI 모달 (한 줄 요청)
  await page.getByRole('button', { name: /AI 10초 코스/ }).first().click();
  await page.getByRole('dialog').waitFor({ timeout: 5000 });
  await page.locator('textarea').first().fill('오사카 2박 3일 먹방 & 감성 여행, 유니버설은 둘째 날');
  await shot('ai');
  await page.getByRole('button', { name: /코스 만들기/ }).click();
  await page.getByText('AI가 만든 코스').waitFor({ timeout: 20000 });
  await shot('ai_result');
  const generatedDays = await page.locator('text=/DAY \\d/').count();
  record('AI 코스 생성 결과', generatedDays >= 2, `Day 섹션 ${generatedDays}개`);

  // 3-1) 카톡 붙여넣기 모드
  await page.getByRole('button', { name: /다시 만들기/ }).click();
  await page.getByRole('button', { name: '카톡·텍스트 붙여넣기' }).click();
  await page.getByRole('button', { name: '예시 붙여넣기' }).click();
  await page.waitForTimeout(700);
  await shot('ai_chat');
  await page.getByRole('button', { name: /코스 만들기/ }).click();
  await page.getByText('AI가 만든 코스').waitFor({ timeout: 40000 });
  const chatItems = await page.locator('text=/DAY \\d/').count();
  record('카톡 붙여넣기 → 일정 생성', chatItems >= 2, `Day 섹션 ${chatItems}개`);
  await closeSheet();

  // 4) 샘플 오사카 일정 열기 (N빵·공유 검증용)
  await page.getByRole('button', { name: /오사카 2박 3일 먹방/ }).first().click();
  await page.getByText('Day 1').first().waitFor({ timeout: 10000 });
  await shot('timeline');
  record('타임라인 화면 렌더링', true);

  // 5) 여행 모드 끄기/켜기
  const travelSwitch = page.getByRole('switch', { name: '여행 모드' });
  await travelSwitch.click();
  await page.waitForTimeout(400);
  const barGone = await page.getByText(/1 JPY =/).count();
  await travelSwitch.click();
  await page.waitForTimeout(400);
  record('여행 모드 토글', barGone === 0, 'OFF 시 환율 바 숨김');

  // 6) Day 2 탭
  await page.getByRole('button', { name: /Day 2/ }).first().click();
  await page.waitForTimeout(350);
  await shot('timeline_day2');
  record('일자 탭 전환', true);

  // 7) 드래그로 순서 변경 (Day 1 첫 카드 → 세 번째 카드) — v23.25: 편집 모드에서만 핸들이 나온다
  try {
    await page.getByRole('button', { name: /Day 1/ }).first().click();
    await page.waitForTimeout(350);
    await page.getByTestId('timeline-edit-toggle').click();
    await page.waitForTimeout(350);
    const before = await page.locator('span.tabular-nums').allTextContents();
    const handles = page.locator('button[aria-label$="순서 변경 핸들"]');
    await handles.nth(0).scrollIntoViewIfNeeded();
    await page.waitForTimeout(250);
    const firstHandle = await handles.nth(0).boundingBox();
    const cardBox = await page.locator('div[data-item-id]').nth(1).boundingBox();
    if (firstHandle && cardBox && before.length >= 3) {
      await page.mouse.move(firstHandle.x + firstHandle.width / 2, firstHandle.y + firstHandle.height / 2);
      await page.mouse.down();
      await page.waitForTimeout(150);
      await page.mouse.move(cardBox.x + cardBox.width / 2, cardBox.y + cardBox.height / 2, { steps: 22 });
      await page.waitForTimeout(200);
      await page.mouse.up();
      await page.waitForTimeout(600);
      const after = await page.locator('span.tabular-nums').allTextContents();
      await shot('timeline_after_drag');
      record('드래그 핸들로 순서 변경', JSON.stringify(before) !== JSON.stringify(after), `${before.slice(0, 5).join(',')} → ${after.slice(0, 5).join(',')}`);
    } else {
      record('드래그 핸들로 순서 변경', false, '핸들/카드 좌표를 찾지 못함');
    }
  } catch (error) {
    record('드래그 핸들로 순서 변경', false, String(error).slice(0, 140));
  }

  // 8) 장소 추가 시트 + 자유 핀 등록
  try {
    await page.getByRole('button', { name: /장소 추가/ }).first().click();
    // 해외 일정은 '현지 장소·주소 검색'으로 문구가 바뀐다(v22.9) — 시트의 첫 검색칸을 쓴다.
    await page.getByRole('dialog').last().locator('input.input').first().fill('성수');
    await page.waitForTimeout(250);
    await shot('place_search');
    await page.getByRole('button', { name: /내 장소로 직접 입력/ }).click();
    await page.getByLabel('장소명').fill('검증용 자유 핀');
    await page.getByLabel('시간', { exact: true }).fill('21:30');
    await shot('place_form');
    await page.getByRole('button', { name: '이 장소 추가' }).click();
    await page.getByText('검증용 자유 핀').first().waitFor({ timeout: 6000 });
    record('장소 검색·자유 핀 등록', true);
  } catch (error) {
    await shot('v2325_fail_place').catch(() => undefined);
    record('장소 검색·자유 핀 등록', false, String(error).slice(0, 160));
  }

  // 9) 체크리스트
  await page.getByRole('button', { name: /준비물/ }).last().click();
  await page.getByText(/완료/).first().waitFor({ timeout: 8000 });
  await shot('checklist', true);
  record('체크리스트 탭', true);

  // 10) N빵 정산
  await page.getByRole('button', { name: /N빵 정산/ }).last().click();
  await page.getByText('최소 이체로 정산').waitFor({ timeout: 5000 });
  await page.waitForTimeout(400);
  await shot('split', true);
  const transferRows = await page.locator('div.divide-y > div').count();
  const evenText = await page.getByText(/서로 낼 돈이 같아서|미정산이 없어요|아직 지출이 없어요/).count();
  record('N빵 정산 계산 표시', transferRows > 0 || evenText > 0, `이체 표시 ${transferRows}건 · 정산 완료/균등 ${evenText}`);

  // 10-1) 지출 추가
  await page.getByRole('button', { name: /지출 추가/ }).last().click();
  await page.getByRole('dialog').waitFor({ timeout: 4000 });
  await page.getByLabel('항목명').fill('검증용 카페');
  await page.locator('#exp-amount').fill('40000');
  await shot('split_add_expense');
  await page.getByRole('button', { name: /저장하고 정산하기/ }).click();
  await page.getByText('검증용 카페').first().waitFor({ timeout: 6000 });
  record('지출 추가·재정산', true);

  // 11) 공유 시트
  await page.getByRole('button', { name: /공유/ }).first().click();
  await page.getByText('일정 공유').waitFor({ timeout: 4000 });
  await shot('share_sheet');
  const shareUrlText = await page.getByText(/\/s\//).first().textContent();
  record('공유 링크 시트', Boolean(shareUrlText?.includes('/s/')), shareUrlText ?? '');
  await closeSheet();

  // 12) 공유 웹 뷰 (/s/:slug) — v22부터 슬러그가 매일 새로 만들어지므로 방금 복사한 링크로 연다.
  const shareLink = (shareUrlText ?? '').trim();
  await page.goto(shareLink || `${BASE}/#/s/osaka-2n3d`, { waitUntil: 'networkidle' });
  await page.getByText('공유된 일정').waitFor({ timeout: 25000 });
  await page.getByRole('button', { name: /좋아요/ }).first().click();
  await page.waitForTimeout(350);
  await shot('share');
  record('공유 웹 뷰·좋아요', true);

  // 13) 마이페이지
  await page.goto(`${BASE}/me`, { waitUntil: 'networkidle' });
  await page.getByText('마이페이지').waitFor({ timeout: 8000 });
  await shot('settings');
  record('마이페이지 렌더링', true);

  // 14) PRO 요금제
  await page.getByRole('button', { name: /모아플랜 팀 패스|모아플랜 TEAM PASS|모아플랜 PRO/ }).first().click();
  await page.getByText('MOAPLAN TEAM PASS').waitFor({ timeout: 4000 });
  await shot('pro');
  record('PRO 요금제 모달', true);
  await closeSheet();

  // 15) 개인정보처리방침
  await page.getByRole('button', { name: /개인정보처리방침/ }).first().click();
  await page.getByText('최종 업데이트').waitFor({ timeout: 4000 });
  await shot('legal_privacy');
  record('개인정보처리방침 모달', true);
  await page.getByRole('button', { name: '확인했습니다' }).click();

  // 16) 게스트 데이터·임시 계정 삭제 2단계 확인 (v23.161 ① — 게스트는 회원이 아니라 '회원 탈퇴' 대신 게스트 문구)
  await page.getByRole('button', { name: /게스트 데이터·임시 계정 삭제/ }).click();
  await page.getByText('게스트 데이터 삭제 전 확인해 주세요').waitFor({ timeout: 4000 });
  await shot('delete_step1');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: '계속' }).click();
  await page.getByPlaceholder('삭제').fill('삭제');
  await shot('delete_step2');
  record('게스트 데이터·임시 계정 삭제 2단계 확인 모달', true);
  await page.getByRole('button', { name: '게스트 데이터 영구 삭제', exact: true }).click();
  await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).waitFor({ timeout: 10000 });
  record('게스트 데이터 삭제 후 로그인 화면 복귀', true);

  // 17) 새 일정 직접 만들기
  await guestSignIn();
  await page.getByText('AI 10초 코스').first().waitFor({ timeout: 10000 });
  await page.getByRole('button', { name: /새 일정/ }).first().click();
  await page.getByRole('button', { name: /직접 만들기/ }).click();
  await page.getByLabel('제목').fill('검증용 새 일정');
  await page.getByRole('button', { name: '일정 만들기' }).click();
  await page.getByText('Day 1').first().waitFor({ timeout: 10000 });
  await shot('new_plan');
  const newTitle = await page.locator('h1').first().textContent();
  record('새 일정 생성 → 타임라인', newTitle?.includes('검증용 새 일정') ?? false, newTitle ?? '');

  // 18) 새로고침 후 데이터 유지 (localStorage)
  await page.reload({ waitUntil: 'networkidle' });
  await page.getByText('Day 1').first().waitFor({ timeout: 10000 });
  const persisted = await page.getByText('검증용 새 일정').count();
  record('새로고침 후 일정 유지', persisted > 0, 'localStorage 복원');

  // 19) 공개 법률 문서 페이지 (Play Console 제출용 URL)
  await page.goto(`${BASE}/privacy`, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: '개인정보처리방침' }).first().waitFor({ timeout: 8000 });
  await shot('legal_page');
  record('공개 개인정보처리방침 페이지', true, `${BASE}/privacy`);

  // 20) 계정 삭제 안내 페이지 (Play Console 계정 삭제 URL)
  await page.goto(`${BASE}/account-deletion`, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: '모아플랜 계정 삭제 안내' }).waitFor({ timeout: 8000 });
  await shot('account_deletion');
  record('공개 계정 삭제 안내 페이지', true, `${BASE}/account-deletion`);


  // 21) v2 신규 기능 — 깨끗한 시드에서 홈·공동보관함·코스퍼가기·일정 상세
  await page.evaluate(() => localStorage.clear());
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await guestSignIn();
  await page.getByText('AI 10초 코스').first().waitFor({ timeout: 10000 });
  await shot('v2_home', true);
  record(
    'v2 홈: AI 코스 타일·하단 4탭',
    (await page.getByTestId('home-quick-ai').count()) > 0 &&
      (await page.getByTestId('home-quick-stash').count()) === 0 &&
      (await page.getByRole('button', { name: /공동보관함/ }).count()) > 0,
  );

  await page.getByRole('button', { name: /공동보관함/ }).first().click();
  await page.getByText('공동 장소 보관함').waitFor({ timeout: 8000 });
  await shot('v2_stash');
  record('공동 보관함 화면', (await page.getByText('공동 장소 보관함').count()) > 0 && (await page.getByTestId('stash-add-open').count()) === 1);

  // v21.4 — '장소 담기' 시트에서 이름만 적고 1탭으로 담는다(폼 없이).
  await page.getByRole('button', { name: /장소 담기/ }).first().click();
  await page.getByTestId('stash-add-search').fill('검증용 성수 브런치');
  await page.getByTestId('stash-add-direct').click();
  await page.waitForTimeout(900);
  await page.getByTestId('stash-add-done').click();
  await page.getByText('검증용 성수 브런치').first().waitFor({ timeout: 8000 });
  record('던져두기 저장', true);

  await page.getByLabel('검증용 성수 브런치 선택').click();
  await page.getByRole('button', { name: /선택한 곳으로 코스 만들기/ }).click();
  await page.getByText('Day 1').first().waitFor({ timeout: 10000 });
  await page.waitForTimeout(400);
  const stashPlanItems = await page.getByText('검증용 성수 브런치').count();
  record('찜한 장소로 코스 생성', stashPlanItems > 0, `장소 ${stashPlanItems}건 표시`);

  await page.goto(`${BASE}/explore`, { waitUntil: 'networkidle' });
  await page.getByText('공개 코스 템플릿 퍼가기').waitFor({ timeout: 8000 });
  await page.waitForTimeout(500);
  await shot('v2_explore');
  await page.getByRole('button', { name: /내 일정으로 퍼가기/ }).first().click();
  await page.getByText('Day 1').first().waitFor({ timeout: 10000 });
  await page.waitForTimeout(500);
  const clonedTitle = await page.locator('h1').first().textContent();
  record('공개 코스 퍼가기', Boolean(clonedTitle?.includes('퍼옴')), clonedTitle ?? '');

  // 오사카 샘플 일정 상세
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  /* v23.99 — 내 일정이 생기면 예시 일정은 기본 접힘이라, 예시 일정을 열기 전에 펼친다. */
  if ((await page.locator('[data-testid="home-example-group"][data-open="0"]').count()) > 0) {
    await page.getByTestId('home-example-toggle').click().catch(() => undefined);
    await page.waitForTimeout(450);
  }
  await page.getByRole('button', { name: /오사카 2박 3일 먹방/ }).first().click();
  await page.getByText('Day 1').first().waitFor({ timeout: 10000 });
  await page.waitForTimeout(600);
  await shot('v2_detail');
  record('항공편 번호 카드', (await page.getByText('KE723').count()) > 0);
  record('고정 공용 정보 카드', (await page.getByText('숙소 비번').count()) > 0);
  record('후보 장소 투표 보드', (await page.getByText(/Day 1 저녁 어디 갈까요/).count()) > 0);
  record('동선 지도·구간 거리', (await page.getByText(/동선 지도/).count()) > 0 && (await page.getByText(/총 \d/).count()) > 0);
  record('휴무일 자동 경고', (await page.getByText(/휴무 주의/).count()) > 0, '샘플 성수·오사카 일정');
  await page.getByRole('button', { name: '접기', exact: true }).first().click().catch(() => undefined);
  await page.waitForTimeout(300);

  // 순서·편집(구 '일괄 순서 변경', v23.22 개명) — 당일 2개 묶음 이동
  await page.getByRole('button', { name: /순서·편집|일괄 순서 변경/ }).first().click();
  await page.getByText(/대규모 일정 순서 변경|순서·일자 한번에 정리/).waitFor({ timeout: 5000 });
  const dayChecks = page.locator('input[type="checkbox"][aria-label$="선택"]');
  await dayChecks.nth(0).check();
  await dayChecks.nth(1).check();
  await page.getByRole('button', { name: '묶음 ↓' }).click();
  await page.getByText(/한 칸 아래로/).first().waitFor({ timeout: 6000 });
  await shot('v2_bulk');
  record('당일 묶음 순서 변경', true);
  await closeSheet();

  // 항공편 번호 조회·카드 추가
  await page.getByRole('button', { name: /편명 번호로 추가/ }).first().click();
  await page.getByText('항공편 번호 조회 · 카드 추가').waitFor({ timeout: 5000 });
  await page.getByRole('button', { name: 'OZ112' }).click();
  await page.getByRole('button', { name: /항공편 번호 카드 등록/ }).click();
  await page.getByText('OZ112').first().waitFor({ timeout: 6000 });
  await shot('v2_flight');
  record('항공편 번호 자동완성·추가', (await page.getByText('아시아나항공').count()) > 0);

  // v23.25: 포토북 탭은 화면에서 뺐다 — 탭 구성이 일정·준비물·N빵 정산 셋뿐인지 확인한다.
  const subtabLabels = await page.locator('[data-testid^="plan-subtab-"]').allInnerTexts();
  record(
    'v23.25 일정 탭 3개(포토북 없음)',
    subtabLabels.length === 3 && !subtabLabels.some((t) => /포토북/.test(t)),
    subtabLabels.join(' / '),
  );

  // N빵 정산: 예산 대시보드 + 영수증 스캔
  await page.getByRole('button', { name: /N빵 정산/ }).last().click();
  await page.getByText('총 예산 대비 지출 현황').waitFor({ timeout: 5000 });
  await page.waitForTimeout(400);
  await shot('v2_split_budget');
  record('예산 대비 지출 대시보드', (await page.getByText(/목표 .*원/).count()) > 0);
  await page.getByRole('button', { name: /영수증 1초 스캔/ }).click();
  await page.getByRole('button', { name: /샘플 영수증/ }).click();
  await page.waitForTimeout(400);
  await page.getByRole('button', { name: /N빵 정산에 바로 반영/ }).click();
  await page.getByText('도톤보리 야키니쿠 저녁').first().waitFor({ timeout: 6000 });
  record('영수증 1초 스캔 → 정산 반영', true);

  // 한 장 요약 일정표 (PDF)
  await page.getByRole('button', { name: /PDF/ }).first().click();
  await page.getByText('한 장 요약 일정표').waitFor({ timeout: 5000 });
  await page.waitForTimeout(300);
  await shot('v2_pdf');
  record('요약 일정표 인쇄·PDF', (await page.getByText(/모아플랜 \(MoaPlan\) 요약 일정표/).count()) > 0);
  await closeSheet();

  // 팀 패스 페이월 (마이 → 데모 체험 켜기)
  await page.goto(`${BASE}/me`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: /모아플랜 팀 패스|모아플랜 TEAM PASS|모아플랜 PRO/ }).first().click();
  await page.getByText('MOAPLAN TEAM PASS').waitFor({ timeout: 5000 });
  await shot('v2_pro');
  await page.getByTestId('pro-trial-start').click();
  await page.waitForTimeout(500);
  record('팀 패스 페이월·데모 체험', /켰어요|까지|남음/.test((await page.locator('body').innerText()).replace(/\s+/g, ' ')));
  // 공유·공개 발행은 일정 화면에서 이어진다 — 오사카 일정으로 돌아간다.
  await page.goto(`${BASE}/#/plan/plan_osaka`, { waitUntil: 'networkidle' });
  await page.getByText('Day 1').first().waitFor({ timeout: 10000 });
  await page.waitForTimeout(700);

  // 공개 템플릿 발행
  await page.getByRole('button', { name: /공유/ }).first().click();
  await page.getByText('일정 공유').waitFor({ timeout: 5000 });
  await page.getByTestId('share-scope-toggle').click();
  await page.waitForTimeout(400);
  await page.getByRole('button', { name: /공개 템플릿으로 발행/ }).click();
  await page.getByText('공개 발행 미리보기').waitFor({ timeout: 6000 });
  await page.getByTestId('publish-confirm').click();
  await page.waitForTimeout(600);
  record('공개 코스 템플릿 발행', true);
  await closeSheet();

  // 22) 데스크톱 중앙 정렬 (max-width 480px) — 깨끗한 시드 상태로 재시작
  await page.evaluate(() => localStorage.clear());
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await guestSignIn();
  await page.getByText('AI 10초 코스').first().waitFor({ timeout: 10000 });
  await page.waitForTimeout(2900);
  await page.waitForTimeout(400);
  await page.screenshot({ path: SHOT('desktop') });
  const shell = await page.evaluate(() => {
    const el = document.querySelector('.app-shell');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { left: Math.round(r.left), width: Math.round(r.width) };
  });
  record(
    '데스크톱 중앙 정렬',
    Boolean(shell && Math.abs(shell.width - 480) <= 1 && Math.abs((shell.left ?? 0) - (1440 - shell.width) / 2) <= 2),
    shell ? `left ${shell.left}px · width ${shell.width}px` : 'app-shell 없음',
  );
} catch (error) {
  record('검증 스크립트 실행', false, String(error).slice(0, 300));
} finally {
  await page.setViewportSize({ width: 390, height: 844 });
  await browser.close();
  if (server) await server.httpServer.close();
}

/* 구글맵 JS SDK 는 지도 컨테이너가 사라질 때 내부 IntersectionObserver 예외를 promise 로 던진다.
   우리 코드에는 IntersectionObserver 가 없고(지도 SDK 전용), 화면·동작에는 영향이 없다.
   데모 키 한도가 소진된 날에는 이 예외가 매 실행 1건씩 잡혀 모든 검사가 실패로 보이므로,
   **이 서명 하나만** '알려진 외부 잡음'으로 분리해 기록하고 나머지 오류는 그대로 실패로 둔다(v23.36). */
const isKnownMapSdkNoise = (text) => /Failed to execute 'observe' on 'IntersectionObserver'/.test(String(text));
const thirdPartyNoise = pageErrors.filter(isKnownMapSdkNoise);
const realPageErrors = pageErrors.filter((e) => !isKnownMapSdkNoise(e));

const summary = {
  ranAt: new Date().toISOString(),
  passed: results.filter((r) => r.ok).length,
  failed: results.filter((r) => !r.ok).length,
  consoleErrors,
  pageErrors: realPageErrors,
  thirdPartyNoise,
  failedRequests,
  results,
};
await writeFile(path.join(ROOT, 'verification.json'), JSON.stringify(summary, null, 2), 'utf8');
console.log('\n=== 요약 ===');
console.log(`통과 ${summary.passed} · 실패 ${summary.failed}`);
console.log('console errors:', consoleErrors.length, 'page errors:', realPageErrors.length, 'known map-sdk noise:', thirdPartyNoise.length, 'failed requests:', failedRequests.length);
if (consoleErrors.length) console.log(consoleErrors.slice(0, 5).join('\n'));
if (realPageErrors.length) console.log(realPageErrors.slice(0, 5).join('\n'));
if (thirdPartyNoise.length) console.log('(알려진 외부 잡음)', thirdPartyNoise[0]);
if (failedRequests.length) console.log(failedRequests.slice(0, 5).join('\n'));
process.exit(summary.failed > 0 || realPageErrors.length > 0 ? 1 : 0);
