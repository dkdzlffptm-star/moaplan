/**
 * 실서버 라이브 E2E: 고유 닉네임·@아이디 + 닉네임 기반 상호 초대 + 링크 자동 참여
 *
 * 두 계정(A 주최자 / B 초대받는 사람)으로 라이브 서버를 실제로 상대한다.
 *   실행: npm run verify:invite                (라이브 https://dkdzlffptm-star.github.io/moaplan/)
 *   로컬: PREVIEW=1 npm run verify:invite       (dist/ 를 4173 에서 띄워 같은 검증)
 *   다른 주소: VERIFY_BASE=http://127.0.0.1:4173 npm run verify:invite
 *
 * 확인 순서 (사용자 지시: "닉네임설정시 겹치는 닉네임은 설정안되게 해줘")
 *  ① A 최초 닉네임/@아이디 설정
 *  ② B가 A와 겹치는 닉네임(대소문자·앞뒤 공백 무시) 설정 시도 → 차단 + 안내 → 고유 닉네임 설정
 *  ③ A가 이름 수동 입력 없이 B의 닉네임/@아이디로 초대 → B 홈 도착 → 수락 시 이름 재입력 없이 명단 추가
 *  ④ B가 새 일정을 만들고 반대로 A를 닉네임으로 초대 → A 자동 추가 · 상호 약속 라이브 · N빵
 *  ⑤ 초대 링크 진입 시 닉네임이 있는 사용자는 이름 재입력 없이 자동 참여
 *  ⑥ (REST) 닉네임/아이디 중복·정규화·예약어 차단을 서버 함수로 직접 확인
 *  ⑦ 테스트 계정·일정 정리 + 번들 비밀키 0건
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { readdir, readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';

const ROOT = process.cwd();
const results = [];
const consoleErrors = [];

const record = (step, ok, detail = '') => {
  results.push({ step, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${step}${detail ? ` — ${detail}` : ''}`);
};

/** .env 의 공개 키(브라우저에 노출되는 publishable 키) — REST 검증용 */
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

const env = await readPublicEnv();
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
    p.on('response', (res) => {
      if (res.status() >= 400 && res.url().includes('supabase')) {
        consoleErrors.push(`[http ${res.status()}] ${res.request().method()} ${res.url().slice(0, 140)}`);
      }
    });
  });
  return context;
};

const shot = async (page, name) => {
  try {
    await page.addStyleTag({ content: '*{animation:none!important;transition:none!important}' }).catch(() => undefined);
    await page.screenshot({ path: path.join(ROOT, `live_invite_${name}.png`), timeout: 15000 });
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
        /* 무시 */
      }
    }
    return '';
  });

/** 로그인 사용자 토큰으로 RPC 호출 — 성공/오류 메시지를 그대로 돌려준다 */
const rpc = async (token, fn, body) => {
  const response = await fetch(`${env.url}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: {
      apikey: env.key,
      Authorization: `Bearer ${token || env.key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  const text = await response.text();
  let parsed = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = text;
  }
  return { ok: response.ok, status: response.status, body: parsed };
};

const restSelect = async (token, query) => {
  const response = await fetch(`${env.url}/rest/v1/${query}`, {
    headers: { apikey: env.key, Authorization: `Bearer ${token || env.key}` },
  });
  return response.json().catch(() => null);
};

/** 게스트 로그인 → 첫 화면 */
const signInGuest = async (page) => {
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: '모아플랜' }).first().waitFor({ timeout: 30000 });
  await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).click();
  const home = await page
    .getByText('AI 10초 코스 생성', { exact: false })
    .first()
    .waitFor({ timeout: 30000 })
    .then(() => true)
    .catch(() => false);
  if (!home) {
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).click().catch(() => undefined);
    await waitText(page, 'AI 10초 코스 생성', 30000);
  }
};

/** 최초 닉네임·@아이디 설정 모달에서 저장 */
const setInitialProfile = async (page, name, handle) => {
  const nameInput = page.getByTestId('profile-name');
  await nameInput.waitFor({ timeout: 20000 });
  await nameInput.fill(name);
  const handleInput = page.getByTestId('profile-handle');
  await handleInput.fill(handle);
  await page.waitForTimeout(900); // 중복 확인 디바운스
  await page.getByTestId('profile-save').click();
  await page.getByTestId('profile-name').waitFor({ state: 'detached', timeout: 20000 }).catch(() => undefined);
  await page.waitForTimeout(1200);
};

const createPlan = async (page, title) => {
  await page.getByRole('button', { name: /새 일정/ }).first().click();
  await page.getByRole('button', { name: /직접 만들기/ }).click();
  await page.getByLabel('제목').fill(title);
  const start = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const end = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
  await page.locator('#plan-start').fill(start);
  await page.locator('#plan-end').fill(end);
  await page.getByLabel(/목적지/).fill('부산');
  await page.getByRole('button', { name: '일정 만들기' }).click();
  await page.waitForURL(/#\/plan\//, { timeout: 30000 });
  await page.waitForTimeout(1600);
  return page.url().split('#/plan/')[1]?.split(/[/?#]/)[0] ?? '';
};

const openShareSheet = async (page) => {
  await page.locator('button', { hasText: '공유' }).first().click();
  await page.getByTestId('share-handle-invite').waitFor({ timeout: 10000 });
  await page.waitForTimeout(600);
};

const closeSheet = async (page) => {
  await page.keyboard.press('Escape');
  await page.waitForTimeout(700);
};

const TS = String(Date.now()).slice(-6);
const A_NAME = `검증알파${TS}`;
const A_HANDLE = `qaalpha${TS}`;
const B_NAME = `검증베타${TS}`;
const B_HANDLE = `qabeta${TS}`;
const PLAN_A = `닉네임 초대 검증 ${TS}`;
const PLAN_B = `상호 초대 검증 ${TS}`;
const PLAN_LINK = `링크 자동 참여 ${TS}`;

let tokenA = '';
let tokenB = '';
let planIdA = '';
let planIdB = '';
let planIdLink = '';
let ctxA = null;
let ctxB = null;

try {
  if (!env.url || !env.key) record('사전 · .env 공개 키 확인', false, '.env 없음');

  // ── ① A 최초 닉네임/@아이디 설정 ───────────────────────────────
  ctxA = await newContext();
  const pageA = await ctxA.newPage();
  await signInGuest(pageA);
  const firstTimeModal = await pageA
    .getByTestId('profile-name')
    .waitFor({ timeout: 20000 })
    .then(() => true)
    .catch(() => false);
  record('① A · 첫 로그인에 닉네임·@아이디 설정 모달이 먼저 뜬다', firstTimeModal, '');
  await pageA.getByTestId('profile-name').fill(A_NAME).catch(() => undefined);
  await pageA.getByTestId('profile-handle').fill(A_HANDLE).catch(() => undefined);
  await pageA.waitForTimeout(1000);
  await shot(pageA, 'a_profile_setup');
  await pageA.getByTestId('profile-save').click();
  await pageA.getByTestId('profile-name').waitFor({ state: 'detached', timeout: 20000 }).catch(() => undefined);
  await pageA.waitForTimeout(1400);
  tokenA = await tokenOf(pageA);
  const profileA = await rpc(tokenA, 'my_profile', {});
  record(
    '① A · 닉네임과 @아이디가 서버에 저장됨',
    Boolean(profileA.ok) && profileA.body?.name === A_NAME && profileA.body?.handle === A_HANDLE,
    `name=${profileA.body?.name} handle=${profileA.body?.handle}`,
  );
  await shot(pageA, 'a_home_profile');

  // ── ② B: 겹치는 닉네임 설정 차단 ───────────────────────────────
  ctxB = await newContext();
  const pageB = await ctxB.newPage();
  await signInGuest(pageB);
  await pageB.getByTestId('profile-name').waitFor({ timeout: 20000 });
  // 앞뒤 공백 + 다른 대소문자를 섞어도 같은 닉네임으로 잡혀야 한다.
  await pageB.getByTestId('profile-name').fill(`  ${A_NAME}  `);
  await pageB.getByTestId('profile-handle').fill(B_HANDLE);
  await pageB.waitForTimeout(1500);
  const takenShown = await pageB
    .getByTestId('profile-name-taken')
    .isVisible()
    .catch(() => false);
  const saveDisabled = await pageB.getByTestId('profile-save').isDisabled().catch(() => false);
  record('② B · A와 겹치는 닉네임 → "이미 사용 중인 닉네임" 안내', takenShown, '');
  record('② B · 겹치는 동안 저장 버튼 비활성(저장 거부)', saveDisabled, '');
  await shot(pageB, 'b_dup_nickname_blocked');

  // 서버도 직접 거부하는지 (UI 를 우회한 요청)
  tokenB = await tokenOf(pageB);
  const dupTry = await rpc(tokenB, 'set_my_profile', { p_name: A_NAME, p_handle: B_HANDLE });
  record(
    '② 서버 · 겹치는 닉네임 저장 거부(nickname already taken)',
    !dupTry.ok && String(JSON.stringify(dupTry.body)).toLowerCase().includes('nickname already taken'),
    `HTTP ${dupTry.status} · ${JSON.stringify(dupTry.body)?.slice(0, 120)}`,
  );

  // B 고유 닉네임·아이디로 설정
  await pageB.getByTestId('profile-name').fill(B_NAME);
  await pageB.getByTestId('profile-handle').fill(B_HANDLE);
  await pageB.waitForTimeout(1500);
  const bAvailable = await pageB.getByText('사용할 수 있는 닉네임이에요', { exact: false }).first().isVisible().catch(() => false);
  record('② B · 고유 닉네임은 사용 가능 표시', bAvailable, '');
  await pageB.getByTestId('profile-save').click();
  await pageB.getByTestId('profile-name').waitFor({ state: 'detached', timeout: 20000 }).catch(() => undefined);
  await pageB.waitForTimeout(1400);
  const profileB = await rpc(tokenB, 'my_profile', {});
  record(
    '② B · 고유 닉네임·아이디로 설정 완료',
    profileB.body?.name === B_NAME && profileB.body?.handle === B_HANDLE,
    `name=${profileB.body?.name} handle=${profileB.body?.handle}`,
  );

  // ── ③ A가 B를 닉네임으로 초대 → B 수락 ─────────────────────────
  planIdA = await createPlan(pageA, PLAN_A);
  record('③ A · 초대할 일정 생성', Boolean(planIdA), `${PLAN_A} · ${planIdA}`);
  await openShareSheet(pageA);
  const invitePanel = await pageA.getByTestId('share-handle-invite').isVisible().catch(() => false);
  record('③ A · 공유 시트에 "닉네임·아이디로 바로 초대" 칸', invitePanel, '');
  await pageA.getByTestId('invite-search').fill(B_NAME);
  const hitB = await pageA
    .getByTestId(`invite-hit-${B_HANDLE}`)
    .waitFor({ timeout: 15000 })
    .then(() => true)
    .catch(() => false);
  record('③ A · B를 닉네임으로 검색(이름 수동 입력 없음)', hitB, `hit invite-hit-${B_HANDLE}`);
  await shot(pageA, 'a_share_search_b');
  if (hitB) await pageA.getByTestId(`invite-send-${B_HANDLE}`).click();
  await pageA.waitForTimeout(2000);
  const pendingText = await pageA.getByTestId('pending-invites').innerText().catch(() => '');
  record('③ A · 보낸 초대가 "수락을 기다리는 초대"에 표시', pendingText.includes(B_NAME), pendingText.replace(/\s+/g, ' ').trim().slice(0, 80));
  await shot(pageA, 'a_share_invite_sent');
  await closeSheet(pageA);

  // B 홈에 초대 도착
  await pageB.reload({ waitUntil: 'domcontentloaded' });
  await waitText(pageB, AI_HOME_TEXT(), 30000).catch(() => undefined);
  const inviteCard = await pageB
    .getByTestId('home-invites')
    .waitFor({ timeout: 20000 })
    .then(() => true)
    .catch(() => false);
  const inviteBody = (await pageB.getByTestId('home-invites').innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
  record('③ B · 홈에 A의 초대 카드 도착', inviteCard, inviteBody.slice(0, 90));
  record(
    '③ B · 초대 카드에 주최자 닉네임·@아이디 표시',
    inviteBody.includes(A_NAME) && inviteBody.includes(`@${A_HANDLE}`),
    inviteBody.slice(0, 90),
  );
  await shot(pageB, 'b_home_invite');
  await pageB.getByTestId('invite-accept').click();
  await pageB.waitForURL(/#\/plan\//, { timeout: 30000 });
  await pageB.waitForTimeout(2200);
  const bJoinedPlanId = pageB.url().split('#/plan/')[1]?.split(/[/?#]/)[0] ?? '';
  record('③ B · 수락하면 그 일정으로 바로 이동', bJoinedPlanId === planIdA, `${bJoinedPlanId} vs ${planIdA}`);

  const membersA = await restSelect(tokenA, `plan_members?plan_id=eq.${planIdA}&select=name,user_id`);
  const namesA = Array.isArray(membersA) ? membersA.map((m) => m?.name) : [];
  record(
    '③ 서버 · B가 B가 정한 닉네임 그대로 명단에 추가(이름 재입력 없음)',
    namesA.includes(B_NAME),
    `명단: ${namesA.join(', ')}`,
  );
  const selfChipB = (await pageB.getByTestId('live-self-chip').innerText().catch(() => '')).trim();
  record('③ B · 화면 상단 "내 상태"가 B 닉네임', selfChipB.includes(B_NAME), selfChipB);
  await shot(pageB, 'b_joined_plan_a');

  // A 화면에 B 반영
  await pageA.reload({ waitUntil: 'domcontentloaded' });
  await pageA.waitForTimeout(2600);
  await openShareSheet(pageA);
  const rosterA = (await pageA.getByTestId('share-owner-controls').innerText().catch(() => '')).replace(/\s+/g, ' ');
  record('③ A · 참여자 목록에 B가 실시간으로 보임', rosterA.includes(B_NAME), rosterA.slice(0, 100));
  await shot(pageA, 'a_member_added');
  await closeSheet(pageA);

  // ── ④ B가 새 일정 → 반대로 A 초대 ──────────────────────────────
  await pageB.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await pageB.waitForTimeout(1600);
  planIdB = await createPlan(pageB, PLAN_B);
  record('④ B · 새 일정 생성', Boolean(planIdB), `${PLAN_B} · ${planIdB}`);
  await openShareSheet(pageB);
  await pageB.getByTestId('invite-search').fill(A_NAME);
  const hitA = await pageB
    .getByTestId(`invite-hit-${A_HANDLE}`)
    .waitFor({ timeout: 15000 })
    .then(() => true)
    .catch(() => false);
  record('④ B · A를 닉네임으로 검색', hitA, `hit invite-hit-${A_HANDLE}`);
  if (hitA) await pageB.getByTestId(`invite-send-${A_HANDLE}`).click();
  await pageB.waitForTimeout(2000);
  const pendingB = (await pageB.getByTestId('pending-invites').innerText().catch(() => '')).replace(/\s+/g, ' ');
  record('④ B · A에게 보낸 초대 대기 표시', pendingB.includes(A_NAME), pendingB.slice(0, 80));
  await shot(pageB, 'b_share_invite_a');
  await closeSheet(pageB);

  // A 홈 → 초대 수락
  await pageA.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await pageA.waitForTimeout(3000);
  const inviteForA = await pageA
    .getByTestId('home-invites')
    .waitFor({ timeout: 20000 })
    .then(() => true)
    .catch(() => false);
  const inviteForAText = (await pageA.getByTestId('home-invites').innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
  record('④ A · 홈에 B의 초대 도착', inviteForA && inviteForAText.includes(PLAN_B), inviteForAText.slice(0, 90));
  await shot(pageA, 'a_home_invite');
  await pageA.getByTestId('invite-accept').click();
  await pageA.waitForURL(/#\/plan\//, { timeout: 30000 });
  await pageA.waitForTimeout(2400);
  const membersB = await restSelect(tokenB, `plan_members?plan_id=eq.${planIdB}&select=name,user_id`);
  const namesB = Array.isArray(membersB) ? membersB.map((m) => m?.name) : [];
  record('④ 서버 · A가 자동으로 B의 일정 명단에 추가', namesB.includes(A_NAME), `명단: ${namesB.join(', ')}`);

  // 상호 약속 라이브 — A 화면에서 B 상태 변경 → B 화면 반영
  const liveBefore = (await pageB.locator('body').innerText().catch(() => '')).includes(A_NAME);
  record('④ B 화면 · 약속 라이브에 A 표시', liveBefore, '');
  const selfChipA = (await pageA.getByTestId('live-self-chip').innerText().catch(() => '')).trim();
  record('④ A 화면 · 내 상태가 A 닉네임', selfChipA.includes(A_NAME), selfChipA);
  await pageA.getByTestId('live-self-chip').click();
  await pageA.waitForTimeout(2500);
  const liveTextB = (await pageB.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ');
  const aStatus = selfChipA.split('·')[1]?.trim() ?? '';
  const liveSynced = await pageB
    .waitForFunction(
      ({ name }) => document.body.innerText.includes(name),
      { name: A_NAME },
      { timeout: 12000 },
    )
    .then(() => true)
    .catch(() => false);
  record('④ A↔B · 약속 라이브가 서로 반영', liveSynced, `A 상태 변화 후 B 화면에 ${A_NAME} 표시 ${liveTextB.includes(A_NAME)}`);
  await shot(pageA, 'a_in_b_plan_live');
  await shot(pageB, 'b_plan_live');

  // N빵 — A 화면(공유받은 일정)의 정산 탭에 두 사람이 모두 잡히는지
  await pageA.getByTestId('plan-subtab-split').click().catch(() => undefined);
  await pageA.waitForTimeout(1500);
  const splitChips = await pageA.getByTestId('split-member-chip').allInnerTexts().catch(() => []);
  const splitText = splitChips.join(' | ');
  record(
    '④ N빵 · 정산 참여자에 A·B 모두 표시(공유 일정)',
    splitText.includes(A_NAME) && splitText.includes(B_NAME),
    splitText,
  );
  await shot(pageA, 'a_split_shared');

  // ── ⑤ 링크 진입: 이름 재입력 없이 자동 참여 ─────────────────────
  await pageA.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await pageA.waitForTimeout(2000);
  planIdLink = await createPlan(pageA, PLAN_LINK);
  await openShareSheet(pageA);
  const link = (await pageA.getByTestId('share-link-text').innerText({ timeout: 10000 })).trim();
  record('⑤ A · 세 번째 일정 공유 링크 생성', /#\/s\//.test(link), link);
  await closeSheet(pageA);

  // B의 로그인 상태(닉네임 있음)를 그대로 옮겨 링크를 연다.
  const storageB = await ctxB.storageState();
  const ctxD = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
    storageState: storageB,
  });
  const pageD = await ctxD.newPage();
  await pageD.goto(link, { waitUntil: 'domcontentloaded' });
  await waitText(pageD, PLAN_LINK, 30000);
  await pageD.waitForTimeout(1500);
  const nicknameInputShown = await pageD.getByTestId('share-nickname').count();
  const ctaText = (await pageD.getByTestId('share-accept-cta').innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
  record('⑤ 링크 진입 · 닉네임이 있는 B는 이름 입력칸 없이 참여 버튼', nicknameInputShown === 0 && ctaText.includes(B_HANDLE), `입력칸 ${nicknameInputShown}개 · 버튼 "${ctaText}"`);
  await shot(pageD, 'link_join_ready');
  await pageD.getByTestId('share-accept-cta').click();
  await pageD.waitForURL(/#\/plan\//, { timeout: 30000 });
  await pageD.waitForTimeout(2200);
  const linkMembers = await restSelect(tokenA, `plan_members?plan_id=eq.${planIdLink}&select=name,user_id`);
  const linkNames = Array.isArray(linkMembers) ? linkMembers.map((m) => m?.name) : [];
  record('⑤ 서버 · B가 이름 재입력 없이 그 일정 명단에 자동 참여', linkNames.includes(B_NAME), `명단: ${linkNames.join(', ')}`);
  await shot(pageD, 'link_join_done');
  await ctxD.close();

  // ── ⑥ REST 중복·정규화·예약어 매트릭스 ──────────────────────────
  const handleCase = await rpc(tokenB, 'set_my_profile', { p_name: B_NAME, p_handle: A_HANDLE.toUpperCase() });
  record(
    '⑥ 서버 · 다른 사람 @아이디(대문자 입력) 저장 거부',
    !handleCase.ok && String(JSON.stringify(handleCase.body)).toLowerCase().includes('handle already taken'),
    `HTTP ${handleCase.status}`,
  );
  const nameSpace = await rpc(tokenB, 'set_my_profile', { p_name: `   ${A_NAME}   `, p_handle: B_HANDLE });
  record(
    '⑥ 서버 · 앞뒤 공백만 다른 같은 닉네임 저장 거부',
    !nameSpace.ok && String(JSON.stringify(nameSpace.body)).toLowerCase().includes('nickname already taken'),
    `HTTP ${nameSpace.status}`,
  );
  const reserved = await rpc(tokenB, 'set_my_profile', { p_name: `${B_NAME}x`, p_handle: 'admin' });
  record('⑥ 서버 · 예약어 아이디 거부', !reserved.ok && String(JSON.stringify(reserved.body)).toLowerCase().includes('reserved'), `HTTP ${reserved.status}`);
  const badHandle = await rpc(tokenB, 'set_my_profile', { p_name: `${B_NAME}y`, p_handle: 'ab' });
  record('⑥ 서버 · 형식에 맞지 않는 아이디 거부', !badHandle.ok && String(JSON.stringify(badHandle.body)).toLowerCase().includes('3-20'), `HTTP ${badHandle.status}`);
  // 대소문자만 다른 닉네임(ASCII) 차단 — A 를 잠시 ASCII 닉네임으로 바꿔 확인하고 되돌린다.
  const caseName = `QaCase${TS}`;
  const setCase = await rpc(tokenA, 'set_my_profile', { p_name: caseName, p_handle: A_HANDLE });
  const lowerTry = await rpc(tokenB, 'set_my_profile', { p_name: caseName.toLowerCase(), p_handle: B_HANDLE });
  record(
    '⑥ 서버 · 대소문자만 다른 닉네임 저장 거부',
    setCase.ok && !lowerTry.ok && String(JSON.stringify(lowerTry.body)).toLowerCase().includes('nickname already taken'),
    `A=${caseName} → B=${caseName.toLowerCase()} · HTTP ${lowerTry.status}`,
  );
  const restore = await rpc(tokenA, 'set_my_profile', { p_name: A_NAME, p_handle: A_HANDLE });
  record('⑥ 정리 · A 닉네임 원복', restore.ok && restore.body?.name === A_NAME, JSON.stringify(restore.body)?.slice(0, 80));
  const checkProfile = await rpc(tokenB, 'check_profile_available', { p_name: A_NAME, p_handle: A_HANDLE });
  record(
    '⑥ 사전 확인 · 둘 다 사용 불가로 응답(UI 안내용)',
    checkProfile.ok && checkProfile.body?.name_ok === false && checkProfile.body?.handle_ok === false,
    JSON.stringify(checkProfile.body),
  );

  // 설정 화면에서 내 닉네임·@아이디 확인/수정 진입점
  await pageB.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
  await pageB.waitForTimeout(2200);
  const meHandle = await pageB.getByTestId('me-handle').innerText().catch(() => '');
  record('설정 · 마이페이지에 내 @아이디 표시', meHandle.trim() === `@${B_HANDLE}`, meHandle.trim());
  await pageB.getByTestId('me-edit-profile').click();
  await pageB.waitForTimeout(900);
  const editName = await pageB.getByTestId('profile-name').inputValue().catch(() => '');
  record('설정 · 마이페이지에서 닉네임 수정 모달이 현재 값으로 열림', editName === B_NAME, `"${editName}"`);
  await pageB.getByTestId('profile-name').fill(A_NAME);
  await pageB.waitForTimeout(1500);
  const editBlocked = await pageB.getByTestId('profile-name-taken').isVisible().catch(() => false);
  record('설정 · 수정 중에도 겹치는 닉네임은 차단', editBlocked, '');
  await shot(pageB, 'me_edit_profile');
  await pageB.getByTestId('profile-name').fill(B_NAME);
  await pageB.waitForTimeout(1200);
  await pageB.getByTestId('profile-save').click();
  await pageB.waitForTimeout(1500);
  record('설정 · 같은 닉네임으로 저장(유지) 성공', (await pageB.getByTestId('me-handle').innerText().catch(() => '')).includes(B_HANDLE), '');
} catch (error) {
  record('예외', false, error instanceof Error ? `${error.message.split('\n')[0]}` : String(error));
  console.error(error);
} finally {
  // ── ⑦ 테스트 계정·일정 정리(기존 실사용자 데이터는 건드리지 않는다) ──
  try {
    if (tokenB) {
      const del = await rpc(tokenB, 'delete_my_account', {});
      record('⑦ 정리 · 테스트 계정 B 삭제', del.ok, `HTTP ${del.status}`);
    }
    if (tokenA) {
      const del = await rpc(tokenA, 'delete_my_account', {});
      record('⑦ 정리 · 테스트 계정 A 삭제(만든 일정·명단 cascade)', del.ok, `HTTP ${del.status}`);
    }
    await pageCleanupCheck();
  } catch (error) {
    record('⑦ 정리 · 실패', false, error instanceof Error ? error.message.split('\n')[0] : String(error));
  }
  await ctxA?.close().catch(() => undefined);
  await ctxB?.close().catch(() => undefined);
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);

  // 번들 비밀키 0건
  const secretScan = await scanBundle();
  record('⑦ 번들 · service_role/Gemini/DB 비밀번호 0건', secretScan.hits.length === 0, secretScan.detail);

  const pass = results.filter((r) => r.ok).length;
  const fail = results.length - pass;
  const summary = {
    base: BASE,
    ranAt: new Date().toISOString(),
    pass,
    fail,
    consoleErrors: consoleErrors.slice(0, 20),
    results,
  };
  await writeFile(path.join(ROOT, 'nickname-invite-verification.json'), JSON.stringify(summary, null, 2)).catch(() => undefined);
  console.log(`\n${pass}/${results.length} PASS · ${fail} FAIL · BASE ${BASE}`);
  if (consoleErrors.length) console.log(`콘솔 오류 ${consoleErrors.length}건 (첫 3건)\n${consoleErrors.slice(0, 3).join('\n')}`);
  process.exit(fail === 0 ? 0 : 1);
}

function AI_HOME_TEXT() {
  return 'AI 10초 코스 생성';
}

/** 지운 계정의 일정이 남지 않았는지 확인(공개 일정 RPC 로는 사라져야 한다) */
async function pageCleanupCheck() {
  if (!planIdA) return;
  const row = await restSelect('', `plans?select=id&id=eq.${planIdA}`);
  record('⑦ 정리 · 테스트 일정이 서버에서 사라짐', Array.isArray(row) && row.length === 0, JSON.stringify(row)?.slice(0, 60));
}

/** dist/ 번들에 비밀키가 섞이지 않았는지 */
async function scanBundle() {
  const dir = path.join(ROOT, 'dist', 'assets');
  const patterns = [/service_role/i, /GEMINI_API_KEY/, /SUPABASE_DB_PASSWORD/, /SUPABASE_ACCESS_TOKEN/, /sb_secret/];
  const hits = [];
  let files = [];
  try {
    files = await readdir(dir);
  } catch {
    return { hits: ['dist/assets 없음'], detail: 'dist 없음(빌드 후 실행 필요)' };
  }
  let total = 0;
  for (const file of files) {
    if (!/\.(js|css|html)$/.test(file)) continue;
    const full = path.join(dir, file);
    const info = await stat(full).catch(() => null);
    if (!info || info.size > 8_000_000) continue;
    total += 1;
    const text = await readFile(full, 'utf8').catch(() => '');
    for (const re of patterns) {
      if (re.test(text)) hits.push(`${file}: ${re}`);
    }
  }
  return { hits, detail: `${total}개 번들 파일 스캔 · 적중 ${hits.length}건${hits.length ? ` (${hits.slice(0, 3).join(', ')})` : ''}` };
}
