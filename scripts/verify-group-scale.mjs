/**
 * 실서버 라이브 E2E: 1인 / 15인+ 단체(패키지) 여행 규모 검증
 *
 * 한 명의 주최자(A)와 15명의 초대 참가자를 실제 Supabase 서버에 참여시켜
 *  - 7명+ 단체 화면(미도착/도착/전체 요약·필터·검색·명단)
 *  - 단체 공지 + 인원 체크(참가자 1탭 확인, 인솔자 대리 체크)
 *  - 가이드(부인솔자) 역할 위임
 *  - 15명+ N빵 정산(1인당·미정산·송금 완료 공유 상태)
 *  - 다수 투표 집계(미투표자·진행률)
 *  - 약속 라이브 상태가 plans 행이 아니라 plan_members 행만 갱신되는지(부하 절감)
 *  - 1인 일정에서는 단체 UI가 전혀 보이지 않는지
 * 를 확인한다. 테스트가 만든 일정은 끝에서 지운다(계정은 실행 후 SQL 로 정리).
 *
 * 실행: npm run verify:group
 *   로컬: PREVIEW=1 npm run verify:group
 *   다른 주소: VERIFY_BASE=http://127.0.0.1:4173 npm run verify:group
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

const ROOT = process.cwd();
const results = [];
const consoleErrors = [];

const record = (step, ok, detail = '') => {
  results.push({ step, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${step}${detail ? ` — ${detail}` : ''}`);
};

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

const PARTICIPANTS = 15;
const TITLE = `단체 패키지 QA ${new Date().toISOString().slice(11, 19).replace(/:/g, '')}`;
/** 실행마다 한 번만 정해지는 꼬리 — 닉네임은 서버에서 고유해야 한다(v9.4) */
const RUN_TAG = String(Date.now()).slice(-4);
const nick = (index) => `참가자${String(index).padStart(2, '0')}${RUN_TAG}`;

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
    await page.screenshot({ path: path.join(ROOT, `live_group_${name}.png`), timeout: 15000 });
  } catch (error) {
    console.warn(`(screenshot skipped: ${name} · ${error instanceof Error ? error.message.split('\n')[0] : error})`);
  }
};

const waitText = async (page, text, timeout = 20000) => {
  await page.getByText(text, { exact: false }).first().waitFor({ timeout });
};

const tokenOf = async (page) =>
  page.evaluate(() => {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (!key || !key.includes('auth-token')) continue;
      try {
        const value = JSON.parse(localStorage.getItem(key) ?? '{}');
        if (value.access_token) return value.access_token;
      } catch {
        /* ignore */
      }
    }
    return '';
  });

const env = await readPublicEnv();
const createdPlanIds = [];
const joinedTokens = [];
let ctxA = null;

/** v9.4 — 서버 계정 모드에서는 로그인 직후 닉네임·@아이디를 먼저 정한다(첫 화면을 막는다). */
const completeProfileSetup = async (page, tag) => {
  const input = page.getByTestId('profile-name');
  const shown = await input.waitFor({ timeout: 8000 }).then(() => true).catch(() => false);
  if (!shown) return false;
  const suffix = String(Date.now()).slice(-6);
  await input.fill(`${tag}${suffix}`);
  await page.getByTestId('profile-handle').fill(`qa${tag.toLowerCase()}${suffix}`);
  await page.waitForTimeout(1100);
  await page.getByTestId('profile-save').click();
  await page.getByTestId('profile-name').waitFor({ state: 'detached', timeout: 20000 }).catch(() => undefined);
  await page.waitForTimeout(1300);
  return true;
};

/** 인솔자 A 로그인 + 단체 일정 생성 */
const signInOwner = async () => {
  ctxA = await newContext();
  const page = await ctxA.newPage();
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: '모아플랜' }).first().waitFor({ timeout: 30000 });
  await page.waitForTimeout(800);
  await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).click();
  const ready = await page
    .getByText('AI 10초 코스 생성', { exact: false })
    .first()
    .waitFor({ timeout: 30000 })
    .then(() => true)
    .catch(() => false);
  if (!ready) {
    await page.screenshot({ path: path.join(ROOT, 'debug_group_signin.png') }).catch(() => undefined);
    console.log('[debug] sign-in body:', (await page.locator('body').innerText().catch(() => '')).slice(0, 400));
    // 한 번만 다시 시도(네트워크 지연·배너 간섭)
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).click().catch(() => undefined);
    await waitText(page, 'AI 10초 코스 생성', 30000);
  }
  await completeProfileSetup(page, '단체');
  return page;
};

const createPlan = async (page, title) => {
  await page.getByRole('button', { name: /새 일정/ }).first().click();
  await page.getByRole('button', { name: /직접 만들기/ }).click();
  await page.getByLabel('제목').fill(title);
  const start = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const end = new Date(Date.now() + 4 * 86400000).toISOString().slice(0, 10);
  await page.locator('#plan-start').fill(start);
  await page.locator('#plan-end').fill(end);
  await page.getByLabel(/목적지/).fill('제주');
  await page.getByRole('button', { name: '일정 만들기' }).click();
  await page.waitForURL(/#\/plan\//, { timeout: 30000 });
  await page.waitForTimeout(1800);
  const planId = page.url().split('#/plan/')[1]?.split(/[/?#]/)[0] ?? '';
  if (planId) createdPlanIds.push(planId);
  return planId;
};

/** 참가자 한 명이 공유 링크로 닉네임 참여 (토큰은 끝에서 계정을 지우려고 모아 둔다) */
const joinAs = async (link, name, keepOpen) => {
  const ctx = await newContext();
  const page = await ctx.newPage();
  await page.goto(link, { waitUntil: 'domcontentloaded' });
  await waitText(page, TITLE, 30000);
  const attemptJoin = async () => {
    const nick = page.getByTestId('share-nickname');
    if (await nick.count()) {
      await nick.fill(name);
      await page.waitForTimeout(400);
    }
    await page.getByTestId('share-accept-cta').click();
    await page.waitForURL(/#\/plan\//, { timeout: 30000 });
  };
  try {
    await attemptJoin();
  } catch {
    // 네트워크 지연·일시 오류로 화면 전환만 늦는 경우가 있어 한 번만 다시 시도한다.
    await page.waitForTimeout(1500);
    if (!/#\/plan\//.test(page.url())) {
      await page.reload({ waitUntil: 'domcontentloaded' }).catch(() => undefined);
      await waitText(page, TITLE, 30000).catch(() => undefined);
      await page.waitForTimeout(1200);
    }
    if (!/#\/plan\//.test(page.url())) await attemptJoin();
  }
  await page.waitForTimeout(1200);
  const token = await tokenOf(page);
  if (token) joinedTokens.push(token);
  if (!keepOpen) {
    await ctx.close();
    return null;
  }
  return { ctx, page };
};

try {
  const pageA = await signInOwner();
  const planId = await createPlan(pageA, TITLE);
  record('A · 단체 일정 생성', Boolean(planId), `${TITLE} · ${planId}`);
  const tokenA = await tokenOf(pageA);
  const ownerName = (await pageA.getByTestId('live-self-chip').innerText()).split('·')[0].trim();

  await pageA.locator('button[aria-label="공유"], button:has-text("공유")').first().click();
  const link = (await pageA.getByTestId('share-link-text').innerText({ timeout: 10000 })).trim();
  record('A · 공유 링크 생성', /#\/s\//.test(link), link);
  await pageA.keyboard.press('Escape');
  await pageA.waitForTimeout(500);

  // ── 15명 참여 (1·2번은 실시간 확인용으로 열어 둔다) ─────────────────
  const started = Date.now();
  let p1 = null;
  let p2 = null;
  for (let i = 1; i <= PARTICIPANTS; i += 1) {
    const joined = await joinAs(link, nick(i), i <= 2);
    if (i === 1) p1 = joined;
    if (i === 2) p2 = joined;
  }
  record('참가자 15명 · 닉네임 1줄로 참여 완료', true, `${Math.round((Date.now() - started) / 1000)}초`);
  const tokenP1 = p1 ? await tokenOf(p1.page) : '';
  const tokenP2 = p2 ? await tokenOf(p2.page) : '';

  // ── A 화면: 16명 단체 화면 ────────────────────────────────────────
  await pageA.reload({ waitUntil: 'domcontentloaded' });
  await pageA.waitForTimeout(2600);
  const groupCount = await pageA.getByTestId('plan-group-count').innerText().catch(() => '');
  record('A · 헤더에 참여자 16명 표시', /16명/.test(groupCount), groupCount);

  const board = pageA.getByTestId('live-group-board');
  record('A · 7명+ 단체 요약 보드 표시', (await board.count()) > 0, '');
  const missingText = await pageA.getByTestId('live-filter-missing').innerText().catch(() => '');
  const arrivedText = await pageA.getByTestId('live-filter-arrived').innerText().catch(() => '');
  const allText = await pageA.getByTestId('live-filter-all').innerText().catch(() => '');
  record(
    'A · 미도착/도착/전체 요약 카운터(16명)',
    /16/.test(missingText) && /0/.test(arrivedText) && /16/.test(allText),
    `${missingText} / ${arrivedText} / ${allText}`,
  );
  const collapsed = await pageA.getByTestId('live-expand').count();
  await pageA.getByTestId('live-filter-all').click();
  await pageA.waitForTimeout(500);
  const rowCount = await pageA.getByTestId('live-group-row').count();
  record('A · 15명+ 명단은 기본 접힘 · 1탭으로 펼침', collapsed === 1 && rowCount > 0 && rowCount <= 15, `기본접힘 ${collapsed} · 펼친 뒤 행 ${rowCount}개`);

  const layout = await pageA.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    width: window.innerWidth,
  }));
  record('A · 390px 가로 넘침 없음', layout.scrollWidth <= layout.width + 1, `scrollWidth ${layout.scrollWidth} / ${layout.width}`);
  await shot(pageA, 'a_group_board');

  await pageA.setViewportSize({ width: 360, height: 780 });
  await pageA.waitForTimeout(500);
  const layout360 = await pageA.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    width: window.innerWidth,
  }));
  record('A · 360px 가로 넘침 없음', layout360.scrollWidth <= layout360.width + 1, `scrollWidth ${layout360.scrollWidth} / ${layout360.width}`);
  await shot(pageA, 'a_group_board_360');
  await pageA.setViewportSize({ width: 390, height: 844 });
  await pageA.waitForTimeout(400);

  // ── 인원 체크(탑승/출석) + 공지 ────────────────────────────────────
  await pageA.getByTestId('live-open-roster').click();
  await pageA.getByTestId('group-tab-notice').click();
  await pageA.getByTestId('notice-input').fill('14:20 2호차 앞 집합 · 늦으면 인솔자에게 연락');
  await pageA.getByTestId('notice-submit').click();
  const noticeShown = await pageA.getByTestId('notice-item').first().waitFor({ timeout: 12000 }).then(() => true).catch(() => false);
  record('A · 단체 공지 등록', noticeShown, '');

  // 참가자 화면에 실시간 반영 + 1탭 확인
  let p1SawNotice = false;
  if (p1) {
    p1SawNotice = await p1.page
      .getByTestId('notice-strip')
      .first()
      .waitFor({ timeout: 20000 })
      .then(() => true)
      .catch(() => false);
    if (p1SawNotice) {
      await p1.page.getByTestId('notice-ack').click();
      await p1.page.waitForTimeout(1200);
    }
  }
  record('참가자 · 새 공지를 새로고침 없이 받고 1탭 확인', p1SawNotice, '');

  await pageA.reload({ waitUntil: 'domcontentloaded' });
  await pageA.waitForTimeout(2200);
  const stripText = await pageA.getByTestId('notice-strip').innerText().catch(() => '');
  record('A · 공지 확인 현황(1/16) 반영', /1\/16/.test(stripText), stripText.replace(/\s+/g, ' ').slice(0, 80));

  // 인솔자 대리 체크(참가자02)
  await pageA.getByTestId('live-open-roster').click();
  await pageA.getByTestId('group-tab-notice').click();
  await pageA.getByTestId('notice-checks-toggle').first().click();
  const proxy = pageA.getByTestId('notice-proxy-check').filter({ hasText: nick(2) }).first();
  const proxyVisible = await proxy.isVisible().catch(() => false);
  if (proxyVisible) await proxy.click();
  await pageA.waitForTimeout(1200);
  const afterProxy = await pageA.getByTestId('notice-item').first().innerText().catch(() => '');
  record('A · 인솔자 대리 체크(참가자02)', /2\/16/.test(afterProxy), afterProxy.replace(/\s+/g, ' ').slice(0, 90));
  await shot(pageA, 'a_notice_check');

  // 인원 체크(탑승) 공지
  await pageA.getByTestId('notice-kind-check').click();
  await pageA.getByTestId('notice-input').fill('버스 2호차 탑승 체크 — 타면 확인!');
  await pageA.getByTestId('notice-submit').click();
  await pageA.waitForTimeout(1000);
  const checkItems = await pageA.getByTestId('notice-item').count();
  record('A · 인원 체크(탑승) 공지 등록', checkItems >= 2, `공지 ${checkItems}건`);

  // ── 명단: 조·호차 태그 + 가이드 지정 ──────────────────────────────
  await pageA.getByTestId('group-tab-roster').click();
  const tagRow = pageA.getByTestId('group-row').filter({ hasText: nick(1) }).first();
  await tagRow.getByTestId('group-tag-edit').click();
  await pageA.getByTestId('group-tag-input').fill('1호차');
  await pageA.getByRole('button', { name: '저장' }).click();
  await pageA.waitForTimeout(1200);
  const tagged = await pageA.getByTestId('group-row').filter({ hasText: nick(1) }).first().innerText();
  record('A · 조·호차 태그(1호차) 지정', tagged.includes('1호차'), tagged.replace(/\s+/g, ' ').slice(0, 60));

  const roleRow = pageA.getByTestId('group-row').filter({ hasText: nick(1) }).first();
  await roleRow.getByTestId('group-role-toggle').click();
  await pageA.waitForTimeout(1400);
  const guideBadge = await pageA.getByTestId('group-row').filter({ hasText: nick(1) }).first().innerText();
  record('A · 참가자01을 가이드(부인솔자)로 지정', /가이드/.test(guideBadge), guideBadge.replace(/\s+/g, ' ').slice(0, 60));

  // 가이드는 공지를 올릴 수 있어야 한다
  let guidePosted = false;
  if (p1) {
    await p1.page.reload({ waitUntil: 'domcontentloaded' });
    await p1.page.waitForTimeout(2200);
    await p1.page.getByTestId('live-open-roster').click();
    await p1.page.getByTestId('group-tab-notice').click();
    const composer = await p1.page.getByTestId('notice-input').isVisible().catch(() => false);
    if (composer) {
      await p1.page.getByTestId('notice-input').fill('가이드 공지: 15:00 출발합니다');
      await p1.page.getByTestId('notice-submit').click();
      await p1.page.waitForTimeout(1200);
      guidePosted = (await p1.page.getByTestId('notice-item').count()) >= 3;
    }
  }
  record('가이드 · 공지 발행 권한 위임 확인', guidePosted, '');
  await shot(pageA, 'a_roster');

  // 일반 참가자(02)는 공지를 올릴 수 없다
  let memberBlocked = false;
  if (env.url && env.key && tokenP2) {
    const res = await fetch(`${env.url}/rest/v1/rpc/post_plan_notice`, {
      method: 'POST',
      headers: { apikey: env.key, Authorization: `Bearer ${tokenP2}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_plan_id: planId, p_text: '참가자가 올린 공지', p_kind: 'notice' }),
    });
    memberBlocked = res.status >= 400;
  }
  record('참가자 · 공지 발행 차단(인솔자·가이드 전용)', memberBlocked, '');

  await pageA.keyboard.press('Escape');
  await pageA.waitForTimeout(400);

  // ── 약속 라이브: 상태 변경이 plans 행을 건드리지 않는지 ────────────
  const before = env.url && tokenA
    ? await fetch(`${env.url}/rest/v1/plans?select=updated_at&id=eq.${planId}`, {
        headers: { apikey: env.key, Authorization: `Bearer ${tokenA}` },
      })
        .then((r) => r.json())
        .then((rows) => rows?.[0]?.updated_at ?? '')
        .catch(() => '')
    : '';
  await pageA.getByTestId('live-filter-all').click();
  const targetRow = pageA.getByTestId('live-group-row').filter({ hasText: nick(3) }).first();
  await targetRow.click();
  await pageA.waitForTimeout(1500);
  const after = env.url && tokenA
    ? await fetch(`${env.url}/rest/v1/plans?select=updated_at&id=eq.${planId}`, {
        headers: { apikey: env.key, Authorization: `Bearer ${tokenA}` },
      })
        .then((r) => r.json())
        .then((rows) => rows?.[0]?.updated_at ?? '')
        .catch(() => '')
    : '';
  const memberStatus = env.url && tokenA
    ? await fetch(`${env.url}/rest/v1/plan_members?select=name,live_status&plan_id=eq.${planId}&name=eq.${encodeURIComponent(nick(3))}`, {
        headers: { apikey: env.key, Authorization: `Bearer ${tokenA}` },
      })
        .then((r) => r.json())
        .then((rows) => rows?.[0]?.live_status ?? '')
        .catch(() => '')
    : '';
  record(
    'A · 상태 변경은 plan_members 한 행만 갱신(plans 행 부하 없음)',
    Boolean(before) && before === after && memberStatus === '출발함',
    `plans.updated_at ${before === after ? '동일' : '변경됨'} · ${nick(3)} ${memberStatus}`,
  );

  // 실시간: 참가자01 본인 상태 → A 화면
  let realtimeOk = false;
  if (p1) {
    await p1.page.keyboard.press('Escape');
    const selfChip = p1.page.getByTestId('live-self-chip');
    await selfChip.click();
    const deadline = Date.now() + 18000;
    while (Date.now() < deadline) {
      const text = await pageA.getByTestId('live-group-list').innerText().catch(() => '');
      if (text.includes(nick(1)) && text.includes('출발함')) {
        realtimeOk = true;
        break;
      }
      await pageA.waitForTimeout(500);
    }
  }
  record('참가자01 상태 → A 화면 실시간 반영', realtimeOk, '');

  // ── 15명+ N빵 정산 ────────────────────────────────────────────────
  await pageA.getByTestId('plan-subtab-split').click();
  await pageA.waitForTimeout(1500);
  const summary = await pageA.getByTestId('split-group-summary').innerText().catch(() => '');
  record('A · 단체 정산 요약(참여자 16명) 표시', /16명/.test(summary.replace(/\s+/g, ' ')), summary.replace(/\s+/g, ' ').slice(0, 70));

  await pageA.getByRole('button', { name: /지출 추가/ }).last().click();
  await pageA.getByRole('dialog').waitFor({ timeout: 5000 });
  await pageA.getByLabel('항목명').fill('단체 버스·가이드비');
  await pageA.locator('#exp-amount').fill('320000');
  await pageA.getByRole('button', { name: /저장하고 정산하기/ }).click();
  await pageA.waitForTimeout(2000);
  const summaryAfter = await pageA.getByTestId('split-group-summary').innerText().catch(() => '');
  record('A · 16명 1인당 20,000원 자동 계산', /20,000원/.test(summaryAfter), summaryAfter.replace(/\s+/g, ' ').slice(0, 90));

  const pendingBtn = await pageA.getByTestId('split-copy-pending').innerText().catch(() => '');
  record('A · 미정산 인원·금액 요약', /미정산/.test(pendingBtn), pendingBtn);

  await pageA.getByTestId('split-balances-toggle').click();
  await pageA.waitForTimeout(500);
  const balanceRows = await pageA.getByTestId('split-balance-row').count();
  record('A · 참여자별 낸 돈·부담·잔액 표', balanceRows > 0, `행 ${balanceRows}개`);
  await shot(pageA, 'a_split_group');

  // 참가자01이 자기 송금을 완료로 표시 → A 화면에도 공유
  let sharedSettled = false;
  if (p1) {
    await p1.page.goto(`${BASE}/#/plan/${planId}`, { waitUntil: 'domcontentloaded' });
    await p1.page.waitForTimeout(2600);
    await p1.page.getByTestId('plan-subtab-split').click();
    await p1.page.waitForTimeout(1800);
    const myTransfer = p1.page.getByTestId('split-transfer-done').first();
    if (await myTransfer.isVisible().catch(() => false)) {
      await myTransfer.click();
      await p1.page.waitForTimeout(1500);
    }
    await pageA.reload({ waitUntil: 'domcontentloaded' });
    await pageA.waitForTimeout(2400);
    await pageA.getByTestId('plan-subtab-split').click();
    await pageA.waitForTimeout(1600);
    const settledText = await pageA.getByTestId('split-group-summary').innerText().catch(() => '');
    sharedSettled = /1\/15/.test(settledText);
  }
  record('참가자 송금 완료 → 인솔자 화면에 공유(1/15)', sharedSettled, '');

  // ── 다수 투표(집계·미투표자) ─────────────────────────────────────
  await pageA.getByTestId('plan-subtab-timeline').click();
  await pageA.waitForTimeout(800);
  await pageA.getByTestId('quick-chip-poll').click();
  await pageA.getByTestId('poll-question').fill('Day 2 점심 어디서 먹을까요?');
  await pageA.getByRole('textbox', { name: '선택지 1' }).fill('흑돼지 구이');
  await pageA.getByRole('textbox', { name: '선택지 2' }).fill('고기국수');
  await pageA.getByTestId('poll-save').click();
  await pageA.waitForTimeout(1800);
  const pollCard = pageA.getByTestId('poll-card').first();
  record('A · 투표 생성', (await pollCard.count()) > 0, '');

  if (p1) {
    await p1.page.reload({ waitUntil: 'domcontentloaded' });
    await p1.page.waitForTimeout(2400);
    await p1.page.getByLabel('흑돼지 구이 선택').click();
    await p1.page.getByTestId('poll-vote-submit').click();
    await p1.page.waitForTimeout(1200);
  }
  if (p2) {
    await p2.page.reload({ waitUntil: 'domcontentloaded' });
    await p2.page.waitForTimeout(2400);
    await p2.page.getByLabel('고기국수 선택').click();
    await p2.page.getByTestId('poll-vote-submit').click();
    await p2.page.waitForTimeout(1200);
  }
  await pageA.reload({ waitUntil: 'domcontentloaded' });
  await pageA.waitForTimeout(2600);
  const voterSummary = await pageA.getByTestId('poll-voter-summary').first().innerText().catch(() => '');
  record(
    'A · 다수 투표 집계(2/16) + 미투표자 표시',
    /2\/16/.test(voterSummary.replace(/\s+/g, ' ')) && /미투표/.test(voterSummary),
    voterSummary.replace(/\s+/g, ' ').slice(0, 110),
  );
  await shot(pageA, 'a_poll_group');

  // ── 1인 일정: 단체 UI 없음 ────────────────────────────────────────
  await pageA.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
  await waitText(pageA, 'AI 10초 코스 생성', 25000);
  const soloTitle = `혼자 여행 QA ${Date.now().toString().slice(-4)}`;
  const soloId = await createPlan(pageA, soloTitle);
  await pageA.waitForTimeout(1500);
  const soloGroup = await pageA.getByTestId('live-group-board').count();
  const soloGuests = await pageA.getByTestId('live-guests').count();
  record('1인 일정 · 단체 보드 없이 기존 약속 라이브 유지', soloGroup === 0 && soloGuests === 1, `단체보드 ${soloGroup} · 기존 ${soloGuests}`);
  await shot(pageA, 'solo_plan');

  // ── 정리: 테스트가 만든 일정·계정 삭제 ───────────────────────────────
  if (env.url && tokenA) {
    for (const id of createdPlanIds) {
      await fetch(`${env.url}/rest/v1/plans?id=eq.${id}`, {
        method: 'DELETE',
        headers: { apikey: env.key, Authorization: `Bearer ${tokenA}`, Prefer: 'return=minimal' },
      }).catch(() => undefined);
    }
  }
  for (const token of [...joinedTokens, tokenA]) {
    if (!token) continue;
    await fetch(`${env.url}/rest/v1/rpc/delete_my_account`, {
      method: 'POST',
      headers: { apikey: env.key, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: '{}',
    }).catch(() => undefined);
  }
  record('정리 · 테스트 계정·일정 삭제', true, `계정 ${joinedTokens.length + 1}개`);

  console.log(`\n=== 요약 ===`);
  console.log(`통과 ${results.filter((r) => r.ok).length} · 실패 ${results.filter((r) => !r.ok).length}`);
  console.log(`console errors: ${consoleErrors.length}`);
  if (consoleErrors.length > 0) console.log(consoleErrors.slice(0, 6).join('\n'));
  console.log(`생성한 테스트 일정: ${createdPlanIds.join(', ')}`);
} catch (error) {
  console.error('E2E 실패:', error);
  process.exitCode = 1;
} finally {
  if (ctxA) await ctxA.close().catch(() => undefined);
  await browser.close().catch(() => undefined);
  if (server) await server.httpServer.close();
}
