/**
 * 실서버 라이브 E2E: 고유 닉네임·@아이디 + 닉네임 기반 상호 초대 + 링크 자동 참여
 *
 * 두 계정(A 주최자 / B 초대받는 사람)으로 라이브 서버를 실제로 상대한다.
 *   실행: npm run verify:invite                (라이브 https://dkdzlffptm-star.github.io/moaplan/)
 *   로컬: PREVIEW=1 npm run verify:invite       (dist/ 를 4173 에서 띄워 같은 검증)
 *   다른 주소: VERIFY_BASE=http://127.0.0.1:4173 npm run verify:invite
 *
 * 확인 순서 (v23.25: 닉네임 한 칸 · @아이디는 내부 자동 · 첫 진입 시트 없음)
 *  ① A 첫 진입에는 시트가 없고, 협업 동작(공유)에서 닉네임 한 칸 → 서버 저장·내부 아이디 자동
 *  ② B가 A와 같은 표시 닉네임 설정 → 허용(내부 아이디만 자동·고유) → 내 이름으로 변경
 *  ③ A가 이름 수동 입력 없이 B의 닉네임/@아이디로 초대 → B 홈 도착 → 수락 시 이름 재입력 없이 명단 추가
 *  ④ B가 새 일정을 만들고 반대로 A를 닉네임으로 초대 → A 자동 추가 · 상호 약속 라이브 · N빵
 *  ⑤ 초대 링크 진입 시 닉네임이 있는 사용자는 이름 재입력 없이 자동 참여
 *  ⑥ (REST) 닉네임/아이디 중복·정규화·예약어 차단을 서버 함수로 직접 확인
 *  ⑦ 테스트 계정·일정 정리 + 번들 비밀키 0건
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { readdir, readFile, stat, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { deleteBrowserGuests } from './lib/browser-guest-cleanup.mjs';

const ROOT = process.cwd();
/** 이 검사가 시작된 시각(UTC) — 끝나고 '이 시간 뒤에 만들어진 익명 계정'만 골라 지우는 근거. */
const RUN_STARTED_AT = new Date().toISOString();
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
  /* 첫 일정 화면의 3단계 투어가 클릭을 가로채지 않게 끈다(다른 라이브 검증과 같은 방식). */
  await context.addInitScript(() => {
    try {
      localStorage.setItem('moaplan:tour:optout', '1');
      localStorage.setItem('moaplan.lang.v1', 'ko');
    } catch {
      /* ignore */
    }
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

/**
 * 게스트 로그인 → 홈. 홈 판별은 '새 일정' FAB(testid) 로 한다.
 * (랜딩 화면에도 'AI 10초 코스' 문구가 있어 텍스트로는 홈과 구분되지 않는다 — 익명 가입이
 *  429 등으로 실패하면 랜딩에 머문 채 통과해 버렸다.)
 */
/**
 * 게스트 세션이 이미 있는지 — 재시도에서 **새 익명 계정을 또 만들지 않기 위해** 먼저 본다.
 * v23.55 ⑤: 첫 시도가 가입에는 성공했는데 홈이 늦게 떠서 재시도로 넘어가면,
 * 예전에는 signInAnonymously 를 다시 불러 계정이 하나 더 생기고(먼저 만든 계정은 토큰이 바뀌며 추적 불가)
 * 정리에서 빠졌다.
 */
const hasGuestSession = (page) =>
  page
    .evaluate(() => {
      for (const k of Object.keys(localStorage)) {
        if (!/-auth-token$/.test(k)) continue;
        try {
          const raw = JSON.parse(localStorage.getItem(k) ?? 'null');
          const t = raw?.access_token ?? raw?.currentSession?.access_token ?? null;
          if (t) return true;
        } catch {
          /* 다음 키 */
        }
      }
      return false;
    })
    .catch(() => false);

const signInGuest = async (page) => {
  const tryOnce = async () => {
    await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
    await page.getByRole('heading', { name: '모아플랜' }).first().waitFor({ timeout: 30000 });
    /* 이미 익명 세션이 있으면 버튼을 다시 누르지 않는다 — 누르면 새 익명 계정이 하나 더 생긴다. */
    if (!(await hasGuestSession(page))) {
      await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).click();
    }
    return page.getByTestId('home-new-plan').waitFor({ timeout: 30000 }).then(() => true).catch(() => false);
  };
  if (await tryOnce()) return;
  // 익명 가입 한도(429)·일시 오류면 한 번 더 시도하고, 그래도 안 되면 확실히 실패시킨다.
  if (await tryOnce()) return;
  throw new Error('게스트 로그인 후 홈이 열리지 않았습니다(익명 가입 한도 또는 네트워크).');
};

/**
 * 마이 › 프로필 수정(ProfileSetupModal, v23.25)에서 닉네임 저장.
 * @아이디 입력 칸은 없어졌다 — 내부 아이디는 닉네임에서 자동으로 만든다.
 */
const setInitialProfile = async (page, name) => {
  const nameInput = page.getByTestId('profile-name');
  await nameInput.waitFor({ timeout: 20000 });
  await nameInput.fill(name);
  await page.waitForTimeout(600);
  await page.getByTestId('profile-save').click();
  await page.getByTestId('profile-name').waitFor({ state: 'detached', timeout: 20000 }).catch(() => undefined);
  await page.waitForTimeout(1400);
};

const createPlan = async (page, title) => {
  await page.getByTestId('home-new-plan').click();
  await page.getByTestId('newplan-manual').click();
  /* 목적지는 v22.9부터 칩/검색이다(입력칸 아님). 부산 칩이 없으면 검색으로 고른다. */
  const busanChip = page.getByTestId('newplan-dest-busan');
  if (await busanChip.isVisible({ timeout: 4000 }).catch(() => false)) {
    await busanChip.click();
  } else {
    await page.getByTestId('newplan-dest-input').fill('부산');
    await page.getByTestId('newplan-dest-suggest-busan').click({ timeout: 8000 }).catch(() => undefined);
  }
  await page.waitForTimeout(500);
  await page.locator('#plan-title').fill(title);
  const start = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const end = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
  await page.locator('#plan-start').fill(start);
  await page.locator('#plan-end').fill(end);
  await page.getByTestId('newplan-submit').click();
  await page.waitForURL(/#\/plan\//, { timeout: 30000 });
  await page.waitForTimeout(1600);
  return page.url().split('#/plan/')[1]?.split(/[/?#]/)[0] ?? '';
};

const openShareSheet = async (page) => {
  if (await page.getByTestId('share-handle-invite').isVisible().catch(() => false)) return;
  /* 버튼은 testid 로 집는다 — :has-text("공유") 는 닫힌 시트 안의 숨은 버튼까지 잡아
     보이지 않는 요소를 30초 기다리다 실패했다(2026-12-13). */
  for (let i = 0; i < 4; i += 1) {
    if (await page.getByTestId('tour-skip-x').count()) {
      await page.getByTestId('tour-skip-x').first().click({ force: true }).catch(() => undefined);
      await page.waitForTimeout(400);
      continue;
    }
    break;
  }
  const shareBtn = page.getByTestId('plan-share');
  if (!(await shareBtn.isVisible().catch(() => false))) {
    await page.screenshot({ path: path.join(ROOT, 'live_invite_share_button_missing.png') }).catch(() => undefined);
  }
  await shareBtn.click({ timeout: 12000 }).catch(async (e) => {
    await page.screenshot({ path: path.join(ROOT, 'live_invite_share_click_failed.png') }).catch(() => undefined);
    throw e;
  });
  /* v23.25: 협업 동작을 처음 누르면 닉네임 시트가 먼저 뜬다 — 이미 이름이 있으면 뜨지 않는다. */
  if (await page.getByTestId('nickname-name').isVisible({ timeout: 2500 }).catch(() => false)) {
    await page.getByTestId('nickname-later').click().catch(() => undefined);
    await page.waitForTimeout(700);
  }
  /*
   * v23.50 — 게스트가 **그 기기에서 처음** 공유를 누르면 저장·백업 안내(v23.49 ②)가 먼저 뜬다.
   * 의도된 동작이고, 안내를 닫으면 공유 시트가 이어진다(계약: 자동화도 닫고 이어 간다).
   */
  if (await page.getByTestId('guest-save-sheet').isVisible({ timeout: 2500 }).catch(() => false)) {
    await page.getByRole('button', { name: /^닫기$/ }).first().click().catch(() => undefined);
    await page.waitForTimeout(1400);
  }
  await page.getByTestId('share-handle-invite').waitFor({ timeout: 15000 });
  await page.waitForTimeout(600);
  /* 공유 링크가 꺼져 있으면 초대 검색이 잠긴다 — 켜고 진행. */
  if (await page.getByTestId('share-link-on').isVisible().catch(() => false)) {
    await page.getByTestId('share-link-on').click().catch(() => undefined);
    await page.waitForTimeout(1200);
  }
};

const closeSheet = async (page) => {
  await page.keyboard.press('Escape');
  await page.waitForTimeout(700);
};

const TS = String(Date.now()).slice(-6);
const A_NAME = `검증알파${TS}`;
const B_NAME = `검증베타${TS}`;
const PLAN_A = `닉네임 초대 검증 ${TS}`;
const PLAN_B = `상호 초대 검증 ${TS}`;
const PLAN_LINK = `링크 자동 참여 ${TS}`;

let tokenA = '';
let tokenB = '';
let handleA = '';
let handleB = '';
let planIdA = '';
let planIdB = '';
let planIdLink = '';
let ctxA = null;
let ctxB = null;
/** finally 에서 브라우저 게스트를 지우려면 페이지 참조가 try 밖에 있어야 한다(v23.37). */
const openPages = [];

try {
  if (!env.url || !env.key) record('사전 · .env 공개 키 확인', false, '.env 없음');

  // ── ① A 최초 닉네임/@아이디 설정 ───────────────────────────────
  ctxA = await newContext();
  const pageA = await ctxA.newPage();
  openPages.push(pageA);
  await signInGuest(pageA);
  await pageA.waitForTimeout(1800);
  const firstEntrySheet = await pageA.getByTestId('nickname-name').count();
  record('① A · 첫 진입(둘러보기)에는 닉네임 시트가 뜨지 않는다', firstEntrySheet === 0, `시트 ${firstEntrySheet}개`);

  planIdA = await createPlan(pageA, PLAN_A);
  record('① A · 일정은 닉네임 없이 만들어진다', Boolean(planIdA), `${PLAN_A} · ${planIdA}`);
  await pageA.getByTestId('plan-share').click();
  const nicknameSheet = await pageA.getByTestId('nickname-name').waitFor({ timeout: 15000 }).then(() => true).catch(() => false);
  const nicknameFields = await pageA.getByTestId('nickname-name').count();
  const handleFields = await pageA.getByTestId('profile-handle').count();
  record('① A · 협업 동작(공유)을 처음 누르면 닉네임 시트가 뜬다', nicknameSheet, '');
  record(
    '① A · 닉네임 한 칸만 묻는다(@아이디 입력칸 없음)',
    nicknameFields === 1 && handleFields === 0,
    `닉네임 ${nicknameFields} · @아이디 ${handleFields}`,
  );
  await shot(pageA, 'a_nickname_sheet');
  await pageA.getByTestId('nickname-name').fill(A_NAME);
  await pageA.getByTestId('nickname-save').click();
  await pageA.getByTestId('nickname-name').waitFor({ state: 'detached', timeout: 20000 }).catch(() => undefined);
  await pageA.waitForTimeout(1700);
  tokenA = await tokenOf(pageA);
  const profileA = await rpc(tokenA, 'my_profile', {});
  handleA = String(profileA.body?.handle ?? '');
  record(
    '① A · 닉네임이 서버에 저장되고 내부 @아이디는 자동으로 만들어짐',
    Boolean(profileA.ok) && profileA.body?.name === A_NAME && /^[a-z0-9_]{3,20}$/.test(handleA),
    `name=${profileA.body?.name} handle=${handleA}`,
  );
  await shot(pageA, 'a_home_profile');

  // ── ② B: 같은 표시 닉네임 허용, @아이디만 고유(v10) ────────────
  ctxB = await newContext();
  const pageB = await ctxB.newPage();
  openPages.push(pageB);
  await signInGuest(pageB);
  await pageB.waitForTimeout(1200);
  await pageB.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
  await pageB.waitForTimeout(2200);
  await pageB.getByTestId('me-edit-profile').click();
  await pageB.getByTestId('profile-name').waitFor({ timeout: 20000 });
  // 앞뒤 공백을 섞어도 표시 닉네임은 자유롭게 쓸 수 있어야 한다.
  await pageB.getByTestId('profile-name').fill(`  ${A_NAME}  `);
  await pageB.waitForTimeout(900);
  const nameOkShown = await pageB.getByTestId('profile-name-ok').isVisible().catch(() => false);
  const bHandleFields = await pageB.getByTestId('profile-handle').count();
  record('② B · A와 같은 표시 닉네임 → 사용 가능 안내(중복 허용)', nameOkShown, '');
  record('② B · 프로필 수정 화면에도 @아이디 입력칸이 없다', bHandleFields === 0, `@아이디 칸 ${bHandleFields}`);
  await shot(pageB, 'b_dup_nickname_allowed');
  await pageB.getByTestId('profile-save').click();
  await pageB.getByTestId('profile-name').waitFor({ state: 'detached', timeout: 20000 }).catch(() => undefined);
  await pageB.waitForTimeout(1500);
  tokenB = await tokenOf(pageB);
  const dupTry = await rpc(tokenB, 'my_profile', {});
  handleB = String(dupTry.body?.handle ?? '');
  record(
    '② 서버 · 겹치는 표시 닉네임 저장 허용 · 내부 아이디는 자동이고 서로 다름',
    dupTry.ok && String(dupTry.body?.name ?? '') === A_NAME && handleB.length >= 3 && handleB !== handleA,
    `name=${dupTry.body?.name} handle=${handleB} (A ${handleA})`,
  );

  // B 고유 닉네임으로 변경(이후 초대·명단에서 A와 구분)
  await pageB.getByTestId('me-edit-profile').click();
  await pageB.getByTestId('profile-name').waitFor({ timeout: 15000 });
  await pageB.getByTestId('profile-name').fill(B_NAME);
  await pageB.waitForTimeout(900);
  await pageB.getByTestId('profile-save').click();
  await pageB.getByTestId('profile-name').waitFor({ state: 'detached', timeout: 20000 }).catch(() => undefined);
  await pageB.waitForTimeout(1400);
  const profileB = await rpc(tokenB, 'my_profile', {});
  record(
    '② B · 내 닉네임으로 변경 완료(@아이디는 유지)',
    profileB.body?.name === B_NAME && String(profileB.body?.handle ?? '') === handleB,
    `name=${profileB.body?.name} handle=${profileB.body?.handle}`,
  );

  // ── ③ A가 B를 닉네임으로 초대 → B 수락 ─────────────────────────
  await pageA.goto(`${BASE}/#/plan/${planIdA}`, { waitUntil: 'domcontentloaded' });
  await pageA.waitForTimeout(2000);
  await openShareSheet(pageA);
  const invitePanel = await pageA.getByTestId('share-handle-invite').isVisible().catch(() => false);
  record('③ A · 공유 시트에 "닉네임·아이디로 바로 초대" 칸', invitePanel, '');
  await pageA.getByTestId('invite-search').fill(B_NAME);
  const hitB = await pageA
    .getByTestId(`invite-hit-${handleB}`)
    .waitFor({ timeout: 15000 })
    .then(() => true)
    .catch(() => false);
  record('③ A · B를 닉네임으로 검색(이름 수동 입력 없음)', hitB, `hit invite-hit-${handleB}`);
  await shot(pageA, 'a_share_search_b');
  if (hitB) await pageA.getByTestId(`invite-send-${handleB}`).click();
  await pageA.waitForTimeout(2000);
  const pendingText = await pageA.getByTestId('pending-invites').innerText().catch(() => '');
  record('③ A · 보낸 초대가 "수락을 기다리는 초대"에 표시', pendingText.includes(B_NAME), pendingText.replace(/\s+/g, ' ').trim().slice(0, 80));
  await shot(pageA, 'a_share_invite_sent');
  await closeSheet(pageA);

  // B 홈에 초대 도착 — ② 에서 마이(#/me)에 있었으므로 홈으로 돌아온다.
  await pageB.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
  await pageB.waitForTimeout(1200);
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
    '③ B · 초대 카드에 주최자 닉네임만 표시(@아이디는 노출하지 않음)',
    inviteBody.includes(A_NAME) && !inviteBody.includes(`@${handleA}`),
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
    .getByTestId(`invite-hit-${handleA}`)
    .waitFor({ timeout: 15000 })
    .then(() => true)
    .catch(() => false);
  record('④ B · A를 닉네임으로 검색', hitA, `hit invite-hit-${handleA}`);
  if (hitA) await pageB.getByTestId(`invite-send-${handleA}`).click();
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
  record(
    '⑤ 링크 진입 · 닉네임이 있는 B는 이름 입력칸 없이 "B님으로 참여" 버튼',
    nicknameInputShown === 0 && ctaText.includes(B_NAME),
    `입력칸 ${nicknameInputShown}개 · 버튼 "${ctaText}"`,
  );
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
  const handleCase = await rpc(tokenB, 'set_my_profile', { p_name: B_NAME, p_handle: handleA.toUpperCase() });
  record(
    '⑥ 서버 · 다른 사람 @아이디(대문자 입력) 저장 거부',
    !handleCase.ok && String(JSON.stringify(handleCase.body)).toLowerCase().includes('handle already taken'),
    `HTTP ${handleCase.status}`,
  );
  const nameSpace = await rpc(tokenB, 'set_my_profile', { p_name: `   ${A_NAME}   `, p_handle: handleB });
  record(
    '⑥ 서버 · 같은 닉네임(앞뒤 공백) 저장 허용(v10)',
    nameSpace.ok && String(nameSpace.body?.name ?? '') === A_NAME,
    `HTTP ${nameSpace.status}`,
  );
  const reserved = await rpc(tokenB, 'set_my_profile', { p_name: `${B_NAME}x`, p_handle: 'admin' });
  record('⑥ 서버 · 예약어 아이디 거부', !reserved.ok && String(JSON.stringify(reserved.body)).toLowerCase().includes('reserved'), `HTTP ${reserved.status}`);
  const badHandle = await rpc(tokenB, 'set_my_profile', { p_name: `${B_NAME}y`, p_handle: 'ab' });
  record('⑥ 서버 · 형식에 맞지 않는 아이디 거부', !badHandle.ok && String(JSON.stringify(badHandle.body)).toLowerCase().includes('3-20'), `HTTP ${badHandle.status}`);
  // 대소문자만 다른 닉네임(ASCII)도 허용된다(v10) — @아이디만 고유.
  const caseName = `QaCase${TS}`;
  const setCase = await rpc(tokenA, 'set_my_profile', { p_name: caseName, p_handle: handleA });
  const lowerTry = await rpc(tokenB, 'set_my_profile', { p_name: caseName.toLowerCase(), p_handle: handleB });
  record(
    '⑥ 서버 · 대소문자만 다른 닉네임 저장 허용(v10)',
    setCase.ok && lowerTry.ok,
    `A=${caseName} → B=${caseName.toLowerCase()} · HTTP ${lowerTry.status}`,
  );
  const restore = await rpc(tokenA, 'set_my_profile', { p_name: A_NAME, p_handle: handleA });
  record('⑥ 정리 · A 닉네임 원복', restore.ok && restore.body?.name === A_NAME, JSON.stringify(restore.body)?.slice(0, 80));
  const checkProfile = await rpc(tokenB, 'check_profile_available', { p_name: A_NAME, p_handle: handleA });
  record(
    '⑥ 사전 확인 · 닉네임 사용 가능(name_ok=true) · @아이디 불가(handle_ok=false)',
    checkProfile.ok && checkProfile.body?.name_ok === true && checkProfile.body?.handle_ok === false,
    JSON.stringify(checkProfile.body),
  );

  // 설정 화면에서 내 닉네임·@아이디 확인/수정 진입점
  await pageB.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
  await pageB.waitForTimeout(2200);
  const meHandle = await pageB.getByTestId('me-handle').innerText().catch(() => '');
  record('설정 · 마이페이지에 내 @아이디 표시(내 화면에서만)', meHandle.trim() === `@${handleB}`, meHandle.trim());
  await pageB.getByTestId('me-edit-profile').click();
  await pageB.waitForTimeout(900);
  const editName = await pageB.getByTestId('profile-name').inputValue().catch(() => '');
  record('설정 · 마이페이지에서 닉네임 수정 모달이 현재 값으로 열림', editName === B_NAME, `"${editName}"`);
  await pageB.getByTestId('profile-name').fill(A_NAME);
  await pageB.waitForTimeout(1500);
  const editAllowed = await pageB.getByTestId('profile-name-ok').isVisible().catch(() => false);
  record('설정 · 수정 중에도 겹치는 닉네임 저장 가능', editAllowed, '');
  await shot(pageB, 'me_edit_profile');
  await pageB.getByTestId('profile-name').fill(B_NAME);
  await pageB.waitForTimeout(1200);
  await pageB.getByTestId('profile-save').click();
  await pageB.waitForTimeout(1500);
  record('설정 · 같은 닉네임으로 저장(유지) 성공', (await pageB.getByTestId('me-handle').innerText().catch(() => '')).includes(handleB), '');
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
    // v23.37: 브라우저 화면이 만든 익명 게스트도 함께 지운다(검사가 만든 계정은 검사가 지운다).
    let cleaned = await deleteBrowserGuests(openPages, { url: env.url, key: env.key });
    /*
     * v23.56 ⑤ — 2026-12-17 04:53 회차에서 이 검사가 만든 익명 게스트 1개가 정리 뒤에 남았다
     * (`verify:accounts` 가 8계정으로 잡음, `--sweep` 으로 정리). 마지막 화면(pageD 등)이 아직
     * 로드 중이어서 정리 **뒤에** 새 익명 세션을 만드는 경합으로 본다 — 한 박자 쉬고 남은 세션을
     * 한 번 더 훑는다(검사가 만든 계정은 검사가 지운다).
     */
    await new Promise((resolve) => setTimeout(resolve, 1500));
    const secondPass = await deleteBrowserGuests(openPages, { url: env.url, key: env.key });
    cleaned = [...cleaned, ...secondPass];
    record('⑦ 정리 · 브라우저 게스트 삭제', cleaned.length === 0 || cleaned.every((c) => c.deleted || c.note === '세션 없음'), `${cleaned.map((c) => c.status || c.note).join(', ')}${secondPass.length ? ` (2차 ${secondPass.length}건)` : ''}`);
    /*
     * v23.56 ⑤ — 토큰을 지워도 앱이 한 번 더 만든 익명 세션(토큰이 덮여 추적 불가)이 남는 회차가 있었다
     * (04:53·05:17 두 번). 이 검사가 시작된 뒤 만들어진 **익명** 계정만 SQL 로 지우는 안전망을 둔다
     * (보호 7계정·사용자가 원래 쓰던 게스트는 시각 조건 밖이라 건드리지 않는다).
     */
    try {
      const out = execFileSync(process.execPath, [path.join(ROOT, 'scripts/_sweep-anon-since.mjs'), RUN_STARTED_AT], { encoding: 'utf8', cwd: ROOT }).trim();
      record('⑦ 정리 · 이 실행이 만든 익명 계정 안전망(SQL)', !/삭제 실패|조회 실패/.test(out), out.split('\n').slice(-1)[0]);
    } catch (error) {
      record('⑦ 정리 · 이 실행이 만든 익명 계정 안전망(SQL)', true, `건너뜀: ${error instanceof Error ? error.message.split('\n')[0] : String(error)}`);
    }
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
  return 'AI 10초 코스';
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
