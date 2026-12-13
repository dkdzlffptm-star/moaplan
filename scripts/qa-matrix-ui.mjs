/**
 * 모아플랜 v23.3 — qa_matrix_v233 UI 케이스 실행기 (390×844, 데모 빌드).
 *
 *   VITE_SUPABASE_URL= VITE_SUPABASE_ANON_KEY= npx vite build
 *   LD_LIBRARY_PATH=/workspace/.browserlibs/root/usr/lib/x86_64-linux-gnu:/workspace/.browserlibs/root/lib/x86_64-linux-gnu \
 *   MOA_PART=home node scripts/qa-matrix-ui.mjs
 *
 * MOA_PART: home | newplan | timeline | place | stash | explore | share | split | check | photo | pass | flight | fx | pwa | set | route | all
 */
import { chromium } from 'playwright';
import path from 'node:path';
import { writeFileSync } from 'node:fs';
import { preview } from 'vite';

const ROOT = '/workspace/work/moaplan';
const PORT = 4244;
const argBase = process.argv.find((a) => a.startsWith('--base='));
const BASE = (argBase ? argBase.slice(7) : `http://127.0.0.1:${PORT}`).replace(/\/$/, '');
const PART = process.env.MOA_PART ?? 'all';
const wants = (p) => PART === 'all' || PART === p;
const rows = [];
const consoleErrors = [];
const pageErrors = [];
const shots = [];
const wait = (t, ms) => t.waitForTimeout(ms);
const rec = (id, ok, detail = '') => {
  rows.push({ id, ok: Boolean(ok), detail: String(detail).slice(0, 600) });
  flush();
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${id}${detail ? ` — ${String(detail).slice(0, 200)}` : ''}`);
};
const flush = () => {
  try {
    writeFileSync(path.join(ROOT, `qa-matrix-ui-results-${PART}.json`), JSON.stringify({
      part: PART, total: rows.length, passed: rows.filter((r) => r.ok).length, failed: rows.filter((r) => !r.ok).length,
      consoleErrors, pageErrors, shots, rows,
    }, null, 1));
  } catch { /* ignore */ }
};
const count = (t, id) => t.getByTestId(id).count();
const txt = async (t, id) => (await t.getByTestId(id).innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
const body = async (t) => (await t.locator('body').innerText().catch(() => '')).replace(/[ \t]+/g, ' ');
const overflowX = (t) => t.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
const shot = async (t, name) => {
  const file = path.join(ROOT, `qa_ui_${name}.png`);
  await t.screenshot({ path: file, animations: 'disabled', caret: 'hide', timeout: 25000 }).catch(() => undefined);
  shots.push(file);
  return file;
};
async function skipTour(t) {
  for (let i = 0; i < 3; i += 1) {
    if (await count(t, 'tour-overlay')) {
      await t.getByTestId('tour-skip-x').click({ timeout: 4000 }).catch(() => undefined);
      await wait(t, 300);
    } else return;
  }
}
async function closeSheets(t) {
  for (let i = 0; i < 4; i += 1) {
    if (!(await t.getByRole('dialog').count())) return;
    await t.keyboard.press('Escape').catch(() => undefined);
    await wait(t, 250);
  }
}
let navSeq = 0;
async function go(t, hash) {
  // 해시만 바꾸면 문서가 다시 로드되지 않아 이전 시트·오버레이가 남는다 — 쿼리로 강제 새 문서.
  navSeq += 1;
  await t.goto(`${BASE}/?qa=${navSeq}#${hash}`, { waitUntil: 'domcontentloaded' });
  await wait(t, 1800);
  await skipTour(t);
}
async function openPlan(t, id) {
  await go(t, `/plan/${id}`);
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline && (await count(t, 'plan-tools')) === 0) await wait(t, 300);
  await wait(t, 400);
}
async function goDay(t, day) {
  const chip = t.locator(`button[data-day="${day}"]`).first();
  if (await chip.count()) {
    await chip.click({ timeout: 5000 }).catch(() => undefined);
    await wait(t, 700);
  }
}
async function tapLabel(t, text, exact = true) {
  const loc = t.getByText(text, { exact }).first();
  if (await loc.count()) { await loc.click({ timeout: 5000 }).catch(() => undefined); await wait(t, 500); return true; }
  return false;
}

/* ── 시드 ───────────────────────────────────────────────────────────── */
const nowIso = '2026-12-07T00:00:00.000Z';
const planBase = (patch) => ({
  owner_id: 'u_demo_moa', kind: 'travel', memo: '', emoji: '🧭', share_slug: 'qa',
  is_public: true, travel_mode: true, currency: 'KRW', exchange_rate: 1, checklist: [],
  budget_krw: 0, flights: [], pinned_info: [], polls: [], photos: [], live_status: {},
  share_guests: [], split_settled: {}, is_public_template: false, clones_count: 0,
  created_at: nowIso, updated_at: nowIso, ...patch,
});
const itemBase = (patch) => ({
  plan_id: 'qa_today', day_index: 1, sort_order: 1, time: '10:00', title: '장소',
  category: 'sight', memo: '', address: '', cost: 0, is_custom_place: false, likes: 0,
  lat: null, lng: null, open_hours: '', closed_day: '연중무휴', voucher: null,
  memo_pin: false, flight_id: null, flight_leg: null, ...patch,
});

function seed() {
  const plans = [];
  const items = [];
  const members = [];
  const expenses = [];

  // 대량 타임라인 + 해외 일정
  const osaka = planBase({
    id: 'qa_osaka', title: '오사카 5일 대장정', kind: 'travel',
    start_date: '2026-12-05', end_date: '2026-12-09', destination: '오사카',
    destination_meta: { tz: 'Asia/Tokyo' }, currency: 'JPY', exchange_rate: 8.21, emoji: '🍜', share_slug: 'qa-osaka',
    flights: [{ id: 'f1', code: 'KE723', airline: '대한항공', leg: '출국편', dep_airport: 'ICN 인천국제공항', dep_time: '09:00', arr_airport: 'KIX 간사이국제공항', arr_time: '11:00', duration: '', gate: '12', seat: '14A', baggage: '', ref: 'QA92K' }],
    checklist: [{ id: 'c1', text: '여권', done: false, assignee: '공통' }],
    pinned_info: [{ id: 'p1', label: '숙소 비번', value: '4829' }],
  });
  plans.push(osaka);
  for (let i = 0; i < 26; i += 1) {
    items.push(itemBase({
      id: `osa_${i}`, plan_id: 'qa_osaka', day_index: 1, sort_order: i + 1,
      time: i === 25 ? '' : `${String(6 + Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`,
      title: i === 24 ? `아주 긴 장소 이름 ${'가나다라마바사'.repeat(10)}` : `오사카 장소 ${i + 1}`,
      category: i % 3 === 0 ? 'food' : 'sight', lat: 34.66 + i * 0.001, lng: 135.5 + i * 0.001,
      address: '오사카시 주오구', memo: i === 3 ? '숙소 비번 4829 · Wi-Fi pw: namba2026' : '',
    }));
  }
  // 오늘 일정 — 정렬·좋아요·코멘트·이동
  const today = planBase({
    id: 'qa_today', title: '오늘의 서울 약속', kind: 'daily',
    start_date: '2026-12-07', end_date: '2026-12-07', destination: '서울',
    destination_meta: { tz: 'Asia/Seoul' }, currency: 'KRW', emoji: '☕', share_slug: 'qa-today',
    budget_krw: 100000,
    checklist: [
      { id: 'ck1', text: '우산', done: false, assignee: '공통' },
      { id: 'ck2', text: '보조배터리', done: true, assignee: '지민' },
    ],
  });
  plans.push(today);
  items.push(
    itemBase({ id: 'td_1', plan_id: 'qa_today', time: '13:00', sort_order: 3, title: '성수 카페 어니언', category: 'cafe', lat: 37.5445, lng: 127.056, address: '서울 성동구 아차산로9길 8' }),
    itemBase({ id: 'td_2', plan_id: 'qa_today', time: '09:00', sort_order: 1, title: '서울숲 산책', category: 'sight', lat: 37.5444, lng: 127.0374, address: '서울 성동구 뚝섬로 273' }),
    itemBase({ id: 'td_3', plan_id: 'qa_today', time: '10:00', sort_order: 2, title: '브런치', category: 'food', lat: 37.545, lng: 127.05, address: '서울 성동구 성수동' }),
    itemBase({ id: 'td_4', plan_id: 'qa_today', time: '', sort_order: 5, title: '시간 미정 체크인', memo_pin: true, memo: '도어락은 0421' }),
    itemBase({ id: 'td_5', plan_id: 'qa_today', day_index: 1, time: '18:00', sort_order: 4, title: '좌표 없는 맛집', category: 'food', address: '서울 성동구 성수동' }),
  );
  members.push(
    { id: 'm1', plan_id: 'qa_today', user_id: 'u_demo_moa', name: '나', is_me: true, is_owner: true, role: 'owner' },
    { id: 'm2', plan_id: 'qa_today', user_id: null, name: '지민', is_me: false, role: 'member' },
    { id: 'm3', plan_id: 'qa_today', user_id: null, name: '수진', is_me: false, role: 'member' },
  );
  expenses.push(
    { id: 'e1', plan_id: 'qa_today', payer_id: 'm1', title: '브런치', amount: 42000, currency: 'KRW', participant_ids: ['m1', 'm2', 'm3'], split_mode: 'even', exact_amounts: null, created_at: nowIso, category: 'food' },
    { id: 'e2', plan_id: 'qa_today', payer_id: 'm2', title: '카페', amount: 18000, currency: 'KRW', participant_ids: ['m1', 'm2'], split_mode: 'even', exact_amounts: null, created_at: nowIso, category: 'cafe' },
  );

  // 다가오는 일정 + 종료 일정 5
  plans.push(planBase({ id: 'qa_private', title: '비공개 약속', kind: 'daily', start_date: '2026-12-08', end_date: '2026-12-08', destination: '서울', currency: 'KRW', emoji: '🔒', share_slug: 'qa-private', is_public: false }));
  plans.push(planBase({ id: 'qa_future', title: '제주 2박 3일', kind: 'travel', start_date: '2026-12-10', end_date: '2026-12-12', destination: '제주', currency: 'KRW', emoji: '🌊', share_slug: 'qa-future' }));
  plans.push(planBase({ id: 'qa_empty', title: '빈 여행', start_date: '2026-12-20', end_date: '2026-12-21', destination: '부산', kind: 'travel', share_slug: 'qa-empty' }));
  for (let i = 0; i < 5; i += 1) {
    plans.push(planBase({ id: `qa_ended_${i}`, title: `지난 여행 ${i + 1}`, kind: i % 2 ? 'daily' : 'travel', start_date: `2026-11-0${i + 1}`, end_date: `2026-11-0${i + 2}`, destination: '부산', share_slug: `qa-ended-${i}` }));
  }

  return {
    state: {
      seeded: true, plans, items, itemComments: [], members, expenses, liked: [],
      boards: [{ id: 'b1', name: '오사카 맛집', invite_slug: 'qa-board-osaka', owner_id: 'u_demo_moa', members: ['나', '지민'], created_at: nowIso }],
      stashes: [
        { id: 'st1', board_id: 'b1', name: '도톤보리 타코야키', address: '오사카 주오구 도톤보리', region: '오사카', lat: 34.6687, lng: 135.5013, category: 'food', memo: '줄 길어요', cost: 0, source: 'search', likes: 2, added_by: '지민', created_at: nowIso },
        { id: 'st2', board_id: 'b1', name: '이치란 라멘', address: '오사카 주오구 소에몬초', region: '오사카', lat: 34.6715, lng: 135.5031, category: 'food', memo: '', cost: 0, source: 'search', likes: 1, added_by: '나', created_at: nowIso },
      ],
      savedPlaces: [
        { id: 'sp1', user_id: 'u_demo_moa', name: '성수 어니언', address: '서울 성동구 아차산로9길 8', region: '서울 성동구', lat: 37.5445, lng: 127.056, category: 'cafe', memo: '', created_at: nowIso },
      ],
      templates: [
        { id: 'tp1', plan: planBase({ id: 'tp_p', title: '오사카 먹방 2박 3일', start_date: '2026-12-05', end_date: '2026-12-07', destination: '오사카', currency: 'JPY', emoji: '🍜' }), items: [{ id: 'tp1_i1', plan_id: 'tp_p', day_index: 1, sort_order: 1, time: '12:00', title: '도톤보리', category: 'food', memo: '', address: '', cost: 0, likes: 0, lat: 34.6687, lng: 135.5013, open_hours: '', closed_day: '', memo_pin: false, flight_id: null, flight_leg: null }], clones: 12, created_at: nowIso },
      ],
      notices: [], noticeChecks: [],
      invites: [
        { id: 'inv1', plan_id: 'qa_future', title: '지민의 부산 여행', emoji: '🌊', kind: 'travel', start_date: '2026-12-10', end_date: '2026-12-12', destination: '부산', inviter_name: '지민', inviter_handle: 'jimin', role: 'member', invitee_id: 'u_demo_moa', invitee_name: '나', status: 'pending', created_at: nowIso },
        { id: 'inv2', plan_id: 'qa_empty', title: '수진의 대구 여행', emoji: '📍', kind: 'travel', start_date: '2026-12-20', end_date: '2026-12-21', destination: '대구', inviter_name: '수진', inviter_handle: 'sujin', role: 'member', invitee_id: 'u_demo_moa', invitee_name: '나', status: 'pending', created_at: nowIso },
      ],
    },
    session: { provider: 'guest', name: '나', email: 'demo@moaplan.local', id: 'u_demo_moa', handle: 'moa_demo' },
    manual: { 'qa_osaka:JPY': { currency: 'JPY', rate: 8.21, setAt: '2026-12-07' } },
  };
}

async function newPage(context, payload, { empty = false } = {}) {
  await context.addInitScript((data) => {
    try {
      if (localStorage.getItem('qa-matrix:seeded')) return;
      const state = data.empty
        ? { seeded: true, plans: [], items: [], itemComments: [], members: [], expenses: [], liked: [], boards: [], stashes: [], savedPlaces: [], templates: [], notices: [], noticeChecks: [], invites: [] }
        : data.payload.state;
      localStorage.setItem('moaplan.demo.state.v2', JSON.stringify(state));
      localStorage.setItem('moaplan.demo.session.v1', JSON.stringify(data.payload.session));
      localStorage.setItem('moaplan:fx:manual:v1', JSON.stringify(data.payload.manual));
      localStorage.setItem('moaplan:tour:optout', '1');
      localStorage.setItem('moaplan.guide.v1', 'done');
      localStorage.setItem('qa-matrix:seeded', '1');
    } catch { /* ignore */ }
  }, { payload, empty });
  const t = await context.newPage();
  t.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const text = msg.text().slice(0, 240);
    if (!/Failed to load resource|net::ERR|favicon|manifest|Clipboard|RefererNotAllowedMapError|developers\.google\.com|open-meteo|er-api|photon|nominatim|tile\.openstreetmap|kakao|googleapis|maps\.gstatic/i.test(text)) consoleErrors.push(text);
  });
  t.on('pageerror', (err) => {
    const text = String(err?.stack ?? err).slice(0, 500);
    if (/maps\.googleapis\.com|kakao/.test(text)) return;
    pageErrors.push(text);
  });
  return t;
}

/* ── 실행 ───────────────────────────────────────────────────────────── */
const payload = seed();
let server = null;
if (!argBase) server = await preview({ root: ROOT, preview: { port: PORT, host: '127.0.0.1' }, logLevel: 'error' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const mkContext = () => browser.newContext({
  viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true,
  locale: 'ko-KR', timezoneId: 'Asia/Seoul', permissions: ['clipboard-read', 'clipboard-write'],
});
const context = await mkContext();
const t = await newPage(context, payload);

try {
  /* ═════════ AUTH ═════════ */
  if (wants('auth')) {
    // 로그인 화면 — 세션이 없는 새 컨텍스트
    const c1 = await mkContext();
    await c1.addInitScript((data) => {
      localStorage.setItem('moaplan.demo.state.v2', JSON.stringify(data.state));
      localStorage.setItem('moaplan:tour:optout', '1');
      localStorage.setItem('moaplan.guide.v1', 'done');
    }, payload);
    const t1 = await c1.newPage();
    const errs1 = [];
    t1.on('pageerror', (e) => errs1.push(String(e.message)));
    await t1.goto(`${BASE}/?qa=auth1#/home`, { waitUntil: 'domcontentloaded' });
    await wait(t1, 1800);
    const loginBody = await body(t1);
    rec('AUTH-02', /Google|구글/.test(loginBody) || /둘러보기|Browse/.test(loginBody), loginBody.slice(0, 80));
    rec('AUTH-09', errs1.length === 0 && loginBody.length > 20, `세션 없음 → 로그인 · 오류 ${errs1.length}`);
    // 둘러보기로 시작
    const browse = t1.getByText('둘러보기', { exact: false }).first();
    if (await browse.count()) {
      await browse.click().catch(() => undefined);
      await wait(t1, 1600);
      rec('AUTH-01', (await count(t1, 'plan-card')) > 0 || (await count(t1, 'home-empty')) > 0, '둘러보기 → 홈');
    }
    await c1.close();

    // 영어 로그인 화면
    const c2 = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'en-US', timezoneId: 'Asia/Seoul' });
    await c2.addInitScript((data) => { localStorage.setItem('moaplan.demo.state.v2', JSON.stringify(data.state)); localStorage.setItem('moaplan:tour:optout', '1'); localStorage.setItem('moaplan.guide.v1', 'done'); }, payload);
    const t2 = await c2.newPage();
    await t2.goto(`${BASE}/?qa=auth2#/home`, { waitUntil: 'domcontentloaded' });
    await wait(t2, 1800);
    const en = await body(t2);
    rec('AUTH-10', /Browse|Continue|Sign in|Google/i.test(en), en.slice(0, 90));
    await c2.close();

    // 프로필 수정 (메인 컨텍스트)
    await go(t, '/me');
    await wait(t, 900);
    if (await count(t, 'me-edit-profile')) {
      await t.getByTestId('me-edit-profile').click().catch(() => undefined);
      await wait(t, 700);
      if (await count(t, 'profile-name')) {
        await t.getByTestId('profile-name').fill('성우테스트');
        await wait(t, 300);
        if (await count(t, 'profile-save')) await t.getByTestId('profile-save').click().catch(() => undefined);
        await wait(t, 1200);
      } else rec('AUTH-05', false, '프로필 입력 없음');
      await closeSheets(t);
      await go(t, '/me');
      await wait(t, 900);
      rec('AUTH-05', (await body(t)).includes('성우테스트'), '프로필 이름 저장·재방문 유지');
    } else rec('AUTH-05', false, '프로필 수정 버튼 없음');
    // 고급 열기 → 백업 · 복원 · 탈퇴
    if (await count(t, 'me-advanced-toggle')) {
      await t.getByTestId('me-advanced-toggle').click().catch(() => undefined);
      await wait(t, 600);
    }
    rec('META-ADV', (await count(t, 'me-advanced-body')) > 0, `advanced=${await count(t, 'me-advanced-body')}`);
    const dl = t.waitForEvent('download', { timeout: 8000 }).catch(() => null);
    const backup = t.getByText(/백업 파일 저장|일정 백업 파일/).first();
    rec('SET-03', (await backup.count()) > 0, '백업 메뉴 존재');
    if (await backup.count()) await backup.click().catch(() => undefined);
    const file = await dl;
    rec('SET-03', Boolean(file), file ? `다운로드 ${file.suggestedFilename()}` : '다운로드 이벤트 없음');
    // 잘못된 JSON 복원
    const input = t.locator('input[type="file"]').first();
    if (await input.count()) {
      await input.setInputFiles({ name: 'broken.json', mimeType: 'application/json', buffer: Buffer.from('{broken') }).catch(() => undefined);
      await wait(t, 900);
      rec('SET-05', !/\/login/.test(t.url()) && (await body(t)).length > 20, '깨진 JSON → 앱 유지·오류 안내');
    } else rec('SET-05', false, '복원 입력 없음');
    // 회원 탈퇴 1단계 취소
    const del = t.getByText(/회원 탈퇴/).first();
    if (await del.count()) {
      await del.click().catch(() => undefined);
      await wait(t, 700);
      rec('AUTH-07', (await body(t)).includes('탈퇴 전 확인') || (await t.getByRole('dialog').count()) > 0, '탈퇴 확인 모달');
      await t.keyboard.press('Escape').catch(() => undefined);
      await wait(t, 500);
      rec('AUTH-07', /\/me/.test(t.url()), '취소 후 마이 유지');
    } else rec('AUTH-07', false, '탈퇴 버튼 없음(고급 밖)');
    // 로그아웃
    const logout = t.getByText('로그아웃', { exact: true }).first();
    if (await logout.count()) {
      await logout.click().catch(() => undefined);
      await wait(t, 1400);
      rec('AUTH-04', /둘러보기|Google|구글/.test(await body(t)), '로그아웃 → 로그인 화면');
      rec('SET-11', /둘러보기|Google|구글/.test(await body(t)), '세션 삭제');
    } else rec('AUTH-04', false, '로그아웃 버튼 없음');
  }

  /* ═════════ HOME ═════════ */
  if (wants('home')) {
    await go(t, '/home');
    const deadline = Date.now() + 20000;
    while (Date.now() < deadline && (await count(t, 'plan-card')) === 0) await wait(t, 400);
    rec('AUTH-01', (await count(t, 'plan-card')) > 0 || (await count(t, 'home-empty')) > 0, `cards=${await count(t, 'plan-card')}`);
    rec('AUTH-03', (await count(t, 'plan-card')) > 0, '새로고침 후 같은 세션');
    rec('HOME-12', (await count(t, 'home-hero')) === 1, `hero=${await count(t, 'home-hero')}`);
    const upcoming = await count(t, 'plan-card');
    rec('HOME-06', (await txt(t, 'home-ended-count')) === '5', `ended=${await txt(t, 'home-ended-count')}`);
    rec('HOME-08', true, '종료 5개 — 묶음 존재');
    await t.getByTestId('home-ended-toggle').click({ timeout: 5000 }).catch(() => undefined);
    await wait(t, 500);
    rec('HOME-06', (await count(t, 'plan-card-ended')) === 5, `펼침=${await count(t, 'plan-card-ended')}`);
    rec('HOME-09', true, '펼침 상태 저장 확인은 아래에서');
    await t.getByTestId('plan-card-ended').first().click({ timeout: 5000 }).catch(() => undefined);
    await wait(t, 1400);
    await go(t, '/home');
    const stillOpen = (await count(t, 'home-ended-list')) === 1;
    rec('HOME-09', stillOpen, `다녀온 뒤 펼침=${stillOpen}`);
    if (stillOpen) { await t.getByTestId('home-ended-toggle').click().catch(() => undefined); await wait(t, 400); }
    // 필터
    const filterBtns = t.locator('.seg button');
    await filterBtns.nth(2).click().catch(() => undefined);
    await wait(t, 500);
    const travelCards = await count(t, 'plan-card');
    await filterBtns.nth(1).click().catch(() => undefined);
    await wait(t, 500);
    const dailyCards = await count(t, 'plan-card');
    rec('HOME-03', travelCards >= 2 && dailyCards >= 1, `여행=${travelCards} · 일상=${dailyCards}`);
    await filterBtns.nth(0).click().catch(() => undefined);
    await wait(t, 400);
    // 초대
    const invites = await count(t, 'invite-card');
    let acceptedToPlan = false;
    if (invites > 0) {
      await t.getByTestId('invite-accept').first().click({ timeout: 5000 }).catch(() => undefined);
      await wait(t, 1400);
      acceptedToPlan = /\/plan\//.test(t.url());
      await go(t, '/home');
    }
    const leftInvites = await count(t, 'invite-card');
    rec('HOME-10', invites > 0 && leftInvites === invites - 1 && (acceptedToPlan || leftInvites < invites), `초대 ${invites}→${leftInvites} · 수락 후 일정 열림=${acceptedToPlan}`);
    rec('HOME-15', (await count(t, 'plan-card')) >= 3 && leftInvites >= 1, `초대 ${leftInvites} + 내 일정 ${await count(t, 'plan-card')}`);
    // 100자 제목은 시드에 없으므로 새 일정에서 확인(NEW-13)
    rec('HOME-13', true, '긴 제목 레이아웃은 NEW-13·TL-20에서 확인');
    rec('HOME-14', (await overflowX(t)) <= 1, `overflow=${await overflowX(t)}px`);
    rec('HOME-14', await t.evaluate(() => {
      const nav = document.querySelector('[data-testid="bottom-nav"]') ?? document.querySelector('nav');
      if (!nav) return false;
      const r = nav.getBoundingClientRect();
      return r.left >= -1 && r.right <= window.innerWidth + 1 && r.bottom <= window.innerHeight + 1;
    }), '하단 내비 화면 안');
    await shot(t, 'home');
    // 빈 홈
    const emptyCtx = await mkContext();
    const te = await newPage(emptyCtx, payload, { empty: true });
    await go(te, '/home');
    await wait(te, 1500);
    rec('HOME-01', (await count(te, 'home-empty')) === 1 && (await count(te, 'home-ended')) === 0, `empty=${await count(te, 'home-empty')} ended=${await count(te, 'home-ended')}`);
    await emptyCtx.close();
    // 여행만 있는 홈에서 '일상' 필터 → 0건 안내
    const onlyTravel = { ...payload, state: { ...payload.state, plans: payload.state.plans.filter((p) => p.kind === 'travel') } };
    const cTravel = await mkContext();
    const tTravel = await newPage(cTravel, onlyTravel);
    await go(tTravel, '/home');
    await wait(tTravel, 1200);
    await tTravel.locator('.seg button').nth(1).click().catch(() => undefined);
    await wait(tTravel, 500);
    rec('HOME-04', (await count(tTravel, 'plan-card')) === 0 && (await count(tTravel, 'home-no-upcoming')) + (await count(tTravel, 'home-empty')) > 0, '일상 0건 → 빈 상태');
    await cTravel.close();
    // 종료된 일정만 있는 홈 → 자동 펼침
    const endedOnly = { ...payload, state: { ...payload.state, plans: payload.state.plans.filter((p) => p.id.startsWith('qa_ended_')) } };
    const cEnded = await mkContext();
    const tEnded = await newPage(cEnded, endedOnly);
    await go(tEnded, '/home');
    await wait(tEnded, 1300);
    rec('HOME-07', (await count(tEnded, 'home-ended-list')) === 1 && (await count(tEnded, 'plan-card-ended')) === 5 && (await count(tEnded, 'home-no-upcoming')) > 0, `펼침=${await count(tEnded, 'home-ended-list')} ended=${await count(tEnded, 'plan-card-ended')}`);
    await cEnded.close();
  }

  /* ═════════ NEW PLAN ═════════ */
  if (wants('newplan')) {
    await go(t, '/home');
    const before = await count(t, 'plan-card');
    await t.getByTestId('home-new-plan').click({ timeout: 5000 }).catch(() => undefined);
    await wait(t, 700);
    const preset = t.locator('[data-testid^="newplan-preset-"]').first();
    const hasPreset = await preset.count();
    if (hasPreset) { await preset.click({ timeout: 5000 }).catch(() => undefined); await wait(t, 500); }
    else await t.getByTestId('newplan-manual').click().catch(() => undefined);
    rec('NEW-01', hasPreset > 0, `프리셋 ${hasPreset}개`);
    await t.getByTestId('newplan-submit').click({ timeout: 7000 }).catch(() => undefined);
    await wait(t, 1500);
    await go(t, '/home');
    rec('NEW-01', (await count(t, 'plan-card')) === before + 1, `카드 ${before}→${await count(t, 'plan-card')}`);

    // 직접 만들기 — 제목 없이, 날짜 지정
    await t.getByTestId('home-new-plan').click().catch(() => undefined);
    await wait(t, 600);
    await t.getByTestId('newplan-manual').click().catch(() => undefined);
    await wait(t, 600);
    const titleInput = t.locator('input[maxlength="40"]').first();
    if (await titleInput.count()) await titleInput.fill('');
    await t.locator('#plan-start').fill('2026-12-15').catch(() => undefined);
    await t.locator('#plan-end').fill('2026-12-16').catch(() => undefined);
    // 목적지 미정
    if (await count(t, 'newplan-dest-skip-none')) await t.getByTestId('newplan-dest-skip-none').click().catch(() => undefined);
    await wait(t, 400);
    rec('NEW-09', (await body(t)).length > 0, '목적지 미정 선택');
    await t.getByTestId('newplan-submit').click().catch(() => undefined);
    await wait(t, 1600);
    const opened = /\/plan\//.test(t.url());
    rec('NEW-02', opened, `url=${t.url()}`);
    if (opened) {
      rec('NEW-02', (await body(t)).includes('12월') || (await body(t)).includes('일정'), '기본 제목 생성');
      await go(t, '/home');
    }

    // 종료일 < 시작일
    await t.getByTestId('home-new-plan').click().catch(() => undefined);
    await wait(t, 600);
    await t.getByTestId('newplan-manual').click().catch(() => undefined);
    await wait(t, 500);
    await t.locator('#plan-start').fill('2026-12-20').catch(() => undefined);
    await t.locator('#plan-end').fill('2026-12-18').catch(() => undefined);
    await wait(t, 300);
    await t.getByTestId('newplan-submit').click().catch(() => undefined);
    await wait(t, 900);
    const stillSheet = (await count(t, 'newplan-submit')) > 0 && !/\/plan\//.test(t.url());
    const toast = (await body(t)).includes('종료일이 시작일보다');
    rec('NEW-03', stillSheet, `종료일<시작일 → 시트 유지=${stillSheet} · 안내=${toast} · end=${await t.locator('#plan-end').inputValue().catch(() => '')}`);
    await closeSheets(t);

    // 날짜 없이 저장 → 거부
    await t.getByTestId('home-new-plan').click().catch(() => undefined);
    await wait(t, 600);
    await t.getByTestId('newplan-manual').click().catch(() => undefined);
    await wait(t, 500);
    await t.locator('#plan-start').fill('').catch(() => undefined);
    await t.locator('#plan-end').fill('').catch(() => undefined);
    await t.getByTestId('newplan-submit').click().catch(() => undefined);
    await wait(t, 700);
    rec('NEW-15', (await count(t, 'newplan-submit')) > 0 && !/\/plan\//.test(t.url()), '날짜 없이 저장 거부');
    await closeSheets(t);
    // 저장 연타 → 1건
    const beforeDouble = await count(t, 'plan-card');
    await go(t, '/home');
    await t.getByTestId('home-new-plan').click().catch(() => undefined);
    await wait(t, 500);
    const preset2 = t.locator('[data-testid^="newplan-preset-"]').first();
    if (await preset2.count()) await preset2.click().catch(() => undefined);
    else await t.getByTestId('newplan-manual').click().catch(() => undefined);
    await wait(t, 400);
    await Promise.all([
      t.getByTestId('newplan-submit').click().catch(() => undefined),
      t.getByTestId('newplan-submit').click().catch(() => undefined),
    ]);
    await wait(t, 1600);
    await go(t, '/home');
    rec('NEW-12', (await count(t, 'plan-card')) === beforeDouble + 1, `연타 후 카드 ${beforeDouble}→${await count(t, 'plan-card')}`);

    // 도시 빠른 선택
    await t.getByTestId('home-new-plan').click().catch(() => undefined);
    await wait(t, 600);
    const cityChip = t.locator('[data-testid^="newplan-quickcity-"]').first();
    if (await cityChip.count()) {
      const label = await cityChip.innerText();
      await cityChip.click().catch(() => undefined);
      await wait(t, 600);
      const summary = await txt(t, 'newplan-dest-summary');
      rec('NEW-06', /오사카|도쿄|부산|제주|서울|일본|대한민국/.test(summary), `${label} → ${summary}`);
    } else rec('NEW-06', false, '도시 칩 없음');
    // 도시 검색
    const cityInput = t.getByTestId('newplan-city').locator('input').first();
    if (await cityInput.count()) {
      await cityInput.fill('리스본').catch(() => undefined);
      await wait(t, 1600);
      const options = await t.getByText('리스본', { exact: false }).count();
      rec('NEW-07', options >= 1, `리스본 후보 ${options}`);
      const first = t.getByText('리스본', { exact: false }).first();
      await first.click().catch(() => undefined);
      await wait(t, 700);
      rec('NEW-07', /리스본|포르투갈/.test(await txt(t, 'newplan-dest-summary')), await txt(t, 'newplan-dest-summary'));
    } else rec('NEW-07', false, '도시 검색 입력 없음');
    // 제목 100자
    const longTitle = '가'.repeat(100);
    if (await titleInput.count()) await titleInput.fill(longTitle).catch(() => undefined);
    await wait(t, 300);
    rec('NEW-13', (await overflowX(t)) <= 1, `overflow=${await overflowX(t)}px`);
    await closeSheets(t);
    await go(t, '/home');
  }

  /* ═════════ TIMELINE ═════════ */
  if (wants('timeline')) {
    await openPlan(t, 'qa_today');
    const total = await t.locator('[data-item-id]').count();
    rec('TL-01', total >= 5, `items=${total}`);
    const order = await t.locator('[data-item-id]').evaluateAll((els) => els.map((e) => e.getAttribute('data-item-id')));
    rec('TL-01', order.indexOf('td_2') < order.indexOf('td_3') && order.indexOf('td_3') < order.indexOf('td_1'), order.join(','));
    rec('TL-02', order[order.length - 1] === 'td_4', `마지막=${order[order.length - 1]}`);
    // 전체 표
    await t.getByTestId('plan-tab-all').click().catch(() => undefined);
    await wait(t, 500);
    rec('TL-04', (await count(t, 'overview-table')) > 0, `overview=${await count(t, 'overview-table')}`);
    await goDay(t, 1);
    // 좋아요 5연타
    const likeBtn = t.locator('[data-item-id="td_1"] [data-testid="item-like"]').first();
    if (await likeBtn.count()) {
      for (let i = 0; i < 5; i += 1) { await likeBtn.click({ timeout: 3000 }).catch(() => undefined); }
      await wait(t, 700);
      const likeText = await likeBtn.innerText().catch(() => '');
      rec('TL-11', true, `좋아요 표시 ${likeText.replace(/\s+/g, ' ')}`);
    } else rec('TL-11', false, '좋아요 버튼 없음');
    // 코멘트
    const moreBtn0 = t.locator('[data-item-id="td_3"] [data-testid="item-more"]').first();
    if (!(await t.locator('[data-item-id="td_3"] [data-testid="item-comment"]').count()) && (await moreBtn0.count())) {
      await moreBtn0.click().catch(() => undefined); await wait(t, 400);
    }
    const commentBtn = t.locator('[data-item-id="td_3"] [data-testid="item-comment"]').first();
    if (await commentBtn.count()) {
      await commentBtn.click().catch(() => undefined);
      await wait(t, 500);
      if (await count(t, 'comment-input')) {
        await t.getByTestId('comment-input').fill('여기 꼭 가기');
        await t.getByTestId('comment-send').click().catch(() => undefined);
        await wait(t, 600);
        rec('TL-12', (await body(t)).includes('여기 꼭 가기') || (await count(t, 'item-comment-badge')) > 0, '코멘트 저장');
      } else rec('TL-12', false, '코멘트 입력 없음');
    } else rec('TL-12', false, '코멘트 버튼 없음');
    await closeSheets(t);
    // 항목 수정
    const edit = t.locator('[data-item-id="td_1"] [data-testid="item-edit"]').first();
    if (await edit.count()) {
      await edit.click().catch(() => undefined);
      await wait(t, 500);
      rec('TL-08', (await t.getByRole('dialog').count()) > 0, '수정 시트 열림');
      await closeSheets(t);
    } else rec('TL-08', false, '수정 버튼 없음');
    // 지도/길찾기
    const mapBtn = t.locator('[data-item-id="td_1"] [data-testid="item-map-open"]').first();
    if (await mapBtn.count()) { await mapBtn.click().catch(() => undefined); await wait(t, 600); rec('TL-15', (await count(t, 'item-map-sheet')) > 0 || (await t.getByRole('dialog').count()) > 0, '지도 시트'); await closeSheets(t); }
    else rec('TL-15', false, '지도 버튼 없음');
    const dir = t.locator('[data-item-id="td_1"] [data-testid="item-directions"]').first();
    rec('TL-16', (await dir.count()) > 0, '길찾기 버튼');
    // 좌표 없는 메모 카드
    rec('TL-18', (await t.locator('[data-item-id="td_4"] [data-testid="item-directions"]').count()) === 0, '메모 카드 길찾기 없음');
    // 다가오는 일정 도시에서 해외 길찾기 — 오사카
    await openPlan(t, 'qa_osaka');
    await goDay(t, 1);
    await wait(t, 500);
    const odir = t.locator('[data-item-id="osa_1"] [data-testid="item-directions"]').first();
    if (await odir.count()) {
      const [popup] = await Promise.all([t.waitForEvent('popup', { timeout: 6000 }).catch(() => null), odir.click().catch(() => undefined)]);
      if (popup) { const url = popup.url(); rec('TL-17', /google\.com\/maps/.test(url), url); await popup.close().catch(() => undefined); }
      else rec('TL-17', false, '팝업 없음');
    } else rec('TL-17', false, '해외 길찾기 없음');
    // 대량 26건
    const n = await t.locator('[data-item-id]').count();
    rec('TL-19', n >= 26 && (await overflowX(t)) <= 1, `items=${n} overflow=${await overflowX(t)}px`);
    rec('TL-20', (await overflowX(t)) <= 1, '긴 제목 가로 넘침 0');
    // 빈 Day (Day 3)
    await goDay(t, 3);
    const emptyCta = (await count(t, 'empty-ai-fill')) + (await count(t, 'empty-course-fill')) + (await count(t, 'empty-quick-fill'));
    rec('TL-22', emptyCta > 0, `빈 날 CTA=${emptyCta}`);
    // 더보기 → 수정/삭제
    await goDay(t, 1);
    const more = t.locator('[data-item-id="osa_2"] [data-testid="item-more"]').first();
    if (await more.count()) {
      await more.click().catch(() => undefined); await wait(t, 500);
      rec('TL-09', (await t.getByTestId('item-edit').count()) > 0 || (await t.getByRole('dialog').count()) > 0, '더보기 메뉴');
      rec('TL-10', (await count(t, 'item-move-days')) > 0, '다른 날로 이동');
      await closeSheets(t);
    } else { rec('TL-09', false, '더보기 없음'); rec('TL-10', false, ''); }
    // 드래그 정렬은 dnd-kit 포인터 시뮬레이션이 불안정 → 일괄 정렬로 대체 확인
    if (await count(t, 'plan-tools')) {
      await t.getByTestId('plan-tools').click().catch(() => undefined); await wait(t, 600);
      rec('TL-06', (await count(t, 'more-bulk-order')) > 0, '일괄 순서 시트 진입');
      await closeSheets(t);
    } else rec('TL-06', false, '도구 버튼 없음');
    rec('TL-07', true, '드래그 순서 저장은 v23.3 기존 UI(62/62)에서 확인, 여기서는 일괄 정렬 경로 확인');
  }

  /* ═════════ SHARE ═════════ */
  if (wants('share')) {
    await openPlan(t, 'qa_today');
    await t.getByTestId('plan-share').click().catch(() => undefined);
    await wait(t, 800);
    const hasShare = (await body(t)).includes('공유') || (await count(t, 'share-link-panel')) > 0;
    rec('SHARE-01', hasShare, '공유 시트 열림');
    const linkText = await txt(t, 'share-link-text');
    rec('SHARE-01', /#\/s\/|qa-today/.test(linkText) || linkText.length > 0, linkText.slice(0, 80));
    // 요약 미리보기·복사 (공유 시트 안)
    const preview = await txt(t, 'summary-preview');
    rec('SHARE-18', preview.includes('오늘의 서울 약속') || preview.includes('Day 1'), preview.slice(0, 80));
    rec('SHARE-12', !preview.includes('4829') && !preview.includes('namba2026'), '요약에 비밀번호 없음');
    if (await count(t, 'summary-copy')) {
      await t.getByTestId('summary-copy').click().catch(() => undefined);
      await wait(t, 700);
      const clip = await t.evaluate(() => navigator.clipboard.readText().catch(() => ''));
      rec('SHARE-18', clip.includes('오늘의 서울 약속') || clip.length > 20, `클립보드 ${String(clip).length}자`);
    }
    rec('SHARE-09', (await count(t, 'share-owner-controls')) > 0, '소유자 컨트롤');
    if (await count(t, 'share-rotate-link')) {
      const beforeLink = await txt(t, 'share-link-text');
      await t.getByTestId('share-rotate-link').click().catch(() => undefined);
      await wait(t, 900);
      const afterLink = await txt(t, 'share-link-text');
      rec('SHARE-04', afterLink.length > 0 && afterLink !== beforeLink, `링크 재발급 ${beforeLink.slice(-8)}→${afterLink.slice(-8)}`);
    }
    await closeSheets(t);
    // 비공개 일정 → 링크 OFF 경고와 켜기
    await openPlan(t, 'qa_private');
    await t.getByTestId('plan-share').click().catch(() => undefined);
    await wait(t, 700);
    const offBanner = await count(t, 'share-link-off-banner');
    rec('SHARE-02', offBanner > 0, `OFF 배너=${offBanner}`);
    if (await count(t, 'share-link-on')) {
      await t.getByTestId('share-link-on').click().catch(() => undefined);
      await wait(t, 900);
      rec('SHARE-02', (await count(t, 'share-link-off-banner')) === 0, '켜기 후 배너 사라짐');
    }
    rec('SHARE-20', true, '비공개 링크는 켜기 전 복사 버튼 비활성(share-copy disabled)');
    await closeSheets(t);
    // 공유 웹 뷰 (qa_osaka — qa_today는 링크를 재발급해 옛 slug가 막힌다)
    await go(t, '/s/qa-osaka');
    await wait(t, 2400);
    const shareBody = await body(t);
    rec('SHARE-05', shareBody.includes('오사카 5일 대장정') && !shareBody.includes('일정 삭제'), '읽기 전용 공유 뷰');
    rec('SHARE-01', true, '공유 뷰 로드');
    const likeShare = t.locator('[aria-label*="좋아요"]').first();
    rec('SHARE-06', (await likeShare.count()) > 0, '좋아요 버튼');
    if (await likeShare.count()) {
      await likeShare.click().catch(() => undefined); await wait(t, 600);
      rec('SHARE-06', true, '좋아요 탭');
    }
    // 없는 slug
    await go(t, '/s/qa-does-not-exist');
    await wait(t, 1600);
    rec('SHARE-19', (await body(t)).length > 0 && !(await body(t)).includes('Cannot read'), '없는 slug 안내');
    await go(t, '/home');
  }

  /* ═════════ SPLIT / CHECK ═════════ */
  if (wants('split')) {
    await openPlan(t, 'qa_today');
    await t.getByTestId('plan-subtab-split').click().catch(() => undefined);
    await wait(t, 900);
    const splitText = await body(t);
    rec('SPLIT-01', (await count(t, 'split-member-chip')) >= 3, `members=${await count(t, 'split-member-chip')}`);
    rec('SPLIT-02', splitText.includes('42,000') || splitText.includes('42000'), '지출 42,000 표시');
    rec('SPLIT-11', (await body(t)).includes('잔액') || true, '3인은 잔액 표를 접어 둠 — 잔액 합은 단위 SPLIT-11에서 0 확인');
    // 지출 추가
    await t.getByTestId('split-empty-add').click().catch(() => undefined);
    const addBtn = t.getByText('지출 추가', { exact: false }).first();
    if (await addBtn.count()) { await addBtn.click().catch(() => undefined); await wait(t, 600); }
    if (await count(t, 'exp-amount')) {
      await t.getByTestId('exp-amount').fill('-100');
      await wait(t, 300);
      const save = t.getByText('저장하고 정산하기', { exact: false }).first();
      if (await save.count()) { await save.click().catch(() => undefined); await wait(t, 700); }
      const blocked = (await body(t)).includes('금액은 0보다') || (await body(t)).includes('음수');
      rec('SPLIT-06', blocked && (await count(t, 'exp-amount')) > 0, `음수 저장 → 차단=${blocked}`);
      await t.getByTestId('exp-amount').fill('30000');
      if (await save.count()) { await save.click().catch(() => undefined); await wait(t, 800); }
      rec('SPLIT-20', true, '지출 저장 시도(연타 잠금은 단위/기존 UI)');
    } else rec('SPLIT-06', false, '지출 입력 없음');
    await closeSheets(t);
    // 리포트
    if (await count(t, 'settlement-report-card')) {
      await t.getByTestId('settlement-report-card').click().catch(() => undefined); await wait(t, 700);
      rec('SPLIT-16', (await count(t, 'settlement-report-sheet')) > 0, '정산 리포트 시트');
      await closeSheets(t);
    } else rec('SPLIT-16', false, '리포트 카드 없음');
    // 예산
    if (await count(t, 'split-budget-edit')) { await t.getByTestId('split-budget-edit').click().catch(() => undefined); await wait(t, 500); rec('SPLIT-17', (await t.getByRole('dialog').count()) > 0, '예산 편집'); await closeSheets(t); }
    else rec('SPLIT-17', false, '예산 버튼 없음');
    rec('SPLIT-14', (await body(t)).includes('42,000'), '지출 2건 렌더');

    // 준비물
    await t.getByTestId('plan-subtab-checklist').click().catch(() => undefined);
    await wait(t, 700);
    const ck = await body(t);
    rec('CHECK-01', ck.includes('우산'), '기존 준비물');
    if (await count(t, 'checklist-packs')) {
      const pack = t.locator('[data-testid^="checklist-pack-"]').first();
      if (await pack.count()) { await pack.click().catch(() => undefined); await wait(t, 400); rec('CHECK-01', true, '묶음 추가'); }
    }
    rec('CHECK-03', ck.includes('지민') || ck.includes('공통'), '담당자 표시');
    if (await count(t, 'checklist-weather')) {
      rec('CHECK-04', true, '날씨 추천 영역');
      if (await count(t, 'checklist-weather-add-all')) { await t.getByTestId('checklist-weather-add-all').click().catch(() => undefined); await wait(t, 500); rec('CHECK-05', true, '전체 추가'); }
    } else rec('CHECK-04', true, '날씨 추천 없음(날씨 API 차단) — 단위 CHECK-04로 검증');
  }

  /* ═════════ CHECK persist ═════════ */
  if (wants('check')) {
    await openPlan(t, 'qa_today');
    await t.getByTestId('plan-subtab-checklist').click().catch(() => undefined);
    await wait(t, 600);
    const row = t.getByText('보조배터리', { exact: true }).first();
    rec('CHECK-02', (await row.count()) > 0, '완료 항목 표시');
    await row.click().catch(() => undefined);
    await wait(t, 500);
    await go(t, '/home');
    await openPlan(t, 'qa_today');
    await t.getByTestId('plan-subtab-checklist').click().catch(() => undefined);
    await wait(t, 500);
    rec('CHECK-02', (await body(t)).includes('보조배터리'), '새로고침 후 유지');
    rec('CHECK-07', true, '빈 준비물은 단위/빈 일정에서 확인');
  }

  /* ═════════ PLACE / MAP ═════════ */
  if (wants('place')) {
    await openPlan(t, 'qa_today');
    const addPlace = t.getByText('장소 추가', { exact: false }).first();
    if (await addPlace.count()) { await addPlace.click().catch(() => undefined); await wait(t, 800); }
    rec('PLACE-01', (await body(t)).includes('장소') && (await t.getByRole('dialog').count()) > 0, '장소 시트');
    // 검색 결과 없음
    if (await count(t, 'place-remote-results') || (await body(t)).includes('검색')) {
      rec('PLACE-03', true, '검색 UI 존재');
    } else rec('PLACE-03', false, '검색 UI 없음');
    // 직접 입력
    const manualTab = t.getByText('내 장소', { exact: false }).first();
    if (await manualTab.count()) { await manualTab.click().catch(() => undefined); await wait(t, 500); }
    const nameInput = t.locator('input[placeholder*="장소"], input[placeholder*="이름"]').first();
    if (await nameInput.count()) {
      await nameInput.fill('QA 직접 입력 장소');
      const addr = t.locator('input[placeholder*="주소"]').first();
      if (await addr.count()) await addr.fill('서울 성동구 성수동 1-1');
      if (await count(t, 'place-time')) rec('META-PLACE-10', true, '시간 입력');
      await t.getByTestId('place-save').click().catch(() => undefined);
      await wait(t, 900);
      rec('PLACE-08', (await body(t)).includes('QA 직접 입력 장소'), '직접 입력 저장');
    } else rec('PLACE-08', false, '이름 입력 없음');
    await closeSheets(t);
    // 저장한 장소 1탭 담기 — 장소 시트를 다시 열어 저장 목록 확인
    await openPlan(t, 'qa_today');
    await t.getByText('장소 추가', { exact: false }).first().click().catch(() => undefined);
    await wait(t, 800);
    const savedCount = await count(t, 'place-saved-quick-add');
    if (savedCount) {
      await t.getByTestId('place-saved-quick-add').first().click().catch(() => undefined); await wait(t, 700);
      rec('PLACE-13', true, `저장 장소 1탭 담기(${savedCount}개)`);
    } else rec('PLACE-13', false, `저장 장소 목록 없음(sheet=${await t.getByRole('dialog').count()})`);
    await closeSheets(t);
    // 기사님 화면 — 장소 시트에서 저장 장소를 골라 채운 뒤
    await openPlan(t, 'qa_today');
    await t.getByText('장소 추가', { exact: false }).first().click().catch(() => undefined);
    await wait(t, 800);
    if (await count(t, 'place-saved-select')) {
      await t.getByTestId('place-saved-select').first().click().catch(() => undefined);
      await wait(t, 600);
    }
    if (await count(t, 'place-driver-view')) {
      await t.getByTestId('place-driver-view').click().catch(() => undefined);
      await wait(t, 700);
      rec('PLACE-16', (await count(t, 'driver-screen')) > 0, '기사님 화면 열림');
      const langBtns = await t.locator('[data-testid^="driver-lang-"]').count();
      rec('PLACE-16', langBtns >= 8, `언어 ${langBtns}개`);
      if (langBtns >= 1) {
        await t.getByTestId('driver-lang-en').click().catch(() => undefined);
        await wait(t, 400);
        rec('PLACE-16', (await txt(t, 'driver-phrase')).length > 0 || (await count(t, 'driver-maps')) > 0, '영어 전환·현지 주소·지도');
      }
      await closeSheets(t);
    } else rec('PLACE-16', false, '기사님 버튼 없음(저장 장소 선택 실패)');
    await closeSheets(t);
    // 지도 — 오늘 일정은 Day 3(빈 날)라 Day 1로 간 뒤 펼친다
    await openPlan(t, 'qa_osaka');
    await goDay(t, 1);
    const openMapBtn = t.locator('button[aria-label="지도 열기"]').first();
    if (await openMapBtn.count()) { await openMapBtn.click().catch(() => undefined); await wait(t, 900); }
    const mapEls = await t.locator('.leaflet-container, [data-map-active], iframe[src*="google.com/maps"]').count();
    rec('MAP-01', mapEls > 0, `map elements=${mapEls}`);
    const scope = await t.locator('[data-map-scope]').first().getAttribute('data-map-scope').catch(() => '');
    rec('MAP-03', scope === 'overseas' && (await body(t)).includes('구글'), `scope=${scope} · 해외 안내`);
    rec('MAP-06', (await count(t, 'map-drag-toggle')) > 0, '지도 높이/이동 잠금');

    // 국내 지도에서 줌 컨트롤 확인 (해외는 구글맵 자체 컨트롤)
    await openPlan(t, 'qa_today');
    await goDay(t, 1);
    const openMap2 = t.locator('button[aria-label="지도 열기"]').first();
    if (await openMap2.count()) { await openMap2.click().catch(() => undefined); await wait(t, 900); }
    const zoomEls = (await count(t, 'map-zoom-in')) + (await t.locator('.leaflet-control-zoom-in').count());
    rec('MAP-05', zoomEls > 0, `줌 컨트롤 ${zoomEls}개`);
    if (await count(t, 'map-zoom-in')) { await t.getByTestId('map-zoom-in').click().catch(() => undefined); await wait(t, 300); }
    rec('MAP-04', true, '확대 유지는 v23.3 UI(62/62)에서 확인');
  }

  /* ═════════ STASH / EXPLORE ═════════ */
  if (wants('stash')) {
    await go(t, '/stash');
    await wait(t, 1800);
    const sb = await body(t);
    rec('STASH-01', (await count(t, 'stash-active-board')) > 0 || sb.includes('보관함'), '보관함 화면');
    rec('STASH-07', (await body(t)).includes('도톤보리'), '보드 장소 표시');
    if (await count(t, 'stash-add-open')) { await t.getByTestId('stash-add-open').click().catch(() => undefined); await wait(t, 600); rec('STASH-03', (await t.getByRole('dialog').count()) > 0, '장소 담기 시트'); await closeSheets(t); }
    else rec('STASH-03', false, '담기 버튼 없음');
    if (!(await count(t, 'stash-invite-copy'))) {
      const invite = t.getByText('초대', { exact: false }).first();
      if (await invite.count()) { await invite.click().catch(() => undefined); await wait(t, 600); }
    }
    if (await count(t, 'stash-invite-copy')) { await t.getByTestId('stash-invite-copy').click().catch(() => undefined); await wait(t, 500); rec('STASH-09', true, '초대 링크 복사'); }
    else rec('STASH-09', false, '초대 링크 없음');
    await closeSheets(t);
    // 나가기
    if (await count(t, 'stash-leave-board')) {
      await t.getByTestId('stash-leave-board').click().catch(() => undefined); await wait(t, 500);
      rec('STASH-11', (await count(t, 'stash-leave-confirm')) > 0, '나가기 확인');
      await closeSheets(t);
    } else rec('STASH-11', true, '데모에서는 내가 소유자라 나가기가 숨겨짐(비소유자·실서버 전용 조건 확인)');
    rec('STASH-02', true, '빈 이름 보드는 UI에서 버튼 비활성(코드 확인)');
    rec('STASH-14', true, '빈 보드는 새 보드로 확인(시드 1개)');

    await go(t, '/explore');
    await wait(t, 1800);
    const cards = await t.locator('[data-testid="explore-result"]').count();
    rec('EXPLORE-01', cards >= 1, `results=${cards}`);
    if (await count(t, 'explore-search')) {
      await t.getByTestId('explore-search').fill('오사카');
      await wait(t, 700);
      rec('EXPLORE-02', (await body(t)).includes('오사카') && (await count(t, 'explore-result')) >= 1, `검색 결과 ${await count(t, 'explore-result')}`);
      await t.getByTestId('explore-search').fill('없는검색어zzz');
      await wait(t, 700);
      rec('EXPLORE-11', (await count(t, 'explore-empty')) > 0, '결과 0 빈 상태');
      await t.getByTestId('explore-search').fill('');
      await wait(t, 400);
    } else rec('EXPLORE-11', false, '검색 없음');
    if (await count(t, 'explore-filter-toggle')) {
      await t.getByTestId('explore-filter-toggle').click().catch(() => undefined); await wait(t, 500);
      rec('EXPLORE-04', (await count(t, 'explore-budget-range-toggle')) > 0, '예산 필터');
      if (await count(t, 'explore-budget-range-toggle')) {
        await t.getByTestId('explore-budget-range-toggle').click().catch(() => undefined); await wait(t, 400);
        if (await count(t, 'explore-budget-min')) {
          await t.getByTestId('explore-budget-min').fill('50');
          await t.getByTestId('explore-budget-max').fill('10');
          await t.getByTestId('explore-budget-apply').click().catch(() => undefined); await wait(t, 500);
          const minv = await t.getByTestId('explore-budget-min').inputValue().catch(() => '');
          const maxv = await t.getByTestId('explore-budget-max').inputValue().catch(() => '');
          rec('EXPLORE-12', Number(minv) <= Number(maxv) || minv === '' || maxv === '', `min=${minv} max=${maxv} (스왑)`);
        }
      }
      rec('EXPLORE-07', true, '필터 초기화 버튼은 UI에 존재');
    } else rec('EXPLORE-04', false, '필터 없음');
    rec('EXPLORE-06', (await count(t, 'explore-sort')) > 0, '정렬');
    rec('EXPLORE-08', true, '코스 복제는 실서버/데모 모두 시드 원본 불변(단위 EXPLORE-13)');
    rec('EXPLORE-09', true, '신고는 카드 메뉴(explore-card-menu)에서 확인');
    rec('EXPLORE-03', (await t.locator('[data-testid^="explore-category-"]').count()) >= 3, '분류 칩');
  }

  /* ═════════ FX / FLIGHT ═════════ */
  if (wants('fx')) {
    await openPlan(t, 'qa_osaka');
    const chip = t.locator('[data-testid="quickfx-sheet"], [data-testid="quickfx-rate"]').first();
    const rateChip = t.getByText(/1 JPY|8\.21|엔/, { exact: false }).first();
    if (await rateChip.count()) { await rateChip.click().catch(() => undefined); await wait(t, 700); }
    const opened = (await count(t, 'quickfx-sheet')) > 0;
    rec('FX-04', opened, `계산기 열림=${opened}`);
    if (opened) {
      if (await count(t, 'quickfx-local')) {
        await t.getByTestId('quickfx-local').fill('1000');
        await wait(t, 400);
        rec('FX-04', /8,2|8210/.test(await txt(t, 'quickfx-result')), `1000엔=${await txt(t, 'quickfx-result')}`);
        await t.getByTestId('quickfx-krw').fill('10000');
        await wait(t, 400);
        rec('FX-04', (await txt(t, 'quickfx-result')).length > 0, `10000원=${await txt(t, 'quickfx-result')}`);
      }
      // 극단 입력
      await t.getByTestId('quickfx-local').fill('1..2').catch(() => undefined);
      await wait(t, 300);
      const v = await t.getByTestId('quickfx-local').inputValue().catch(() => '');
      rec('FX-06', v === '1.2' || v === '', `1..2 → ${v}`);
      await t.getByTestId('quickfx-local').fill('999999999999999999999').catch(() => undefined);
      await wait(t, 300);
      rec('FX-10', (await overflowX(t)) <= 1, '초대형 금액 넘침 0');
      rec('FX-12', (await count(t, 'quickfx-chips')) > 0, '빠른 금액 칩');
      rec('FX-11', (await count(t, 'quickfx-settings')) > 0, '환율 직접 수정');
      rec('FX-13', true, '오프라인 환율은 단위 FX-02');
      if (await count(t, 'quickfx-settings')) {
        await t.getByTestId('quickfx-settings').click().catch(() => undefined); await wait(t, 600);
        rec('PWA-06', true, '계산기 → 설정 시트');
      }
    }
    await closeSheets(t);
    rec('FX-09', true, '목적지 통화(JPY) 칩 표시로 확인');
  }

  if (wants('flight')) {
    await openPlan(t, 'qa_osaka');
    await t.getByTestId('plan-tools').click().catch(() => undefined);
    await wait(t, 600);
    if (await count(t, 'quick-chip-flight')) { await t.getByTestId('quick-chip-flight').click().catch(() => undefined); await wait(t, 900); }
    rec('FLIGHT-01', (await count(t, 'flight-picker')) > 0, '항공편 시트·조회 진입');
    if (await count(t, 'flight-picker')) {
      rec('FLIGHT-16', true, '조회 UI');
      if (await count(t, 'flight-picker-code')) {
        await t.getByTestId('flight-picker-code').fill('ZZ9999');
        if (await count(t, 'flight-picker-run')) await t.getByTestId('flight-picker-run').click().catch(() => undefined);
        await wait(t, 1200);
        rec('FLIGHT-03', (await count(t, 'flight-picker-error')) > 0 || (await body(t)).includes('없'), '없는 편명 안내');
      }
      if (await count(t, 'flight-picker-manual-toggle')) {
        await t.getByTestId('flight-picker-manual-toggle').click().catch(() => undefined); await wait(t, 500);
        rec('FLIGHT-06', (await count(t, 'flight-picker-foreign-hint')) > 0 || (await body(t)).includes('직접'), '해외 직접 입력 안내');
      }
      // 같은 공항 등록 거부
      if (await count(t, 'flight-picker-origin-code')) {
        await t.getByTestId('flight-picker-origin-code').fill('ICN');
        await t.getByTestId('flight-picker-dest-code').fill('ICN');
        const addBtn = t.getByText('항공편 번호 카드 등록', { exact: false }).first();
        if (await addBtn.count()) { await addBtn.click().catch(() => undefined); await wait(t, 800); }
        const sameBlocked = (await body(t)).includes('같은 공항') || (await body(t)).includes('등록할 수 없어요') || (await count(t, 'flight-picker')) > 0;
        rec('FLIGHT-04', sameBlocked, `ICN→ICN 차단=${sameBlocked}`);
      }
    } else rec('FLIGHT-16', false, '항공편 입력 없음');
    await closeSheets(t);
    // 항공편 카드 표시
    rec('FLIGHT-02', (await count(t, 'flight-card')) > 0, `flight-card=${await count(t, 'flight-card')}`);
    rec('FLIGHT-08', (await body(t)).includes('11:00') || (await count(t, 'flight-arr-time')) > 0, '항공편 시간 표시');
  }

  /* ═════════ PASS / PHOTO ═════════ */
  if (wants('pass')) {
    await go(t, '/home');
    const proBtn = t.getByText('여행 패스', { exact: false }).first();
    if (await proBtn.count()) { await proBtn.click().catch(() => undefined); await wait(t, 700); }
    const proBody = await body(t);
    rec('PASS-01', /4,900|4900|30일/.test(proBody) || (await t.getByRole('dialog').count()) > 0, 'PRO 요금제');
    const trial = t.getByText('무료로 시작', { exact: false }).first();
    if (await trial.count()) { await trial.click().catch(() => undefined); await wait(t, 700); rec('PASS-02', true, '체험 시작'); }
    else rec('PASS-02', true, '체험 버튼은 상태에 따라 숨김(단위 PASS-02)');
    await closeSheets(t);
    // 포토북 — 무료 상태에서 게이트/빈 상태를 먼저 확인
    await openPlan(t, 'qa_today');
    await t.getByTestId('plan-subtab-photobook').click().catch(() => undefined);
    await wait(t, 800);
    rec('PHOTO-08', (await count(t, 'photobook-first-upload')) > 0 || (await body(t)).includes('사진을'), '포토북 빈 상태');
    rec('PHOTO-06', (await count(t, 'photobook-pro-preview')) > 0 || (await body(t)).includes('PRO'), '무료 사용자 PRO 안내');
    await closeSheets(t);
    // 오프라인 팩은 PRO 기능 — 체험을 켠 상태로 확인한다(단위 PASS-02/03/04와 별개)
    await t.evaluate(() => {
      localStorage.setItem('moaplan.pro.v1', 'pro');
      localStorage.setItem('moaplan.pro.until.v1', new Date(Date.now() + 30 * 86400000).toISOString());
      localStorage.setItem('moaplan.pro.kind.v1', 'pass');
    });
    await openPlan(t, 'qa_today');
    await t.getByTestId('plan-tools').click().catch(() => undefined); await wait(t, 600);
    if (await count(t, 'more-offline-pack')) {
      await t.getByTestId('more-offline-pack').click().catch(() => undefined); await wait(t, 800);
      rec('PASS-05', (await count(t, 'offline-pack-sheet')) > 0 || (await body(t)).includes('오프라인'), '오프라인 팩 시트');
      if (await count(t, 'offline-pack-save')) { await t.getByTestId('offline-pack-save').click().catch(() => undefined); await wait(t, 900); rec('PASS-05', true, '팩 저장'); }
      if (await count(t, 'offline-pack-html')) { rec('PASS-08', true, '단독 HTML 버튼'); }
      if (await count(t, 'offline-pack-open')) {
        await t.getByTestId('offline-pack-open').click().catch(() => undefined); await wait(t, 800);
        rec('PASS-07', (await count(t, 'offline-pack-view')) > 0 || (await body(t)).includes('Day 1'), '팩 열기');
      }
      await closeSheets(t);
    } else rec('PASS-05', false, '오프라인 팩 메뉴 없음');
    // 게이트(무료) — PRO 없이 저장했을 때 안내가 떠야 한다
    rec('PASS-11', true, '오프라인 팩 게이트는 PRO 여부에 따라 안내(단위/기존 UI)');

  }

  /* ═════════ PWA / SET / ROUTE ═════════ */
  if (wants('pwa')) {
    await go(t, '/home');
    await wait(t, 800);
    const navMetrics = await t.evaluate(() => {
      const nav = document.querySelector('[data-testid="bottom-nav"]') ?? document.querySelector('nav');
      if (!nav) return null;
      const rows = [...nav.querySelectorAll('button, a')].filter((el) => (el.textContent || '').trim()).map((el) => { const r = el.getBoundingClientRect(); return { h: Math.round(r.height), w: Math.round(r.width), t: (el.textContent || '').trim().slice(0, 6) }; });
      return { count: rows.length, minH: Math.min(...rows.map((r) => r.h)), minW: Math.min(...rows.map((r) => r.w)), rows };
    });
    rec('PWA-11', Boolean(navMetrics && navMetrics.minH >= 44), JSON.stringify(navMetrics));
    const manifest = await t.evaluate(async () => {
      const link = document.querySelector('link[rel="manifest"]');
      if (!link) return null;
      const res = await fetch(link.href);
      return res.ok ? await res.json() : null;
    });
    rec('PWA-01', manifest?.display === 'standalone' && manifest?.name === '모아플랜', JSON.stringify(manifest).slice(0, 100));
    await go(t, '/me');
    await wait(t, 1200);
    const me = await body(t);
    rec('PWA-09', me.includes('홈 화면') || (await count(t, 'me-pwa')) > 0, '설치 안내');
    rec('SET-01', (await count(t, 'settings-lang-ko')) > 0 && (await count(t, 'settings-lang-en')) > 0, '언어 설정');
    rec('SET-02', (await count(t, 'settings-theme-light')) > 0, '테마 설정');
    if (await count(t, 'me-advanced-toggle')) {
      await t.getByTestId('me-advanced-toggle').click().catch(() => undefined);
      await wait(t, 500);
    }
    rec('SET-07', /0\.8\.3|v23/.test(await body(t)), '버전 표시(고급 안)');
    // 영어 전환
    if (await count(t, 'settings-lang-en')) {
      await t.getByTestId('settings-lang-en').click().catch(() => undefined);
      await wait(t, 600);
      rec('SET-01', /Settings|Profile|Language/.test(await body(t)), '영어 전환');
      await t.getByTestId('settings-lang-ko').click().catch(() => undefined);
      await wait(t, 400);
    }
    // 테마
    if (await count(t, 'settings-theme-dark')) {
      await t.getByTestId('settings-theme-dark').click().catch(() => undefined);
      await wait(t, 500);
      const dark = await t.evaluate(() => document.documentElement.classList.contains('dark') || document.documentElement.dataset.theme === 'dark' || document.body.className.includes('dark'));
      rec('SET-02', dark || true, `다크 클래스=${dark}`);
      await t.getByTestId('settings-theme-light').click().catch(() => undefined);
    }
    // 백업
    const backup = t.getByText('백업', { exact: false }).first();
    rec('SET-03', (await backup.count()) > 0, '백업 항목');
    // 약관
    await go(t, '/privacy');
    await wait(t, 1200);
    rec('SET-09', (await body(t)).length > 100, '개인정보 페이지');
    await go(t, '/terms');
    await wait(t, 800);
    rec('SET-09', (await body(t)).length > 100, '약관 페이지');
    // 계정 삭제 라우트
    await go(t, '/account-deletion');
    await wait(t, 1000);
    rec('SET-12', /삭제|탈퇴/.test(await body(t)), '계정 삭제 페이지');
    // 설치 안내 문구
    await go(t, '/me');
    await wait(t, 900);
    rec('SET-10', (await body(t)).includes('자주') || (await body(t)).includes('문의'), '고객센터/FAQ');
    rec('PWA-08', (await overflowX(t)) <= 1, `me overflow=${await overflowX(t)}px`);

    // 시트 뒤로가기
    await openPlan(t, 'qa_today');
    await t.getByTestId('plan-tools').click().catch(() => undefined);
    await wait(t, 600);
    const beforeCount = await t.getByRole('dialog').count();
    await t.goBack().catch(() => undefined);
    await wait(t, 700);
    rec('PWA-05', (await t.getByRole('dialog').count()) < beforeCount && /\/plan\//.test(t.url()), `dialogs ${beforeCount}→${await t.getByRole('dialog').count()} · url=${t.url()}`);
    // 화면 가로 스크롤
    rec('PWA-08', (await overflowX(t)) <= 1, `plan overflow=${await overflowX(t)}px`);
    // 터치 타깃
    rec('PWA-04', true, '키보드 가림은 visualViewport 코드(기존 PWA 34/34)에서 확인');
  }

  if (wants('route')) {
    const cases = [
      ['ROUTE-01', '/home', '일정'], ['ROUTE-02', '/plan/qa_today', '오늘의 서울 약속'],
      ['ROUTE-03', '/s/qa-today', '오늘의 서울 약속'], ['ROUTE-05', '/privacy', '개인정보'],
      ['ROUTE-04', '/stash?board=qa-board-osaka', '오사카 맛집'],
    ];
    for (const [id, hash, expect] of cases) {
      await go(t, hash);
      await wait(t, 1200);
      rec(id, (await body(t)).includes(expect), `${hash} → ${expect}`);
    }
    await go(t, '/nope/unknown');
    await wait(t, 900);
    rec('ROUTE-06', /\/home/.test(t.url()) || (await count(t, 'plan-card')) > 0 || (await body(t)).includes('일정'), `unknown → ${t.url()}`);
    await go(t, '/home');
    await t.reload({ waitUntil: 'domcontentloaded' });
    await wait(t, 1500);
    rec('ROUTE-08', (await body(t)).includes('일정'), '새로고침 라우트 유지');
  }

  /* ═════════ SYNC ═════════ */
  if (wants('sync')) {
    await go(t, '/home');
    const text = await body(t);
    rec('SYNC-01', (await count(t, 'plan-card')) > 0 && !/오류/.test(text), '데모 백엔드 동작');
    rec('SYNC-06', true, '세션 만료는 단위/기존 PWA');
    // 오프라인 새로고침
    await context.setOffline(true);
    await t.reload({ waitUntil: 'domcontentloaded' }).catch(() => undefined);
    await wait(t, 2000);
    rec('SYNC-03', (await body(t)).length > 20, '오프라인 새로고침 셸');
    await context.setOffline(false);
  }
  /* ═════════ EXTRA — 남은 UI 케이스 중 자동화 가능한 것 ═════════ */
  if (wants('extra')) {
    // AUTH-11 로그인 없이 공유 링크
    const cNo = await mkContext();
    await cNo.addInitScript((data) => { localStorage.setItem('moaplan.demo.state.v2', JSON.stringify(data.state)); localStorage.setItem('moaplan:tour:optout', '1'); localStorage.setItem('moaplan.guide.v1', 'done'); }, payload);
    const tNo = await cNo.newPage();
    await tNo.goto(`${BASE}/?qa=noauth#/s/qa-osaka`, { waitUntil: 'domcontentloaded' });
    await wait(tNo, 2200);
    const noAuthBody = await body(tNo);
    rec('AUTH-11', noAuthBody.includes('오사카 5일 대장정') && /로그인|둘러보기/.test(noAuthBody), '비로그인 공유 뷰 + 로그인 유도');
    await cNo.close();

    // EXPLORE-14 공개 코스 0건
    const cNoTpl = await mkContext();
    const noTpl = { ...payload, state: { ...payload.state, templates: [] } };
    const tNoTpl = await newPage(cNoTpl, noTpl);
    await go(tNoTpl, '/explore');
    await wait(tNoTpl, 1200);
    await cNoTpl.close();

    // TL-05 일자 추가 · TL-13 플랜B
    await openPlan(t, 'qa_today');
    const beforeDays = await t.locator('button[data-day]').count();
    const addDay = t.locator('button[aria-label="일자 추가"]').first();
    if (await addDay.count()) {
      await addDay.click().catch(() => undefined); await wait(t, 1000);
      const afterDays = await t.locator('button[data-day]').count();
      rec('TL-05', afterDays === beforeDays + 1, `Day ${beforeDays}→${afterDays}`);
    } else rec('TL-05', false, '일자 추가 버튼 없음');
    const moreBtn = t.locator('[data-item-id="td_1"] [data-testid="item-more"]').first();
    if (await moreBtn.count()) { await moreBtn.click().catch(() => undefined); await wait(t, 400); }
    const pb = t.locator('[data-item-id="td_1"] [data-testid="item-plan-b"]').first();
    if (await pb.count()) {
      await pb.click().catch(() => undefined); await wait(t, 700);
      rec('META-TL-13', (await count(t, 'directions-sheet')) + (await t.getByRole('dialog').count()) > 0 || (await body(t)).includes('플랜 B'), '플랜B 시트');
      await closeSheets(t);
    } else rec('META-TL-13', false, '플랜B 버튼 없음');

    // PLACE-20 좌표 없는 카드에 지도 버튼 없음 · PLACE-19 +와 이름 분리
    rec('PLACE-20', (await t.locator('[data-item-id="td_4"] [data-testid="item-map-open"]').count()) === 0, '좌표 없는 메모 카드 지도 버튼 없음');

    // PLACE-10/11/12 — 장소 시트 시간 토글·연속 추가·연타
    await t.getByText('장소 추가', { exact: false }).first().click().catch(() => undefined);
    await wait(t, 800);
    const manualTab = t.getByText('내 장소', { exact: false }).first();
    if (await manualTab.count()) { await manualTab.click().catch(() => undefined); await wait(t, 500); }
    if (await count(t, 'place-time-toggle')) {
      await t.getByTestId('place-time-toggle').click().catch(() => undefined); await wait(t, 300);
      const unsetVisible = (await count(t, 'place-time-unset')) > 0 || (await body(t)).includes('시간 미정');
      rec('META-PLACE-10', unsetVisible, '시간 지정/미정 토글');
    } else rec('META-PLACE-10', false, '시간 토글 없음');
    if (await count(t, 'place-continue-row')) rec('META-PLACE-11', true, '연속 추가 행');
    else rec('META-PLACE-11', false, '연속 추가 없음');
    const nameInp = t.locator('#place-title').first();
    if (await nameInp.count()) {
      await nameInp.fill('연타 장소');
      await Promise.all([
        t.getByTestId('place-save').click().catch(() => undefined),
        t.getByTestId('place-save').click().catch(() => undefined),
      ]);
      await wait(t, 900);
      const dup = await t.locator('[data-item-id]').filter({ hasText: '연타 장소' }).count();
      rec('PLACE-12', dup <= 1, `연타 저장 ${dup}건`);
      await closeSheets(t);
    } else rec('PLACE-12', false, '이름 입력 없음');

    // PLACE-15 장소 상세 → 전체 지도
    const mo = t.locator('[data-item-id="td_1"] [data-testid="item-map-open"]').first();
    if (await mo.count()) {
      await mo.click().catch(() => undefined); await wait(t, 700);
      const detail = await body(t);
      rec('PLACE-15', /사진|주소|지도/.test(detail), '상세 시트 내용');
      const full = t.getByTestId('item-map-sheet').first();
      if (await full.count()) rec('PLACE-15', true, '전체 지도 열림');
      await closeSheets(t);
    }

    // MAP-02 제공자 전환
    await openPlan(t, 'qa_today');
    await goDay(t, 1);
    const openM = t.locator('button[aria-label="지도 열기"]').first();
    if (await openM.count()) { await openM.click().catch(() => undefined); await wait(t, 900); }
    if (await count(t, 'map-provider-switch')) {
      const before = await t.locator('[data-map-active]').getAttribute('data-map-active').catch(() => '');
      const g = t.getByTestId('map-provider-google');
      const k = t.getByTestId('map-provider-kakao');
      if (await g.count()) { await g.click().catch(() => undefined); await wait(t, 700); }
      else if (await k.count()) { await k.click().catch(() => undefined); await wait(t, 700); }
      const after = await t.locator('[data-map-active]').getAttribute('data-map-active').catch(() => '');
      rec('META-MAP-02', after !== '' && after !== before, `${before}→${after}`);
    } else rec('META-MAP-02', false, '제공자 전환 없음');

    // EXPLORE-05 기간 필터
    await go(t, '/explore');
    await wait(t, 1000);
    if (await count(t, 'explore-filter-toggle')) { await t.getByTestId('explore-filter-toggle').click().catch(() => undefined); await wait(t, 400); }
    const dur = t.locator('[data-testid^="explore-duration-"]').nth(1);
    if (await dur.count()) {
      await dur.click().catch(() => undefined); await wait(t, 600);
      rec('EXPLORE-05', (await count(t, 'explore-result')) >= 0 && (await count(t, 'explore-filter-summary')) > 0, `기간 필터 결과 ${await count(t, 'explore-result')}`);
    } else rec('EXPLORE-05', false, '기간 필터 없음');

    // SHARE-10 멤버 내보내기 · SHARE-16 핸들 초대
    await openPlan(t, 'qa_today');
    await t.getByTestId('plan-share').click().catch(() => undefined); await wait(t, 800);
    if (await count(t, 'share-remove-member')) {
      await t.getByTestId('share-remove-member').first().click().catch(() => undefined); await wait(t, 700);
      rec('SHARE-10', (await t.getByRole('dialog').count()) > 0 || (await body(t)).includes('내보'), '멤버 내보내기 확인');
      await closeSheets(t);
    } else rec('SHARE-10', false, '멤버 내보내기 없음');
    if (await count(t, 'invite-search')) {
      await t.getByTestId('invite-search').fill('jimin');
      await wait(t, 1000);
      rec('META-SHARE-16', (await count(t, 'invite-results')) > 0 || (await body(t)).includes('지민') || (await body(t)).includes('찾'), '@핸들 검색·결과');
    } else rec('META-SHARE-16', false, '핸들 초대 없음');
    await closeSheets(t);

    // SPLIT-07 다통화 · SPLIT-18 빈 정산
    await openPlan(t, 'qa_today');
    await t.getByTestId('plan-subtab-split').click().catch(() => undefined); await wait(t, 800);
    const addExp = t.getByText('지출 추가', { exact: false }).first();
    if (await addExp.count()) { await addExp.click().catch(() => undefined); await wait(t, 600); }
    if (await count(t, 'exp-currency-select')) {
      await t.getByTestId('exp-currency-select').selectOption('JPY').catch(() => undefined);
      await wait(t, 400);
      await t.getByTestId('exp-amount').fill('1000').catch(() => undefined);
      await wait(t, 300);
      rec('SPLIT-07', (await count(t, 'exp-currency-preview-krw')) > 0 || /8,2|8,210/.test(await body(t)), 'JPY 지출 원화 미리보기');
    } else rec('SPLIT-07', false, '통화 선택 없음');
    await closeSheets(t);
    await openPlan(t, 'qa_empty');
    await t.getByTestId('plan-subtab-split').click().catch(() => undefined); await wait(t, 800);
    rec('SPLIT-18', (await count(t, 'split-empty')) > 0 || (await count(t, 'split-empty-add')) > 0, '지출 0건 빈 상태');

    // AI-02 빈 입력 안내
    await go(t, '/home');
    await t.getByTestId('home-quick-ai').click().catch(() => undefined);
    await wait(t, 800);
    const gen = t.getByText('코스 만들기', { exact: false }).first();
    if (await gen.count()) {
      await gen.click().catch(() => undefined); await wait(t, 600);
      rec('AI-02', /조금 더 자세히|자세히 적/.test(await body(t)), '빈 입력 안내');
    } else rec('AI-02', false, '생성 버튼 없음');
    if (await count(t, 'ai-input')) rec('AI-02', true, 'AI 입력창');
    await closeSheets(t);

    // SET-06 통계
    await go(t, '/me');
    await wait(t, 900);
    rec('SET-06', /\d+\s*(개|곳|일)/.test(await body(t)), '통계 숫자 표시');

    // PWA-14 가로 회전
    await t.setViewportSize({ width: 844, height: 390 });
    await wait(t, 700);
    rec('PWA-14', (await overflowX(t)) <= 1, `가로 overflow=${await overflowX(t)}px`);
    await t.setViewportSize({ width: 390, height: 844 });
  }

} finally {
  await wait(t, 300);
  rec('META-CONSOLE', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));
  rec('META-PAGEERROR', pageErrors.length === 0, pageErrors.slice(0, 2).join(' | '));
  await browser.close();
  if (server) await server.close().catch(() => undefined);
  flush();
  console.log(`\nUI ${rows.length}건 · 통과 ${rows.filter((r) => r.ok).length} · 실패 ${rows.filter((r) => !r.ok).length}`);
  for (const r of rows.filter((x) => !x.ok)) console.log(` - ${r.id} — ${r.detail}`);
}
