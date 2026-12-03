/**
 * 실서버 라이브 E2E: 공유 링크 → 닉네임 1줄 참여 → 시점 확인 → 실시간 동기화 → 권한 경계 → 나가기
 *
 * 두 개의 독립 브라우저 컨텍스트(사용자 A 주최자 / 사용자 B 초대받은 지인)로 실제 라이브 서버를 상대한다.
 *   실행: npm run verify:share                 (라이브 https://dkdzlffptm-star.github.io/moaplan/)
 *   로컬: PREVIEW=1 npm run verify:share        (dist/ 를 4173 에서 띄워 같은 검증)
 *   다른 주소: VERIFY_BASE=http://127.0.0.1:4173 npm run verify:share
 *
 * 확인 순서 (제미나이 6차 QA P0/P1)
 *  1) A: Google 로그인 버튼이 실제 OAuth 로 이동
 *  2) A: 게스트 로그인 → 첫 화면 기본 샘플 일정 2개(시드)
 *  3) A: 390px/360px 에서 '여행 모드' 토글 잘림 없음 + 비어 있는 항공편·고정정보·투표가 1줄 칩
 *     → Day 1 타임라인 카드가 첫 화면에 보임
 *  4) A: 고정 공용 정보(숙소 비번)를 추가 → 공유 링크 추출
 *  5) B(비로그인): 미리보기에 숙소 비번 미노출 · 닉네임 1줄 → 바로 참여(익명 로그인 자동)
 *  6) B: 상단 '내 상태' = B 본인, 하단 '함께하는 멤버' = A (시점 정상) · 헤더 '공유받은 일정'
 *  7) B: 홈 '내 일정'에 '공유받음' 배지
 *  8) A: 참여자 목록에 B · 실시간: B 상태 → A 반영, A가 B 상태 변경 → B 반영
 *  9) 권한: B는 A가 만든 일정 삭제·제목 변경·A 멤버 삭제 불가(REST 0행) · 이 일정에서 나가기 가능
 * 10) B가 나가면 A 목록에서 사라짐
 * 11) 공개 코스(탐색) 12종 노출
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const ROOT = process.cwd();
const results = [];
const consoleErrors = [];

const record = (step, ok, detail = '') => {
  results.push({ step, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${step}${detail ? ` — ${detail}` : ''}`);
};

/** .env 의 공개 키(브라우저에 노출되는 publishable 키) — anon REST 검증용 */
async function readPublicEnv() {
  const raw = await readFile(path.join(ROOT, '.env'), 'utf8').catch(() => '');
  const env = {};
  for (const line of raw.split('\n')) {
    const match = line.match(/^([A-Z_]+)=(.*)$/);
    if (match) env[match[1]] = match[2].trim();
  }
  return { url: env.VITE_SUPABASE_URL ?? '', key: env.VITE_SUPABASE_ANON_KEY ?? '' };
}

let server = null;
let BASE = (process.env.VERIFY_BASE || '').replace(/\/$/, '');
if (!BASE && process.env.PREVIEW === '1') {
  BASE = 'http://127.0.0.1:4173';
  const inUse = await fetch(`${BASE}/`).then(() => true).catch(() => false);
  if (!inUse) {
    server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
  }
}
if (!BASE) BASE = 'https://dkdzlffptm-star.github.io/moaplan';

const launchOptions = { args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] };
if (process.env.CHROME_PATH) launchOptions.executablePath = process.env.CHROME_PATH;

const browser = await chromium.launch(launchOptions);
const newContext = async (viewport = { width: 390, height: 844 }) => {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
  });
  // v20: 첫 방문 가이드가 클릭을 가리지 않도록 '이미 쓰던 사용자'로 실행한다.
  await context.addInitScript(() => {
    try {
      window.localStorage.setItem('moaplan:tour:optout', '1');
    } catch {
      /* ignore */
    }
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
    await page.addStyleTag({ content: '*{animation:none!important;transition:none!important}' }).catch(() => undefined);
    await page.screenshot({ path: path.join(ROOT, `live_share_${name}.png`), timeout: 15000 });
  } catch (error) {
    console.warn(`(screenshot skipped: ${name} · ${error instanceof Error ? error.message.split('\n')[0] : error})`);
  }
};

const waitText = async (page, text, timeout = 15000) => {
  await page.getByText(text, { exact: false }).first().waitFor({ timeout });
};

const chipText = async (page, testId) => {
  const chip = page.getByTestId(testId).first();
  await chip.waitFor({ timeout: 8000 });
  return (await chip.innerText()).replace(/\s+/g, ' ').trim();
};

/** 특정 칩이 문구를 포함할 때까지 (새로고침 없이) 기다린다 — 실시간 반영 확인용 */
const waitChip = async (page, testId, keyword, timeout = 15000) => {
  const deadline = Date.now() + timeout;
  let last = '';
  while (Date.now() < deadline) {
    last = await chipText(page, testId).catch(() => '');
    if (last.includes(keyword)) return last;
    await page.waitForTimeout(400);
  }
  return last;
};

/** 브라우저 세션의 액세스 토큰(권한 경계 REST 검증용) */
const accessToken = async (page) => {
  return page.evaluate(() => {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (!key || !key.includes('auth-token')) continue;
      try {
        const value = JSON.parse(localStorage.getItem(key) ?? '{}');
        if (value.access_token) return value.access_token;
      } catch {
        /* 무시 */
      }
    }
    return '';
  });
};

/** 화면 배치 측정 — 토글 잘림·첫 화면 타임라인 노출 확인 */
const measurePlanScreen = async (page) => {
  return page.evaluate(() => {
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const sw = document.querySelector('[role="switch"][aria-label="여행 모드"]');
    const swRect = sw ? sw.getBoundingClientRect() : null;
    const cards = [...document.querySelectorAll('div[data-item-id]')];
    const firstCard = cards[0] ?? null;
    const cardRect = firstCard ? firstCard.getBoundingClientRect() : null;
    return {
      viewportWidth,
      viewportHeight,
      scrollWidth: document.documentElement.scrollWidth,
      switchLeft: swRect ? Math.round(swRect.left) : null,
      switchRight: swRect ? Math.round(swRect.right) : null,
      cardTop: cardRect ? Math.round(cardRect.top) : null,
      cardBottom: cardRect ? Math.round(cardRect.bottom) : null,
      cardCount: cards.length,
    };
  });
};

const env = await readPublicEnv();
/** 끝나고 테스트 계정을 지우기 위해 모아 두는 토큰 */
const cleanupTokens = [];

/** v9.4 — 서버 계정 모드에서는 로그인 직후 닉네임·@아이디를 먼저 정한다(첫 화면을 막는다). */
const completeProfileSetup = async (page, tag) => {
  const input = page.getByTestId('profile-name');
  const shown = await input.waitFor({ timeout: 8000 }).then(() => true).catch(() => false);
  if (!shown) return false;
  const suffix = String(Date.now()).slice(-6);
  await input.fill(`점검${tag}${suffix}`);
  await page.getByTestId('profile-handle').fill(`qa${tag.toLowerCase()}${suffix}`);
  await page.waitForTimeout(1100);
  await page.getByTestId('profile-save').click();
  await page.getByTestId('profile-name').waitFor({ state: 'detached', timeout: 20000 }).catch(() => undefined);
  await page.waitForTimeout(1300);
  return true;
};

try {
  // ── 사용자 A ─────────────────────────────────────────────
  const ctxA = await newContext();
  const pageA = await ctxA.newPage();
  await pageA.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await pageA.getByRole('heading', { name: '모아플랜' }).first().waitFor({ timeout: 25000 });

  const googleBadge = await pageA.locator('button', { hasText: 'Google' }).first().innerText().catch(() => '');
  record(
    'A · Google 로그인 버튼 활성화(출시 예정 배지 없음)',
    googleBadge.includes('Google') && !googleBadge.includes('출시 예정'),
    googleBadge.replace(/\s+/g, ' ').trim(),
  );
  await shot(pageA, 'a_login');

  // Google 로그인 버튼이 실제 Google OAuth 화면으로 이동하는지 (별도 컨텍스트)
  const ctxG = await newContext();
  const pageG = await ctxG.newPage();
  await pageG.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await pageG.getByRole('button', { name: /Google/ }).first().waitFor({ timeout: 25000 });
  await pageG.waitForTimeout(1500);
  await pageG.getByRole('button', { name: /Google/ }).first().click();
  let wentGoogle = await pageG.waitForURL(/accounts\.google\.com/, { timeout: 20000 }).then(() => true).catch(() => false);
  if (!wentGoogle) {
    await pageG.getByRole('button', { name: /Google/ }).first().click().catch(() => undefined);
    wentGoogle = await pageG.waitForURL(/accounts\.google\.com/, { timeout: 20000 }).then(() => true).catch(() => false);
  }
  const oauthUrl = pageG.url();
  const redirectedToGoogle =
    wentGoogle &&
    oauthUrl.includes('accounts.google.com') &&
    oauthUrl.includes('client_id=183058174665-') &&
    oauthUrl.toLowerCase().includes('bjoecnlkgytzybbjbfaj.supabase.co%2fauth%2fv1%2fcallback');
  record('A · Google 로그인 → 실제 OAuth 화면 리디렉션', redirectedToGoogle, oauthUrl.slice(0, 140));
  await shot(pageG, 'a_google_oauth');
  await ctxG.close();

  await pageA.getByRole('button', { name: /로그인 없이 둘러보기/ }).click();
  await waitText(pageA, 'AI 10초 코스 생성', 30000);
  // v9.4 — 첫 로그인에는 닉네임·@아이디 설정 모달이 먼저 뜬다.
  const aProfile = await completeProfileSetup(pageA, 'A');
  record('A · 첫 로그인 닉네임·@아이디 설정 완료', aProfile, '');
  await pageA.waitForTimeout(800);

  // 1) 첫 화면 기본 샘플 시드
  const seongsuShown = await pageA
    .getByText('성수동 실내 데이트 5시간', { exact: false })
    .first()
    .waitFor({ timeout: 30000 })
    .then(() => true)
    .catch(() => false);
  const osakaShown = (await pageA.getByText('오사카 2박 3일 먹방 여행', { exact: false }).count()) > 0;
  record('A · 신규 사용자 첫 화면 · 기본 샘플 일정 2개 자동 생성', seongsuShown && osakaShown, `성수동 ${seongsuShown} / 오사카 ${osakaShown}`);
  await shot(pageA, 'a_home_seed');

  const tokenA = await accessToken(pageA);
  if (tokenA) cleanupTokens.push(tokenA);

  // 2) 일정 열기 — 390px 첫 화면 밀도·토글
  await pageA.getByText('오사카 2박 3일 먹방 여행', { exact: false }).first().click();
  await pageA.waitForURL(/#\/plan\//, { timeout: 15000 });
  await pageA.waitForTimeout(1500);
  const planUrlA = pageA.url();
  const planId = planUrlA.split('#/plan/')[1]?.split(/[/?#]/)[0] ?? '';

  const ownerBadge = (await pageA.getByTestId('plan-owner-badge').innerText().catch(() => '')).trim();
  record('A · 주최자 헤더 표기(내 일정)', ownerBadge.includes('내 일정'), ownerBadge);

  // v12부터 1인 일정은 '약속 라이브'가 기본 접힘이라, 시점 검사를 위해 한 번 펼친다.
  if ((await pageA.getByTestId('live-self-chip').count()) === 0) {
    await pageA.getByRole('button', { name: /약속 라이브/ }).first().click();
    await pageA.waitForTimeout(900);
  }
  const selfA0 = await chipText(pageA, 'live-self-chip');
  const hostName = selfA0.split('·')[0].trim();

  // v20: 여행 도구(항공편·숙소 정보·투표)는 도구 시트 안으로 옮겼다.
  await pageA.getByTestId('plan-tools').click({ timeout: 10000 }).catch(() => undefined);
  await pageA.waitForTimeout(900);
  const chips = await pageA.getByTestId('quick-chips').innerText().catch(() => '');
  record(
    'A · 여행 도구(항공편·숙소 정보·투표) 칩',
    /항공편/.test(chips) && /숙소 정보/.test(chips) && /투표/.test(chips),
    chips.replace(/\s+/g, ' ').trim(),
  );
  await pageA.keyboard.press('Escape');
  await pageA.waitForTimeout(700);

  const m390 = await measurePlanScreen(pageA);
  record(
    'A · 390px 여행 모드 토글 잘림 없음',
    m390.switchRight !== null && m390.switchRight <= m390.viewportWidth && m390.scrollWidth <= m390.viewportWidth + 1,
    `토글 right ${m390.switchRight} / 화면 ${m390.viewportWidth} / scrollWidth ${m390.scrollWidth}`,
  );
  record(
    'A · 390px Day 1 타임라인 카드가 첫 화면에 노출',
    m390.cardTop !== null && m390.cardTop < m390.viewportHeight - 64 && m390.cardCount > 0,
    `첫 카드 top ${m390.cardTop}px / 화면 ${m390.viewportHeight}px · 카드 ${m390.cardCount}개`,
  );
  await shot(pageA, 'a_plan_first_screen');

  await pageA.setViewportSize({ width: 360, height: 780 });
  await pageA.waitForTimeout(600);
  const m360 = await measurePlanScreen(pageA);
  record(
    'A · 360px 여행 모드 토글 잘림 없음',
    m360.switchRight !== null && m360.switchRight <= m360.viewportWidth && m360.scrollWidth <= m360.viewportWidth + 1,
    `토글 right ${m360.switchRight} / 화면 ${m360.viewportWidth} / scrollWidth ${m360.scrollWidth}`,
  );
  record(
    'A · 360px Day 1 타임라인 카드가 첫 화면에 노출',
    m360.cardTop !== null && m360.cardTop < m360.viewportHeight - 64,
    `첫 카드 top ${m360.cardTop}px / 화면 ${m360.viewportHeight}px`,
  );
  await shot(pageA, 'a_plan_360');
  await pageA.setViewportSize({ width: 390, height: 844 });
  await pageA.waitForTimeout(400);

  // 3) 고정 공용 정보(숙소 비번) 추가 → 공유 링크 추출 (v20: 도구 시트 안)
  const PIN_SECRET = '4821';
  await pageA.getByTestId('plan-tools').click({ timeout: 10000 }).catch(() => undefined);
  await pageA.waitForTimeout(900);
  await pageA.getByTestId('quick-chip-pinned').click();
  await pageA.getByText('고정 공용 정보', { exact: false }).first().waitFor({ timeout: 8000 });
  await pageA.getByLabel('항목명', { exact: true }).fill('숙소 비번');
  await pageA.getByLabel('내용', { exact: true }).fill(PIN_SECRET);
  await pageA.getByRole('button', { name: /고정 카드에 추가/ }).click();
  await pageA.waitForTimeout(1200);
  await pageA.keyboard.press('Escape');
  await pageA.waitForTimeout(600);
  const pinnedOnA = await pageA.getByText(PIN_SECRET, { exact: false }).count();
  record('A · 고정 공용 정보(숙소 비번) 저장', pinnedOnA > 0, `화면에 ${PIN_SECRET} 표시 ${pinnedOnA}건`);

  await pageA.locator('button[aria-label="공유"], button:has-text("공유")').first().click();
  const link = (await pageA.getByTestId('share-link-text').innerText({ timeout: 10000 })).trim();
  record('A · 공유 링크 생성', /#\/s\//.test(link), link);
  await shot(pageA, 'a_share_sheet');
  await pageA.keyboard.press('Escape');
  await pageA.waitForTimeout(500);

  // 3-1) 비로그인 REST: 미리보기 RPC 에 pinned_info 가 내려오지 않아야 한다.
  if (env.url && env.key) {
    const slug = link.split('#/s/')[1]?.split(/[?/#]/)[0] ?? '';
    const rpc = await fetch(`${env.url}/rest/v1/rpc/get_plan_by_invite`, {
      method: 'POST',
      headers: { apikey: env.key, Authorization: `Bearer ${env.key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_slug: decodeURIComponent(slug) }),
    })
      .then((r) => r.json())
      .catch(() => null);
    const keys = rpc && typeof rpc === 'object' ? Object.keys(rpc) : [];
    record(
      'anon · get_plan_by_invite 응답에 숙소 비번·민감 컬럼 없음',
      Boolean(rpc) && !keys.includes('pinned_info') && !keys.includes('flights') && !JSON.stringify(rpc).includes(PIN_SECRET),
      `키: ${keys.slice(0, 8).join(',')}…`,
    );
    const direct = await fetch(`${env.url}/rest/v1/plans?select=id,pinned_info&id=eq.${planId}`, {
      headers: { apikey: env.key, Authorization: `Bearer ${env.key}` },
    })
      .then((r) => r.json())
      .catch(() => null);
    record('anon · plans 표 직접 조회 차단(0행)', Array.isArray(direct) && direct.length === 0, JSON.stringify(direct)?.slice(0, 80));
  }

  // ── 사용자 B (완전히 새 브라우저 컨텍스트 = 비로그인 지인) ─────────────
  const ctxB = await newContext();
  const pageB = await ctxB.newPage();
  await pageB.goto(link, { waitUntil: 'domcontentloaded' });
  await waitText(pageB, '오사카 2박 3일 먹방 여행', 25000);

  const previewText = await pageB.locator('body').innerText();
  record(
    'B · 비로그인 미리보기에 숙소 비번 미노출',
    !previewText.includes(PIN_SECRET) && (await pageB.getByTestId('share-pinned').count()) === 0,
    `숙소 비번 노출 ${previewText.includes(PIN_SECRET)}`,
  );
  record('B · 공유 배지·미리보기 열림', (await pageB.getByTestId('share-badge').count()) > 0, '');
  record(
    'B · 수락 버튼 중복 없음(하단 단일 CTA)',
    (await pageB.getByTestId('share-accept-cta').count()) === 1,
    `share-accept-cta ${await pageB.getByTestId('share-accept-cta').count()}개`,
  );
  const nickInput = pageB.getByTestId('share-nickname');
  record('B · 닉네임 1줄 입력칸이 1순위로 노출', await nickInput.isVisible().catch(() => false), '');
  record('B · Google 로그인은 보조 버튼(베타 표기)', /베타/.test(await pageB.getByTestId('share-google').innerText().catch(() => '')), '');
  await shot(pageB, 'b_share_preview');

  // 3-2) 카카오톡 인앱 브라우저(UA) 안내 배너 — Google 로그인이 막히는 환경
  const ctxK = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
    userAgent:
      'Mozilla/5.0 (Linux; Android 13; SM-G991N) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0.0.0 Mobile Safari/537.36 KAKAOTALK/10.4.3',
  });
  const pageK = await ctxK.newPage();
  await pageK.goto(link, { waitUntil: 'domcontentloaded' });
  await waitText(pageK, '오사카 2박 3일 먹방 여행', 25000);
  const kakaoBanner = await pageK.getByTestId('share-kakao-banner').innerText().catch(() => '');
  record(
    '카톡 인앱(UA) · 닉네임 참여 안내 배너 + 닉네임 참여 가능',
    /카톡/.test(kakaoBanner) && (await pageK.getByTestId('share-accept-cta').count()) === 1,
    kakaoBanner.replace(/\s+/g, ' ').slice(0, 80),
  );
  await shot(pageK, 'k_kakao_banner');
  await ctxK.close();

  // 4) 닉네임 한 줄 → 바로 참여 (익명 로그인 자동)
  // v9.4 — 닉네임은 서버에서 고유해야 하므로 실행마다 꼬리를 붙인다.
  const NICK = `지민${String(Date.now()).slice(-6)}`;
  await nickInput.fill(NICK);
  const ctaText = (await pageB.getByTestId('share-accept-cta').innerText()).replace(/\s+/g, ' ').trim();
  record('B · CTA 가 입력한 닉네임으로 바뀜', ctaText.includes(NICK), ctaText);
  await shot(pageB, 'b_nickname_ready');
  await pageB.getByTestId('share-accept-cta').click();
  await pageB.waitForURL(/#\/plan\//, { timeout: 30000 });
  await pageB.waitForTimeout(1800);
  const planIdB = pageB.url().split('#/plan/')[1]?.split(/[/?#]/)[0] ?? '';
  record('B · 닉네임 1줄로 바로 참여(익명 로그인 자동) → 일정 진입', planIdB === planId, `plan ${planIdB}`);
  const tokenB = await accessToken(pageB);
  if (tokenB) cleanupTokens.push(tokenB);
  record('B · 익명 세션 자동 발급', Boolean(tokenB), tokenB ? 'token ok' : 'no token');
  await waitText(pageB, '구로몬 시장 먹거리 투어', 15000);

  // 5) 시점 확인 — 위·아래가 뒤집히지 않아야 한다
  if ((await pageB.getByTestId('live-self-chip').count()) === 0) {
    await pageB.getByRole('button', { name: /약속 라이브/ }).first().click();
    await pageB.waitForTimeout(900);
  }
  const selfB = await chipText(pageB, 'live-self-chip');
  const othersB = await pageB.getByTestId('live-guests').innerText();
  record('B · 상단 내 상태 = B 본인', selfB.includes(NICK), selfB);
  record(
    'B · 하단 함께하는 멤버에 A(주최자) 표시 · B 는 없음',
    othersB.includes(hostName) && !othersB.includes(NICK),
    `${othersB.replace(/\s+/g, ' ').trim()} (주최자 ${hostName})`,
  );
  const badgeB = (await pageB.getByTestId('plan-owner-badge').innerText().catch(() => '')).trim();
  record('B · 헤더 표기(공유받은 일정)', badgeB.includes('공유받은'), badgeB);
  await shot(pageB, 'b_plan_joined');

  // 5-1) 이미 참여한 지인이 옛 링크를 다시 열면 일정 화면으로 바로 이동
  await pageB.goto(link, { waitUntil: 'domcontentloaded' });
  const autoMoved = await pageB
    .waitForURL(/#\/plan\//, { timeout: 20000 })
    .then(() => true)
    .catch(() => false);
  record('B · 이미 참여 중인 링크 재방문 → 일정 화면 자동 이동', autoMoved, pageB.url().split('#')[1] ?? '');

  // 6) B 홈 '내 일정' + 공유받음 배지
  await pageB.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
  await waitText(pageB, '오사카 2박 3일 먹방 여행', 25000);
  record(
    "B · '내 일정'에 추가 + '공유받음' 배지",
    (await pageB.getByTestId('plan-shared-badge').count()) > 0,
    `배지 ${await pageB.getByTestId('plan-shared-badge').count()}개`,
  );
  await shot(pageB, 'b_home_shared');
  await pageB.getByText('오사카 2박 3일 먹방 여행', { exact: false }).first().click();
  await pageB.waitForURL(/#\/plan\//, { timeout: 15000 });
  await pageB.waitForTimeout(1500);

  // 7) A 화면: 참여자 목록에 B (새로고침 후 실제 서버 상태)
  await pageA.reload({ waitUntil: 'domcontentloaded' });
  await pageA.waitForTimeout(2600);
  const selfA = await chipText(pageA, 'live-self-chip');
  const othersA = await pageA.getByTestId('live-guests').innerText();
  record('A · 상단 내 상태 = A 본인', selfA.includes(hostName), `${selfA} (내 이름 ${hostName})`);
  record('A · 하단 함께하는 멤버에 B(닉네임) 표시', othersA.includes(NICK), othersA.replace(/\s+/g, ' ').trim());
  await shot(pageA, 'a_live_with_guest');

  // 8) 실시간 동기화 — B 본인 상태 → A 화면
  await pageB.getByTestId('live-self-chip').click();
  const afterB = await waitChip(pageA, 'live-other-chip', '출발함', 18000);
  record('B → A 약속 라이브 실시간 동기화', afterB.includes('출발함'), afterB);
  await shot(pageA, 'a_realtime_from_b');

  // A(주최자)가 B 상태를 대신 변경 → B 화면
  await pageA.getByTestId('live-other-chip').first().click();
  const afterA = await waitChip(pageB, 'live-self-chip', '도착완료', 18000);
  record('A → B 약속 라이브 실시간 동기화', afterA.includes('도착완료'), afterA);
  await shot(pageB, 'b_realtime_from_a');

  // 9) 권한 경계 — B 는 A 의 일정 삭제·메타 수정·멤버 삭제 불가
  if (env.url && env.key && tokenA) {
    const headers = { apikey: env.key, Authorization: `Bearer ${tokenA}`, 'Content-Type': 'application/json' };
    const ownerId = await fetch(`${env.url}/rest/v1/plan_members?select=user_id,role&plan_id=eq.${planId}&role=eq.owner`, { headers })
      .then((r) => r.json())
      .then((rows) => rows?.[0]?.user_id ?? '')
      .catch(() => '');
    const bHeaders = { apikey: env.key, Authorization: `Bearer ${tokenB}`, 'Content-Type': 'application/json' };
    const patchPlan = await fetch(`${env.url}/rest/v1/plans?id=eq.${planId}`, {
      method: 'PATCH',
      headers: { ...bHeaders, Prefer: 'return=representation' },
      body: JSON.stringify({ title: 'B가 바꾼 제목' }),
    })
      .then((r) => r.json())
      .catch(() => null);
    const patched = Array.isArray(patchPlan) ? patchPlan.length : 0;
    const titleAfter = await fetch(`${env.url}/rest/v1/plans?select=title&id=eq.${planId}`, { headers })
      .then((r) => r.json())
      .then((rows) => rows?.[0]?.title ?? '')
      .catch(() => '');
    record('B · A 일정 제목 변경 차단', patched === 0 && !String(titleAfter).includes('B가 바꾼'), `수정행 ${patched} / 제목 "${titleAfter}"`);

    const kick = await fetch(`${env.url}/rest/v1/plan_members?plan_id=eq.${planId}&user_id=eq.${ownerId}`, {
      method: 'DELETE',
      headers: { ...bHeaders, Prefer: 'return=representation' },
    })
      .then((r) => r.json())
      .catch(() => null);
    const kicked = Array.isArray(kick) ? kick.length : 0;
    const ownerStill = await fetch(`${env.url}/rest/v1/plan_members?select=user_id&plan_id=eq.${planId}&role=eq.owner`, { headers })
      .then((r) => r.json())
      .then((rows) => (Array.isArray(rows) ? rows.length : 0))
      .catch(() => 0);
    record('B · 주최자 A 를 멤버에서 삭제 불가', kicked === 0 && ownerStill === 1, `삭제행 ${kicked} / 주최자 남음 ${ownerStill}`);

    const del = await fetch(`${env.url}/rest/v1/plans?id=eq.${planId}`, {
      method: 'DELETE',
      headers: { ...bHeaders, Prefer: 'return=representation' },
    })
      .then((r) => r.json())
      .catch(() => null);
    const deleted = Array.isArray(del) ? del.length : 0;
    const stillThere = await fetch(`${env.url}/rest/v1/plans?select=id&id=eq.${planId}`, { headers })
      .then((r) => r.json())
      .then((rows) => (Array.isArray(rows) ? rows.length : 0))
      .catch(() => 0);
    record('B · 일정 자체 삭제 불가', deleted === 0 && stillThere === 1, `삭제행 ${deleted} / 일정 남음 ${stillThere}`);
  } else {
    record('B · 권한 경계 REST 검증', false, '.env 공개 키 또는 세션 토큰 없음');
  }

  // UI 상 B 에게는 '일정 삭제' 대신 '이 일정에서 나가기'
  await pageB.getByRole('button', { name: '더보기' }).click().catch(async () => {
    await pageB.locator('button[aria-label="더보기"]').first().click();
  });
  await pageB.waitForTimeout(700);
  record(
    "B · 일정 관리에 '이 일정에서 나가기'만 있고 '일정 삭제' 없음",
    (await pageB.getByTestId('more-leave-plan').count()) === 1 && (await pageB.getByTestId('more-delete-plan').count()) === 0,
    '',
  );
  await shot(pageB, 'b_more_menu');

  // 10) B 나가기
  await pageB.getByTestId('more-leave-plan').click();
  await pageB.getByTestId('leave-confirm').waitFor({ timeout: 8000 });
  await shot(pageB, 'b_leave_confirm');
  await pageB.getByTestId('leave-confirm').click();
  await pageB.waitForURL(/#\/$|#\/?$/, { timeout: 20000 }).catch(() => undefined);
  await pageB.waitForTimeout(2500);
  await pageB.locator('body').innerText();
  await shot(pageB, 'b_after_leave');
  // 나간 뒤: 참여 행이 사라졌고(서버), 홈에 '공유받음' 카드가 없어야 한다.
  const bSub = (() => {
    try {
      return JSON.parse(Buffer.from(tokenB.split('.')[1], 'base64url').toString()).sub ?? '';
    } catch {
      return '';
    }
  })();
  let leftRows = -1;
  if (env.url && env.key && bSub) {
    const rows = await fetch(`${env.url}/rest/v1/plan_members?select=plan_id&user_id=eq.${bSub}`, {
      headers: { apikey: env.key, Authorization: `Bearer ${tokenB}` },
    })
      .then((r) => r.json())
      .catch(() => null);
    leftRows = Array.isArray(rows) ? rows.filter((row) => row.plan_id === planId).length : -1;
  }
  const sharedBadges = await pageB.getByTestId('plan-shared-badge').count();
  record(
    'B · 이 일정에서 나가기 → 참여 해제(내 일정에서 사라짐)',
    leftRows === 0 && sharedBadges === 0,
    `남은 참여행 ${leftRows} · 공유받음 배지 ${sharedBadges} · url ${pageB.url()}`,
  );

  await pageA.reload({ waitUntil: 'domcontentloaded' });
  await pageA.waitForTimeout(2600);
  // B가 나가면 다시 1인 일정이라 약속 라이브가 기본 접힘 — 목록 확인을 위해 펼친다.
  if ((await pageA.getByTestId('live-guests').count()) === 0) {
    await pageA.getByRole('button', { name: /약속 라이브/ }).first().click();
    await pageA.waitForTimeout(900);
  }
  const othersAfterLeave = await pageA.getByTestId('live-guests').innerText();
  record('A · B 가 나간 뒤 참여자 목록에서 사라짐', !othersAfterLeave.includes(NICK), othersAfterLeave.replace(/\s+/g, ' ').trim());
  await shot(pageA, 'a_after_leave');

  // 11) 공개 코스(탐색) 12종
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
  record('실서버 모드 표시(데모 아님)', (await pageA.locator('body').innerText()).includes('일정은 자동 저장돼요'), '');

  // 정리용 정보 기록
  results.push({ step: 'meta', ok: true, detail: JSON.stringify({ base: BASE, planId, tokenA: Boolean(tokenA), tokenB: Boolean(tokenB) }) });
} catch (error) {
  record('E2E 실행', false, error instanceof Error ? error.message.split('\n').slice(0, 3).join(' ') : String(error));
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
  // 테스트 계정 정리(일정은 cascade 로 함께 사라진다) — 실사용자 데이터는 건드리지 않는다.
  if (env.url && env.key) {
    for (const token of cleanupTokens) {
      await fetch(`${env.url}/rest/v1/rpc/delete_my_account`, {
        method: 'POST',
        headers: { apikey: env.key, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: '{}',
      }).catch(() => undefined);
    }
    console.log(`정리: 테스트 계정 ${cleanupTokens.length}개 삭제`);
  }
  console.log(`\n${summary.passed} passed / ${summary.failed} failed`);
  if (consoleErrors.length) console.log('console errors:', [...new Set(consoleErrors)].slice(0, 10));
  await browser.close();
  if (server) await server.httpServer.close();
  process.exit(failed.length === 0 ? 0 : 1);
}
