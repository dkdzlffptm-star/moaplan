/**
 * 실서버 라이브 E2E: 공유 링크 → 타인 수락 → 내 일정 반영 → 약속 라이브 실시간 동기화
 *
 * 두 개의 독립 브라우저 컨텍스트(사용자 A 주최자 / 사용자 B 참여자)로 실제 라이브 서버를 상대한다.
 *   실행: npm run verify:share
 *   다른 주소: VERIFY_BASE=http://127.0.0.1:4173 npm run verify:share
 *
 * 확인 순서
 *  1) A: 게스트 로그인 → 첫 화면 기본 샘플 일정 2개(시드) 확인
 *  2) A: 일정 열기 → 공유 시트에서 초대 링크 추출
 *  3) B(별도 컨텍스트): 링크 열기 → 로그인 → "일정 수락(참여하기)" → 일정 화면 진입
 *  4) B: '내 일정' 목록에 그 일정이 추가됨
 *  5) A: 참여자 목록(약속 라이브)에 B 표시
 *  6) B 상태 변경 → A 화면에 실시간 반영 / A 상태 변경 → B 화면에 실시간 반영
 *  7) A 장소 추가 → B 화면에 실시간 반영
 *  8) 공개 코스(탐색) 12종 노출
 */
import { chromium } from 'playwright';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';

const BASE = (process.env.VERIFY_BASE || 'https://dkdzlffptm-star.github.io/moaplan').replace(/\/$/, '');
const ROOT = process.cwd();
const results = [];
const consoleErrors = [];

const record = (step, ok, detail = '') => {
  results.push({ step, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${step}${detail ? ` — ${detail}` : ''}`);
};

const launchOptions = { args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] };
if (process.env.CHROME_PATH) launchOptions.executablePath = process.env.CHROME_PATH;

const browser = await chromium.launch(launchOptions);
const newContext = async () => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
  });
  context.on('page', (p) => {
    p.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(`[console] ${msg.text()}`);
    });
    p.on('pageerror', (err) => consoleErrors.push(`[pageerror] ${String(err)}`));
  });
  return context;
};

const shot = async (page, name) => {
  try {
    // 로그인 화면의 무한 애니메이션(로고 팝·펄스)이 캡처를 막지 않게 잠시 꺼 둔다.
    await page.addStyleTag({ content: '*{animation:none!important;transition:none!important}' }).catch(() => undefined);
    await page.screenshot({ path: path.join(ROOT, `live_share_${name}.png`), timeout: 15000 });
  } catch (error) {
    console.warn(`(screenshot skipped: ${name} · ${error instanceof Error ? error.message.split('\n')[0] : error})`);
  }
};

const waitText = async (page, text, timeout = 15000) => {
  await page.getByText(text, { exact: false }).first().waitFor({ timeout });
};

const guestChipText = async (page) => {
  const chip = page.getByTestId('live-guest-chip').first();
  await chip.waitFor({ timeout: 8000 });
  return (await chip.innerText()).replace(/\s+/g, ' ').trim();
};

/** 약속 라이브 지인 칩이 특정 상태 문구로 바뀔 때까지 (새로고침 없이) 기다린다. */
const waitChipStatus = async (page, keyword, timeout = 12000) => {
  const deadline = Date.now() + timeout;
  let last = '';
  while (Date.now() < deadline) {
    last = await guestChipText(page).catch(() => '');
    if (last.includes(keyword)) return last;
    await page.waitForTimeout(400);
  }
  return last;
};

try {
  // ── 사용자 A ─────────────────────────────────────────────
  const ctxA = await newContext();
  const pageA = await ctxA.newPage();
  await pageA.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await pageA.getByRole('heading', { name: '모아플랜' }).first().waitFor({ timeout: 20000 });

  const googleBadge = await pageA
    .locator('button', { hasText: 'Google' })
    .first()
    .innerText()
    .catch(() => '');
  record(
    'Google 로그인 버튼 활성화(출시 예정 배지 없음)',
    googleBadge.includes('Google') && !googleBadge.includes('출시 예정'),
    `버튼 문구: ${googleBadge.replace(/\s+/g, ' ').trim()}`,
  );
  await shot(pageA, 'a_login');

  // Google 로그인 버튼이 실제 Google OAuth 화면으로 이동하는지 (별도 컨텍스트)
  const ctxG = await newContext();
  const pageG = await ctxG.newPage();
  await pageG.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await pageG.getByRole('button', { name: /Google/ }).first().waitFor({ timeout: 20000 });
  await pageG.waitForTimeout(1500);
  await pageG.getByRole('button', { name: /Google/ }).first().click();
  let wentGoogle = await pageG
    .waitForURL(/accounts\.google\.com/, { timeout: 20000 })
    .then(() => true)
    .catch(() => false);
  if (!wentGoogle) {
    // 첫 클릭이 앱 초기화와 겹쳐 무시될 수 있다 — 한 번만 더 시도한다.
    await pageG.getByRole('button', { name: /Google/ }).first().click().catch(() => undefined);
    wentGoogle = await pageG
      .waitForURL(/accounts\.google\.com/, { timeout: 20000 })
      .then(() => true)
      .catch(() => false);
  }
  const oauthUrl = pageG.url();
  const redirectedToGoogle =
    wentGoogle &&
    oauthUrl.includes('accounts.google.com') &&
    oauthUrl.includes('client_id=183058174665-') &&
    oauthUrl.toLowerCase().includes('bjoecnlkgytzybbjbfaj.supabase.co%2fauth%2fv1%2fcallback');
  record(
    'Google 로그인 → 실제 OAuth 화면 리디렉션',
    redirectedToGoogle,
    oauthUrl.slice(0, 140),
  );
  await shot(pageG, 'google_oauth');
  await ctxG.close();

  await pageA.getByRole('button', { name: /로그인 없이 둘러보기/ }).click();
  await waitText(pageA, 'AI 10초 코스 생성', 25000);

  // 1) 첫 화면 기본 샘플 시드
  const seongsuShown = await pageA
    .getByText('성수동 실내 데이트 5시간', { exact: false })
    .first()
    .waitFor({ timeout: 25000 })
    .then(() => true)
    .catch(() => false);
  const osakaShown = (await pageA.getByText('오사카 2박 3일 먹방 여행', { exact: false }).count()) > 0;
  record('신규 사용자 첫 화면 · 기본 샘플 일정 2개 자동 생성', seongsuShown && osakaShown, `성수동 ${seongsuShown} / 오사카 ${osakaShown}`);
  await shot(pageA, 'a_home_seed');

  // 2) 일정 열기 → 공유 링크
  await pageA.getByText('오사카 2박 3일 먹방 여행', { exact: false }).first().click();
  await pageA.waitForURL(/#\/plan\//, { timeout: 15000 });
  await pageA.waitForTimeout(1200);
  const planUrlA = pageA.url();
  const planId = planUrlA.split('#/plan/')[1]?.split(/[/?#]/)[0] ?? '';

  await pageA.locator('button', { hasText: '공유' }).first().click();
  const link = (await pageA.getByTestId('share-link-text').innerText({ timeout: 10000 })).trim();
  record('A · 공유 링크 생성', /#\/s\//.test(link), link);
  await shot(pageA, 'a_share_sheet');
  await pageA.keyboard.press('Escape');
  await pageA.waitForTimeout(500);

  // ── 사용자 B (독립 컨텍스트) ─────────────────────────────
  const ctxB = await newContext();
  const pageB = await ctxB.newPage();
  await pageB.goto(link, { waitUntil: 'domcontentloaded' });
  await waitText(pageB, '오사카 2박 3일 먹방 여행', 20000);
  const acceptCta = pageB.getByTestId('share-accept-cta');
  const ctaText = (await acceptCta.innerText()).replace(/\s+/g, ' ').trim();
  record('B · 공유 링크로 일정 미리보기 열림', ctaText.length > 0, `CTA: ${ctaText}`);
  await shot(pageB, 'b_share_preview');

  // 로그인하고 수락 → 로그인 화면 → 둘러보기(익명) → 공유 화면으로 복귀
  await acceptCta.click();
  await pageB.waitForURL(/#\/login/, { timeout: 15000 });
  await pageB.getByRole('heading', { name: '모아플랜' }).first().waitFor({ timeout: 15000 });
  await pageB.getByRole('button', { name: /로그인 없이 둘러보기/ }).click();
  await pageB.waitForURL(/#\/s\//, { timeout: 25000 });
  await pageB.getByTestId('share-accept-cta').waitFor({ timeout: 20000 });
  await pageB.waitForTimeout(1200);
  const acceptText = (await pageB.getByTestId('share-accept-cta').innerText()).replace(/\s+/g, ' ').trim();
  record('B · 로그인 후 공유 화면 복귀 · 수락 버튼 노출', acceptText.includes('수락'), acceptText);
  await shot(pageB, 'b_after_login');

  // 3) 일정 수락
  await pageB.getByTestId('share-accept-cta').click();
  await pageB.waitForURL(/#\/plan\//, { timeout: 20000 });
  await pageB.waitForTimeout(1500);
  const planIdB = pageB.url().split('#/plan/')[1]?.split(/[/?#]/)[0] ?? '';
  record('B · 일정 수락 후 일정 화면 진입', planIdB === planId, `plan ${planIdB}`);
  await waitText(pageB, '구로몬 시장 먹거리 투어', 15000);
  record('B · 수락한 일정의 장소가 그대로 보임', true);
  await shot(pageB, 'b_plan_accepted');

  // 4) B 내 일정 목록 반영
  await pageB.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
  await waitText(pageB, '오사카 2박 3일 먹방 여행', 25000);
  const bHome = await pageB.locator('body').innerText();
  record("B · '내 일정' 목록에 추가됨", bHome.includes('오사카 2박 3일 먹방 여행'));
  await shot(pageB, 'b_home_with_shared_plan');

  // B 가 다시 일정으로 (실시간 확인용)
  await pageB.getByText('오사카 2박 3일 먹방 여행', { exact: false }).first().click();
  await pageB.waitForURL(/#\/plan\//, { timeout: 15000 });
  await pageB.waitForTimeout(1500);
  const chipB = await guestChipText(pageB);
  const guestName = chipB.split(':')[0].trim();
  record('B · 약속 라이브 참여자 칩 표시', Boolean(guestName), chipB);

  // 5) A 화면에 B 참여자 표시 (새로고침 후 실제 서버 상태)
  await pageA.reload({ waitUntil: 'domcontentloaded' });
  await pageA.waitForTimeout(2500);
  const guestTextA = await pageA.getByTestId('live-guests').innerText().catch(() => '');
  record('A · 참여자 목록에 B 표시', guestTextA.includes(guestName), guestTextA.replace(/\s+/g, ' ').trim());
  await shot(pageA, 'a_live_with_guest');

  // 6-1) B 상태 변경 → A 실시간 반영 (새로고침 없이)
  await pageB.getByTestId('live-guest-chip').first().click();
  const afterB = await waitChipStatus(pageA, '이동 중', 15000);
  record('B → A 약속 라이브 실시간 동기화', afterB.includes('이동 중'), afterB);
  await shot(pageA, 'a_realtime_from_b');

  // 6-2) A 상태 변경 → B 실시간 반영
  await pageA.getByTestId('live-guest-chip').first().click();
  const afterA = await waitChipStatus(pageB, '도착', 15000);
  record('A → B 약속 라이브 실시간 동기화', afterA.includes('도착'), afterA);
  await shot(pageB, 'b_realtime_from_a');

  // 7) A 장소 추가 → B 실시간 반영
  await pageA.getByRole('button', { name: '장소 추가' }).first().click();
  const searchInput = pageA.getByPlaceholder('장소명, 지역으로 검색 (예: 성수 카페)');
  await searchInput.fill('실시간 확인 장소');
  await pageA.getByText('내 장소로 직접 입력', { exact: false }).first().click();
  await pageA.getByRole('button', { name: /이 장소 추가/ }).click();
  await pageA.waitForTimeout(1500);
  const itemSeen = await pageB
    .getByText('실시간 확인 장소', { exact: false })
    .first()
    .waitFor({ timeout: 15000 })
    .then(() => true)
    .catch(() => false);
  record('A 장소 추가 → B 화면 실시간 반영', itemSeen);
  await shot(pageB, 'b_realtime_item');

  // 8) 공개 코스(탐색) 12종
  await pageA.goto(`${BASE}/#/explore`, { waitUntil: 'domcontentloaded' });
  await pageA.waitForTimeout(3000);
  const cards = await pageA.locator('body').innerText();
  const templateNames = [
    '비 오는 날 성수동 실내 데이트',
    '부산 해운대·광안리',
    '도쿄 시부야',
    '강릉 커피거리',
    '경주 불국사',
    '제주 서쪽',
    '오사카 미식',
    '다낭·호이안',
    '연남동 책바',
    '광장시장 먹거리',
    '양양 서피비치',
    '속초 설악산',
  ];
  const shown = templateNames.filter((name) => cards.includes(name)).length;
  record('탐색 · 공개 코스 12종 실서버 노출', shown >= 12, `${shown}/12`);
  await shot(pageA, 'a_explore_templates');

  await pageA.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
  await pageA.waitForTimeout(2500);
  const pageText = await pageA.locator('body').innerText();
  record('실서버 모드 표시(데모 아님)', pageText.includes('일정은 자동 저장돼요'), '');
} catch (error) {
  record('E2E 실행', false, error instanceof Error ? error.message : String(error));
} finally {
  const failed = results.filter((r) => !r.ok);
  const summary = {
    base: BASE,
    ranAt: new Date().toISOString(),
    passed: results.length - failed.length,
    failed: failed.length,
    results,
    consoleErrors: [...new Set(consoleErrors)].slice(0, 20),
  };
  await writeFile(path.join(ROOT, 'share-invite-verification.json'), JSON.stringify(summary, null, 2));
  console.log(`\n${summary.passed} passed / ${summary.failed} failed`);
  if (consoleErrors.length) console.log('console errors:', [...new Set(consoleErrors)].slice(0, 10));
  await browser.close();
  process.exit(failed.length === 0 ? 0 : 1);
}
