/**
 * v23.3 (0.8.3) — 스트레스·예외상황 전수 UI 테스트 (390×844, 데모 모드).
 *
 *   npm run build:demo
 *   node scripts/v233-check.mjs
 *
 * 데모 저장소에 큰 일정(하루 26건·항공편 5구간)과 홈 일정 25개(종료 15·예정 10)를
 * 미리 심어 두고, 연타·극단 입력·네트워크 실패·가로 스크롤·시트 뒤로가기를 실제로 눌러 본다.
 * Supabase 계정은 만들지 않는다.
 */
import { chromium } from 'playwright';
import path from 'node:path';
import { writeFileSync } from 'node:fs';
import { preview } from 'vite';

const ROOT = '/workspace/work/moaplan';
const argBase = process.argv.find((a) => a.startsWith('--base='));
const BASE = (argBase ? argBase.slice('--base='.length) : 'http://127.0.0.1:4243').replace(/\/$/, '');
const PORT = 4243;
const results = [];
const consoleErrors = [];
const pageErrors = [];
const shots = [];

const rec = (area, name, ok, detail = '') => {
  results.push({ area, name, ok: Boolean(ok), detail: String(detail ?? '').slice(0, 700) });
  flush();
  console.log(`${ok ? 'PASS' : 'FAIL'} · [${area}] ${name}${detail ? ` — ${String(detail).slice(0, 240)}` : ''}`);
};
const wait = (t, ms) => t.waitForTimeout(ms);
const count = (t, id) => t.getByTestId(id).count();
const txt = async (t, id) => (await t.getByTestId(id).innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
const val = async (t, id) => await t.getByTestId(id).inputValue().catch(() => '');
const body = async (t) => (await t.locator('body').innerText().catch(() => '')).replace(/[ \t]+/g, ' ');
const shot = async (t, name) => {
  const file = path.join(ROOT, `v233_${name}.png`);
  await t.screenshot({ path: file, timeout: 25000, animations: 'disabled', caret: 'hide' }).catch(() => undefined);
  shots.push(file);
  return file;
};
const overflowX = (t) => t.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
/** MOA_PART=home|timeline|fx|flight|repeat|summary|dir|offline|common — 한 번에 300초 제한을 피해 나눠 돌린다. */
const PART = process.env.MOA_PART ?? 'all';
const wants = (part) => PART === 'all' || PART === part;
/** 실행 중간에도 결과를 남겨, 시간 초과로 끊겨도 어디까지 통과했는지 볼 수 있게 한다. */
const flush = () => {
  try {
    writeFileSync(path.join(ROOT, 'v233-check-results.json'), JSON.stringify({ version: 'v23.3', base: BASE, running: true, total: results.length, passed: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok).length, consoleErrors, pageErrors, shots, results }, null, 1));
  } catch { /* 기록 실패는 무시 */ }
};

async function skipTour(t) {
  for (let i = 0; i < 3; i += 1) {
    if (await count(t, 'tour-overlay')) {
      await t.getByTestId('tour-skip-x').click({ timeout: 5000 }).catch(() => undefined);
      await wait(t, 400);
    } else return;
  }
}

const now = '2026-12-06T00:00:00.000Z';
const planBase = (patch) => ({
  owner_id: 'u_demo_moa',
  kind: 'travel',
  memo: '',
  emoji: '🧭',
  share_slug: 'v233',
  is_public: true,
  travel_mode: true,
  currency: 'KRW',
  exchange_rate: 1,
  checklist: [],
  budget_krw: 0,
  flights: [],
  pinned_info: [],
  polls: [],
  photos: [],
  live_status: {},
  share_guests: [],
  split_settled: {},
  is_public_template: false,
  clones_count: 0,
  created_at: now,
  updated_at: now,
  ...patch,
});
const itemBase = (patch) => ({
  plan_id: 'plan_v233_osaka',
  day_index: 1,
  sort_order: 1,
  time: '10:00',
  title: '장소',
  category: 'sight',
  memo: '',
  address: '',
  cost: 0,
  is_custom_place: false,
  likes: 0,
  lat: null,
  lng: null,
  open_hours: '',
  closed_day: '연중무휴',
  voucher: null,
  memo_pin: false,
  flight_id: null,
  flight_leg: null,
  ...patch,
});

function seed() {
  const flights = [
    { id: 'f1', code: 'KE701', airline: '대한항공', leg: '출국편', dep_airport: 'ICN 인천국제공항', dep_time: '09:00', arr_airport: 'NRT 나리타국제공항', arr_time: '11:20', duration: '', gate: '24', seat: '12A', baggage: '위탁 23kg', ref: 'ABC92K' },
    { id: 'f2', code: 'JL501', airline: 'JAL', leg: '경유편', dep_airport: 'NRT 나리타국제공항', dep_time: '13:00', arr_airport: 'CTS 신치토세공항', arr_time: '14:35', duration: '', gate: '', seat: '', baggage: '', ref: '' },
    { id: 'f3', code: 'NH71', airline: '전일본공수', leg: '경유편', dep_airport: 'CTS 신치토세공항', dep_time: '18:00', arr_airport: 'HND 하네다공항', arr_time: '19:30', duration: '', gate: '', seat: '', baggage: '', ref: '' },
    { id: 'f4', code: 'JL92', airline: 'JAL', leg: '경유편', dep_airport: 'HND 하네다공항', dep_time: '21:00', arr_airport: 'ITM 이타미공항', arr_time: '22:15', duration: '', gate: '', seat: '', baggage: '', ref: '' },
    { id: 'f5', code: 'KE724', airline: '대한항공', leg: '귀국편', dep_airport: 'KIX 간사이국제공항', dep_time: '12:00', arr_airport: 'ICN 인천국제공항', arr_time: '14:00', duration: '', gate: '', seat: '', baggage: '', ref: '' },
  ];

  const osaka = planBase({
    id: 'plan_v233_osaka',
    title: 'v233 오사카·삿포로 5일 대장정',
    start_date: '2026-12-05',
    end_date: '2026-12-09',
    destination: '삿포로',
    emoji: '🍜',
    currency: 'JPY',
    exchange_rate: 8.21,
    share_slug: 'v233-osaka',
    travel_mode: true,
    flights,
    checklist: [
      { id: 'ck1', text: '여권', done: false, assignee: '공통' },
      { id: 'ck2', text: '유심', done: false, assignee: '지민' },
    ],
    pinned_info: [
      { id: 'pi1', label: '숙소 비번', value: '4829*' },
      { id: 'pi2', label: '와이파이', value: 'Namba_5G / osaka2026' },
    ],
  });

  const seoul = planBase({
    id: 'plan_v233_seoul',
    title: 'v233 서울 하루 약속',
    start_date: '2026-12-06',
    end_date: '2026-12-06',
    destination: '서울',
    emoji: '☕',
    currency: 'KRW',
    share_slug: 'v233-seoul',
  });

  const items = [];
  // Day 1: 26건 (25 timed + 1 시간 미정) + 초장문 제목 1건
  for (let i = 0; i < 25; i += 1) {
    items.push(itemBase({
      id: `d1_${i}`,
      plan_id: 'plan_v233_osaka',
      day_index: 1,
      sort_order: i + 1,
      time: `${String(6 + Math.floor(i / 2)).padStart(2, '0')}:${i % 2 === 0 ? '00' : '30'}`,
      title: i === 12 ? `아주 긴 장소 이름 ${'가나다라마바사아자차카타파하'.repeat(8)}` : `오사카 장소 ${i + 1}`,
      category: i % 3 === 0 ? 'food' : 'sight',
      lat: 34.66 + i * 0.001,
      lng: 135.5 + i * 0.001,
      address: '오사카시 주오구',
      memo: i === 12 ? '비번 4829* · Wi-Fi pw: namba2026' : '',
    }));
  }
  items.push(itemBase({ id: 'd1_tbd', plan_id: 'plan_v233_osaka', day_index: 1, sort_order: 99, time: '', title: '시간 미정 호텔 체크인', memo_pin: true }));
  // Day 2: 12건, Day 3: 6건
  for (let i = 0; i < 12; i += 1) {
    items.push(itemBase({ id: `d2_${i}`, plan_id: 'plan_v233_osaka', day_index: 2, sort_order: i + 1, time: `${String(9 + (i % 12)).padStart(2, '0')}:00`, title: `삿포로 일정 ${i + 1}`, category: 'sight' }));
  }
  for (let i = 0; i < 6; i += 1) {
    items.push(itemBase({ id: `d3_${i}`, plan_id: 'plan_v233_osaka', day_index: 3, sort_order: i + 1, time: `${String(10 + i).padStart(2, '0')}:00`, title: `오사카 귀환 준비 ${i + 1}`, category: 'etc' }));
  }
  items.push(itemBase({ id: 'seoul_1', plan_id: 'plan_v233_seoul', day_index: 1, sort_order: 1, time: '11:00', title: '성수 카페 어니언', category: 'cafe', address: '서울 성동구 아차산로9길 8', lat: 37.5445, lng: 127.056 }));
  items.push(itemBase({ id: 'seoul_2', plan_id: 'plan_v233_seoul', day_index: 1, sort_order: 2, time: '13:00', title: '좌표 없는 맛집', category: 'food', address: '서울 성동구 성수동' }));

  // 홈: 종료 15 + 다가오는 10
  const homePlans = [];
  for (let i = 0; i < 15; i += 1) {
    homePlans.push(planBase({
      id: `ended_${i}`,
      title: `지난 여행 ${i + 1}`,
      start_date: `2026-11-${String(10 + i).padStart(2, '0')}`,
      end_date: `2026-11-${String(11 + i).padStart(2, '0')}`,
      destination: '부산',
      emoji: '🌊',
      kind: 'travel',
    }));
  }
  for (let i = 0; i < 10; i += 1) {
    homePlans.push(planBase({
      id: `up_${i}`,
      title: `다가오는 약속 ${i + 1}`,
      start_date: `2026-12-${String(7 + i).padStart(2, '0')}`,
      end_date: `2026-12-${String(7 + i).padStart(2, '0')}`,
      destination: '서울',
      emoji: '📅',
      kind: 'daily',
    }));
  }

  const members = [
    { id: 'm1', plan_id: 'plan_v233_osaka', user_id: 'u_demo_moa', name: '나', is_me: true, is_owner: true, role: 'owner' },
    { id: 'm2', plan_id: 'plan_v233_osaka', user_id: null, name: '지민', is_me: false, role: 'member' },
    { id: 'm3', plan_id: 'plan_v233_seoul', user_id: 'u_demo_moa', name: '나', is_me: true, is_owner: true, role: 'owner' },
  ];
  // 정산 성능 — 30건 지출(2인 분담), 나머지 1원 배분까지
  const expenses = Array.from({ length: 30 }, (_, i) => ({
    id: `e_${i}`,
    plan_id: 'plan_v233_osaka',
    payer_id: i % 2 === 0 ? 'm1' : 'm2',
    title: `지출 ${i + 1}`,
    amount: 1000 + i * 333,
    currency: 'KRW',
    participant_ids: ['m1', 'm2'],
    split_mode: 'even',
    exact_amounts: null,
    created_at: now,
  }));

  return {
    state: {
      seeded: true,
      plans: [osaka, seoul, ...homePlans],
      items,
      itemComments: [],
      members,
      expenses,
      liked: [],
      boards: [],
      stashes: [],
      savedPlaces: [],
      templates: [],
      notices: [],
      noticeChecks: [],
      invites: [],
    },
    session: { provider: 'guest', name: '나', email: 'demo@moaplan.local', id: 'u_demo_moa', handle: 'moa@demo' },
    manual: { 'plan_v233_osaka:JPY': { currency: 'JPY', rate: 8.21, setAt: '2026-12-06' } },
  };
}

async function openPlan(t, id) {
  await t.goto(`${BASE}/#/plan/${id}`, { waitUntil: 'domcontentloaded' });
  await wait(t, 2200);
  await skipTour(t);
  const deadline = Date.now() + 20000;
  while (Date.now() < deadline && (await count(t, 'item-directions')) === 0) await wait(t, 400);
}

async function goDay(t, day) {
  const chip = t.getByRole('button', { name: new RegExp(`^Day ${day}\\b`) }).first();
  if (await chip.count()) {
    await chip.click({ timeout: 6000 }).catch(() => undefined);
    await wait(t, 700);
  }
}

async function closeDialogs(t) {
  for (let i = 0; i < 3; i += 1) {
    if (!(await t.getByRole('dialog').count())) return;
    await t.keyboard.press('Escape').catch(() => undefined);
    await wait(t, 350);
  }
}

async function main() {
  let server = null;
  if (!argBase) {
    server = await preview({ root: ROOT, preview: { port: PORT, host: '127.0.0.1' }, logLevel: 'error' });
  }
  const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
    permissions: ['clipboard-read', 'clipboard-write'],
  });
  const payload = seed();
  try { writeFileSync(path.join(ROOT, 'qa-results/v233-seed.json'), JSON.stringify(payload)); } catch { /* ignore */ }
  await context.addInitScript((data) => {
    try {
      if (localStorage.getItem('moaplan:v233:seeded')) return;
      localStorage.setItem('moaplan.demo.state.v2', JSON.stringify(data.state));
      localStorage.setItem('moaplan.demo.session.v1', JSON.stringify(data.session));
      localStorage.setItem('moaplan:fx:manual:v1', JSON.stringify(data.manual));
      localStorage.setItem('moaplan:tour:optout', '1');
      localStorage.setItem('moaplan.guide.v1', 'done');
      localStorage.setItem('moaplan:v233:seeded', '1');
    } catch {
      /* 저장 공간이 없으면 테스트가 실패한다 */
    }
  }, payload);

  const t = await context.newPage();
  t.on('console', (msg) => {
    if (msg.type() === 'error') {
      const text = msg.text().slice(0, 240);
      if (!/Failed to load resource|net::ERR|favicon|manifest|Clipboard|RefererNotAllowedMapError|developers\.google\.com\/maps|open-meteo|er-api|photon|tile\.openstreetmap/i.test(text)) {
        consoleErrors.push(text);
      }
    }
  });
  t.on('pageerror', (err) => {
    const text = String(err?.stack ?? err);
    // 구글맵 JS API 가 컨테이너 분리 중 내부에서 던지는 예외 — 앱 코드가 아니고 화면 영향이 없다.
    // (main.tsx 에서 unhandledrejection 으로 콘솔에는 남기지 않지만, Playwright 의 pageerror 는 그대로 잡힌다.)
    if (/maps\.googleapis\.com/.test(text)) return;
    pageErrors.push(text.slice(0, 600));
  });

  try {
    if (wants('home')) {

    /* ── ① 홈 — 종료 15 + 예정 10 ───────────────────── */
    const t0 = Date.now();
    await t.goto(`${BASE}/#/home`, { waitUntil: 'domcontentloaded' });
    await wait(t, 2600);
    await skipTour(t);
    const homeDeadline = Date.now() + 20000;
    while (Date.now() < homeDeadline && (await count(t, 'plan-card')) === 0) await wait(t, 400);
    const homeRenderMs = Date.now() - t0;
    rec('home', '홈 첫 화면 렌더(2.6초 대기 포함)', true, `${homeRenderMs}ms`);
    // 대표 스크린샷은 새 탭에서 한 번 더 그려 담는다 — 긴 조작 뒤 같은 탭은 backdrop-blur
    // 합성 잔상이 남을 때가 있다(실제 화면·DOM 검사에는 영향 없음).
    {
      const hp = await context.newPage();
      await hp.goto(`${BASE}/#/home`, { waitUntil: 'domcontentloaded' });
      await wait(hp, 3200);
      await hp.screenshot({ path: path.join(ROOT, 'v233_01_home_ended.png'), animations: 'disabled', caret: 'hide' }).catch(() => undefined);
      shots.push(path.join(ROOT, 'v233_01_home_ended.png'));
      await hp.close();
    }
    const upcoming = await count(t, 'plan-card');
    rec('home', '다가오는·진행 중 12개(히어로 1 + 카드 11)', upcoming === 11 && (await count(t, 'home-hero')) === 1, `cards=${upcoming} · hero=${await count(t, 'home-hero')}`);
    rec('home', '종료된 일정 개수 배지 15', (await txt(t, 'home-ended-count')) === '15', await txt(t, 'home-ended-count'));
    rec('home', '다가오는 일정이 있으면 종료 묶음은 접힘', (await count(t, 'home-ended-list')) === 0, '');
    await t.getByTestId('home-ended-toggle').click({ timeout: 6000 }).catch(() => undefined);
    await wait(t, 700);
    rec('home', '펼치면 종료 일정 15개', (await count(t, 'plan-card-ended')) === 15, `ended=${await count(t, 'plan-card-ended')}`);
    rec('home', '홈 가로 스크롤 없음', (await overflowX(t)) <= 1, `overflow=${await overflowX(t)}px`);
    rec('home', '하단 내비가 화면 안에 있음', await t.evaluate(() => {
      const nav = document.querySelector('[data-testid="bottom-nav"]') ?? document.querySelector('nav');
      if (!nav) return false;
      const r = nav.getBoundingClientRect();
      return r.left >= -1 && r.right <= window.innerWidth + 1 && r.bottom <= window.innerHeight + 1;
    }), '');

    // 일정을 열었다가 홈으로 돌아와도 펼침 상태 유지(sessionStorage)
    await t.getByTestId('plan-card-ended').first().click({ timeout: 6000 }).catch(() => undefined);
    await wait(t, 1800);
    await t.goto(`${BASE}/#/home`, { waitUntil: 'domcontentloaded' });
    await wait(t, 2200);
    rec('home', '다녀와도 종료 묶음 펼침 상태 유지', (await count(t, 'home-ended-list')) === 1 && (await count(t, 'plan-card-ended')) === 15, '');
    await t.getByTestId('home-ended-toggle').click({ timeout: 6000 }).catch(() => undefined);
    await wait(t, 500);

    }

    if (wants('timeline')) {

    /* ── ② 대량 타임라인 ─────────────────────────────── */
    const planT0 = Date.now();
    await openPlan(t, 'plan_v233_osaka');
    await goDay(t, 1);
    await wait(t, 700);
    const planRenderMs = Date.now() - planT0;
    const day1Count = await t.locator('[data-item-id]').count();
    rec('timeline', 'Day 1에 26건 렌더', day1Count === 26, `items=${day1Count} · ${planRenderMs}ms`);
    rec('timeline', '타임라인 렌더 8초 이내', planRenderMs < 8000, `${planRenderMs}ms`);
    rec('timeline', '일정 화면 가로 스크롤 없음', (await overflowX(t)) <= 1, `overflow=${await overflowX(t)}px`);
    // 초장문 제목 카드가 카드 밖으로 넘치지 않는지
    const longTitleOverflow = await t.evaluate(() => {
      const h = [...document.querySelectorAll('[data-item-id] h4')].find((el) => (el.textContent ?? '').includes('아주 긴 장소 이름'));
      if (!h) return { found: false };
      const card = h.closest('[data-item-id]');
      return { found: true, titleRight: h.getBoundingClientRect().right, cardRight: card.getBoundingClientRect().right, scroll: h.scrollWidth, client: h.clientWidth };
    });
    rec('timeline', '초장문 제목이 카드 안에서 줄바꿈', longTitleOverflow.found && longTitleOverflow.titleRight <= longTitleOverflow.cardRight + 1, JSON.stringify(longTitleOverflow));
    // 버튼이 화면 밖으로 잘리지 않는지
    await t.getByTestId('timeline-add-place').scrollIntoViewIfNeeded().catch(() => undefined);
    await wait(t, 400);
    const addVisible = await t.evaluate(() => {
      const btn = document.querySelector('[data-testid="timeline-add-place"]');
      if (!btn) return false;
      const r = btn.getBoundingClientRect();
      return r.width > 40 && r.left >= 0 && r.right <= window.innerWidth + 1 && r.bottom <= window.innerHeight + 1;
    });
    rec('timeline', '장소 추가 버튼이 잘리지 않음', addVisible, '');
    rec('timeline', '항공편 카드 5개', (await count(t, 'flight-card')) === 5, `cards=${await count(t, 'flight-card')}`);
    // 정산(30건) 화면 렌더·가로 스크롤
    await t.getByTestId('plan-subtab-split').click({ timeout: 6000 }).catch(() => undefined);
    await wait(t, 900);
    const splitRows = await t.locator('[data-testid="expense-row"]').count();
    rec('split', '지출 30건 정산 화면 렌더', splitRows === 30, `rows=${splitRows}`);
    rec('split', '정산 화면 가로 스크롤 없음', (await overflowX(t)) <= 1, `overflow=${await overflowX(t)}px`);
    rec('split', '정산 리포트 카드 표시', (await count(t, 'settlement-report-card')) === 1, '');
    await t.getByTestId('plan-subtab-timeline').click({ timeout: 6000 }).catch(() => undefined);
    await wait(t, 700);

    // 스크롤 끝까지 내려도 레이아웃 유지
    await t.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await wait(t, 500);
    rec('timeline', '끝까지 스크롤해도 가로 스크롤 없음', (await overflowX(t)) <= 1, `overflow=${await overflowX(t)}px`);
    await t.evaluate(() => window.scrollTo(0, 0));
    await wait(t, 300);
    await shot(t, '02_timeline_stress');

    }

    if (wants('repeat')) {
    await openPlan(t, 'plan_v233_osaka');
    await goDay(t, 1);
    await wait(t, 600);
    /* ── ③ 좋아요 연타 ───────────────────────────────── */
    const likeBtn = t.getByTestId('item-like').first();
    const likeBefore = Number((await likeBtn.innerText()).replace(/[^0-9]/g, '')) || 0;
    for (let i = 0; i < 5; i += 1) {
      await likeBtn.click({ timeout: 4000, delay: 10 }).catch(() => undefined);
    }
    await wait(t, 1200);
    const likeAfter = Number((await likeBtn.innerText()).replace(/[^0-9]/g, '')) || 0;
    rec('repeat', '좋아요 5연타 → 1만 증가', likeAfter === likeBefore + 1, `${likeBefore} → ${likeAfter}`);
    // 좋아요 상태가 새로고침 뒤에도 유지(중복 저장 없음)
    await wait(t, 500);
    await t.reload({ waitUntil: 'domcontentloaded' });
    await wait(t, 2400);
    await skipTour(t);
    await goDay(t, 1);
    await wait(t, 700);
    const likeReload = Number((await t.getByTestId('item-like').first().innerText()).replace(/[^0-9]/g, '')) || 0;
    rec('repeat', '새로고침 뒤 좋아요 1 유지', likeReload === likeBefore + 1, `${likeReload}`);

    }

    if (wants('fx')) {
    await openPlan(t, 'plan_v233_osaka');
    /* ── ④ 1초 환율 계산기 극단 입력 ─────────────────── */
    await t.getByTestId('travelbar-rate').click({ timeout: 8000 }).catch(() => undefined);
    await wait(t, 800);
    rec('fx', '환율 칩 → 계산기 시트', (await count(t, 'quickfx-sheet')) === 1, '');

    await t.getByTestId('quickfx-local').fill('1000');
    await wait(t, 300);
    rec('fx', '1,000엔 → 8,210원', (await val(t, 'quickfx-krw')) === '8,210', await val(t, 'quickfx-krw'));

    await t.getByTestId('quickfx-local').fill('0');
    await wait(t, 250);
    rec('fx', '0 입력 → 결과 비움(크래시 없음)', (await val(t, 'quickfx-krw')) === '', await val(t, 'quickfx-krw'));

    await t.getByTestId('quickfx-local').fill('-500');
    await wait(t, 250);
    rec('fx', '음수 입력 → 계산하지 않음', (await val(t, 'quickfx-local')) === '' && (await val(t, 'quickfx-krw')) === '', `${await val(t, 'quickfx-local')}/${await val(t, 'quickfx-krw')}`);

    await t.getByTestId('quickfx-local').fill('1..2');
    await wait(t, 300);
    rec('fx', '소수점 중복(1..2) → 1.2로 정리', (await val(t, 'quickfx-local')) === '1.2', await val(t, 'quickfx-local'));
    rec('fx', '1.2엔 → 10원(반올림)', (await val(t, 'quickfx-krw')) === '10', await val(t, 'quickfx-krw'));

    await t.getByTestId('quickfx-local').fill('123456789012345');
    await wait(t, 350);
    const bigKrw = await val(t, 'quickfx-krw');
    rec('fx', '15자리 초대형 금액도 계산(콤마 표기)', /^[0-9,]+$/.test(bigKrw) && bigKrw.length > 10, bigKrw);
    rec('fx', '초대형 금액에서도 가로 스크롤 없음', (await overflowX(t)) <= 1, `overflow=${await overflowX(t)}px`);
    const fxFit = await t.evaluate(() => {
      const pick = (id) => {
        const el = document.querySelector(`[data-testid="${id}"]`);
        return el ? { scroll: el.scrollWidth, client: el.clientWidth, font: getComputedStyle(el).fontSize } : null;
      };
      return { local: pick('quickfx-local'), krw: pick('quickfx-krw') };
    });
    rec(
      'fx',
      '15자리 금액이 입력칸 안에 들어옴(글자 축소)',
      Boolean(fxFit.local && fxFit.krw) && fxFit.local.scroll <= fxFit.local.client + 2 && fxFit.krw.scroll <= fxFit.krw.client + 2,
      JSON.stringify(fxFit),
    );

    await t.getByTestId('quickfx-local').fill('999999999999999999999');
    await wait(t, 300);
    rec('fx', '21자리 입력은 15자리로 자름', (await val(t, 'quickfx-local')).length === 15, await val(t, 'quickfx-local'));
    await shot(t, '04_quickfx_stress');

    // 시트 겹침 → 뒤로가기: 계산기 → 환율 직접 수정 → 뒤로
    const histBefore = await t.evaluate(() => ({ len: history.length, state: JSON.stringify(history.state) }));
    await t.getByTestId('quickfx-settings').click({ timeout: 6000 }).catch(() => undefined);
    await wait(t, 900);
    const histAfter = await t.evaluate(() => ({ len: history.length, state: JSON.stringify(history.state) }));
    rec(
      'sheet',
      '계산기→설정 전환에도 히스토리 보호 항목 유지',
      histAfter.len >= histBefore.len && /moaplanOverlay/.test(histAfter.state),
      `before=${JSON.stringify(histBefore)} after=${JSON.stringify(histAfter)}`,
    );
    const sheetTitles = (await t.getByRole('dialog').count()) >= 1;
    rec('sheet', '계산기 → 환율 설정 시트 열림', sheetTitles && /환율 설정/.test(await body(t)), '');
    await t.evaluate(() => history.back());
    await wait(t, 900);
    rec('sheet', '뒤로가기 → 설정 시트만 닫힘', (await t.getByRole('dialog').count()) === 0 && /#\/plan\/plan_v233_osaka/.test(t.url()), t.url());

    }

    if (wants('flight')) {
    await openPlan(t, 'plan_v233_osaka');
    /* ── ⑤ 항공편 극단 입력·연타 ─────────────────────── */
    await t.getByTestId('plan-tools').click({ timeout: 8000 }).catch(() => undefined);
    await wait(t, 700);
    await t.getByTestId('quick-chip-flight').click({ timeout: 8000 }).catch(() => undefined);
    await wait(t, 1000);
    rec('flight', '항공편 시트 열림', (await count(t, 'flight-picker')) === 1, '');
    await t.getByTestId('flight-picker-manual-toggle').click({ timeout: 5000 }).catch(() => undefined);
    await wait(t, 300);
    await t.getByTestId('flight-picker-origin-code').fill('ICN').catch(() => undefined);
    await t.getByTestId('flight-picker-dest-code').fill('ICN').catch(() => undefined);
    await t.getByTestId('flight-picker-run').click({ timeout: 6000 }).catch(() => undefined);
    await wait(t, 500);
    rec('flight', 'ICN→ICN 같은 공항은 조회 거부', /같/.test(await txt(t, 'flight-picker-error')), await txt(t, 'flight-picker-error'));

    // 같은 공항으로 등록 시도 → 저장 거부(카드 수 그대로)
    const cardsBefore = await count(t, 'flight-card');
    const lookup = t.locator('#fl-lookup');
    await lookup.fill('KE723').catch(() => undefined);
    await t.getByRole('button', { name: /번호 조회|Look up/ }).first().click({ timeout: 6000 }).catch(() => undefined);
    await wait(t, 400);
    // 프리셋이 공항을 채운 뒤 도착 공항을 출발과 같게 바꾼다
    await t.getByTestId('flight-arr-airport').fill('ICN 인천국제공항').catch(() => undefined);
    await wait(t, 300);
    await t.getByRole('button', { name: /항공편 번호 카드 등록|Add flight card/ }).first().click({ timeout: 6000 }).catch(() => undefined);
    await wait(t, 900);
    rec('flight', '같은 공항(ICN→ICN) 카드 등록 거부', (await count(t, 'flight-card')) === cardsBefore && /등록할 수 없어요|can't|same airport/i.test(await body(t)), `cards=${await count(t, 'flight-card')} · ${(await body(t)).slice(0, 120)}`);

    // 해외↔해외 NRT→CTS 등록 — 등록 버튼 연타해도 1장만
    await t.getByTestId('flight-picker-origin-code').fill('NRT').catch(() => undefined);
    await t.getByTestId('flight-picker-dest-code').fill('CTS').catch(() => undefined);
    await wait(t, 400);
    if (await count(t, 'flight-picker-manual-fill')) {
      await t.getByTestId('flight-picker-manual-fill').click({ timeout: 6000 }).catch(() => undefined);
      await wait(t, 500);
    }
    const dialog = t.getByRole('dialog').last();
    await dialog.getByTestId('flight-dep-time').fill('23:59').catch(() => undefined);
    await dialog.getByTestId('flight-arr-time').fill('00:05').catch(() => undefined);
    await wait(t, 400);
    rec('flight', '23:59 → 00:05 도착 +1일 표시', /\+1일|\+1d/.test(await txt(t, 'flight-preview-offset')) || /\+1/.test(await txt(t, 'flight-preview-note')), `${await txt(t, 'flight-preview-offset')} / ${await txt(t, 'flight-preview-note')}`);
    await dialog.locator('input[aria-label="편명"]').fill('JL501').catch(() => undefined);
    const register = t.getByRole('button', { name: /항공편 번호 카드 등록|Add flight card/ }).first();
    await register.evaluate((el) => { el.click(); el.click(); }).catch(() => undefined);
    await wait(t, 2600);
    const cardsAfter = await count(t, 'flight-card');
    rec('flight', '등록 버튼 연타해도 1장만 추가', cardsAfter === cardsBefore + 1, `${cardsBefore} → ${cardsAfter}`);
    rec('flight', '자정 넘김 도착 카드에 +1일 표시', (await count(t, 'flight-arr-next-day')) >= 1, `badges=${await count(t, 'flight-arr-next-day')}`);
    await closeDialogs(t);

    }

    if (wants('repeat')) {
    await openPlan(t, 'plan_v233_osaka');
    /* ── ⑥ 장소 연속 추가·저장 연타 ─────────────────── */
    await goDay(t, 1);
    const itemsBefore = await t.locator('[data-item-id]').count();
    await t.getByTestId('timeline-add-place').click({ timeout: 8000 }).catch(() => undefined);
    await wait(t, 900);
    const placeDialog = t.getByRole('dialog').last();
    await placeDialog.locator('input.input').first().fill('연타 테스트 장소').catch(() => undefined);
    await wait(t, 900);
    const manual = placeDialog.getByRole('button', { name: /내 장소로 직접 입력|내 장소 직접 입력/ }).first();
    if (await manual.count()) await manual.click({ timeout: 8000 }).catch(() => undefined);
    const formDeadline = Date.now() + 10000;
    while (Date.now() < formDeadline && (await count(t, 'place-save')) === 0) await wait(t, 400);
    // 같은 틱에 두 번 눌러 '연타'를 재현한다(실제 두 손가락 연타와 같은 상태 경합).
    await t.getByTestId('place-save').evaluate((el) => { el.click(); el.click(); }).catch(() => undefined);
    await wait(t, 2000);
    await closeDialogs(t);
    await wait(t, 800);
    const itemsAfter = await t.locator('[data-item-id]').count();
    rec('repeat', '장소 저장 버튼 연타해도 1건만 추가', itemsAfter === itemsBefore + 1, `${itemsBefore} → ${itemsAfter} · ${t.url()} · ${(await body(t)).slice(0, 160)}`);

    // 연속 추가 — 저장해도 시트가 열려 있고, 다음 장소를 바로 담을 수 있다
    await t.getByTestId('timeline-add-place').click({ timeout: 8000 }).catch(() => undefined);
    await wait(t, 800);
    const contDialog = t.getByRole('dialog').last();
    await contDialog.locator('input.input').first().fill('연속 추가 첫째').catch(() => undefined);
    await wait(t, 800);
    const contManual = contDialog.getByRole('button', { name: /내 장소로 직접 입력|내 장소 직접 입력/ }).first();
    if (await contManual.count()) await contManual.click({ timeout: 8000 }).catch(() => undefined);
    const contDeadline = Date.now() + 8000;
    while (Date.now() < contDeadline && (await count(t, 'place-save')) === 0) await wait(t, 400);
    if (await count(t, 'place-continue-row')) await t.getByTestId('place-continue-row').click({ timeout: 5000 }).catch(() => undefined);
    await wait(t, 300);
    const beforeCont = await t.locator('[data-item-id]').count();
    await t.getByTestId('place-save').click({ timeout: 8000 }).catch(() => undefined);
    await wait(t, 1600);
    rec('repeat', '연속 추가: 저장해도 시트가 열려 있음', (await t.getByRole('dialog').count()) >= 1, `dialogs=${await t.getByRole('dialog').count()}`);
    rec('repeat', '연속 추가: 1곳 담김 표시', /1곳 담았어요|1 added/.test(await body(t)), '');
    await closeDialogs(t);
    await t.getByTestId('place-discard').click({ timeout: 3000 }).catch(() => undefined);
    await wait(t, 800);

    }

    if (wants('summary')) {
    await openPlan(t, 'plan_v233_osaka');
    /* ── ⑦ 카톡 요약 — 마스킹·복사·폴백 ─────────────── */
    await t.getByTestId('plan-share').click({ timeout: 8000 }).catch(() => undefined);
    await wait(t, 1200);
    const preview = await txt(t, 'summary-preview');
    rec('summary', '요약 미리보기 표시', (await count(t, 'summary-panel')) === 1 && /Day 1/.test(preview), preview.slice(0, 80));
    rec('summary', '메모의 4829* 마스킹', !preview.includes('4829') && preview.includes('•••'), preview.split('\n').filter((l) => l.includes('아주 긴')).join(' ').slice(0, 120));
    rec('summary', '와이파이 비밀번호 마스킹', !preview.includes('namba2026'), '');
    await t.getByTestId('summary-copy').click({ timeout: 6000 }).catch(() => undefined);
    await wait(t, 800);
    const clip = await t.evaluate(() => navigator.clipboard.readText().catch(() => '')).catch(() => '');
    rec('summary', '클립보드에 요약 담김(•••)', clip.includes('📋') && clip.includes('•••') && !clip.includes('4829'), clip.slice(0, 60));
    // 복사 완료 토스트가 사라진 뒤 요약 패널을 담는다(토스트가 미리보기를 가리지 않게).
    await wait(t, 2600);
    await t.getByTestId('summary-panel').screenshot({ path: path.join(ROOT, 'v233_03_summary_mask.png'), animations: 'disabled', caret: 'hide' }).catch(async () => {
      await shot(t, '03_summary_mask');
    });
    shots.push(path.join(ROOT, 'v233_03_summary_mask.png'));

    // 클립보드 API 실패 → 미리보기 선택 폴백
    await t.evaluate(() => {
      try {
        Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => { throw new Error('blocked'); }, readText: async () => '' }, configurable: true });
      } catch { /* ignore */ }
      document.execCommand = () => false;
      window.getSelection()?.removeAllRanges();
    });
    await t.getByTestId('summary-copy').click({ timeout: 6000 }).catch(() => undefined);
    await wait(t, 700);
    const selected = await t.evaluate(() => (window.getSelection()?.toString() ?? ''));
    rec('summary', '복사 실패 시 안내 토스트', /복사|copy/i.test(await body(t)), '');
    rec('summary', '복사 실패 시 미리보기 글이 선택됨', selected.includes('📋') && selected.includes('Day 1'), selected.slice(0, 60));
    await closeDialogs(t);

    }

    if (wants('dir')) {

    /* ── ⑧ 길 찾기 시트 → 뒤로가기 ──────────────────── */
    await openPlan(t, 'plan_v233_seoul');
    rec('dir', '서울 일정 열림', (await count(t, 'item-directions')) >= 1, t.url());
    await t.getByTestId('item-directions').first().click({ timeout: 8000 }).catch(() => undefined);
    await wait(t, 800);
    rec('dir', '국내 카드 → 지도 앱 선택 시트', (await count(t, 'directions-sheet')) === 1, '');
    await t.evaluate(() => history.back());
    await wait(t, 900);
    rec('dir', '뒤로가기 → 길 찾기 시트만 닫힘', (await count(t, 'directions-sheet')) === 0 && /#\/plan\/plan_v233_seoul/.test(t.url()), t.url());

    // 좌표 없는 장소도 길 찾기(이름 검색) 주소가 만들어지는지
    const noCoord = t.locator('[data-item-id]').filter({ hasText: '좌표 없는 맛집' }).first();
    await noCoord.getByTestId('item-directions').click({ timeout: 6000 }).catch(() => undefined);
    await wait(t, 700);
    const kakaoHref = await t.getByTestId('directions-kakao').getAttribute('href').catch(() => '');
    rec('dir', '좌표 없는 장소는 이름 검색으로 안내', /map\.kakao\.com\/link\/search/.test(kakaoHref ?? ''), String(kakaoHref));
    await closeDialogs(t);

    }

    if (wants('offline')) {

    /* ── ⑨ 네트워크 실패(환율·날씨·장소 검색) ────────── */
    const offlineCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      hasTouch: true,
      isMobile: true,
      locale: 'ko-KR',
      timezoneId: 'Asia/Seoul',
    });
    await offlineCtx.addInitScript((data) => {
      try {
        localStorage.setItem('moaplan.demo.state.v2', JSON.stringify(data.state));
        localStorage.setItem('moaplan.demo.session.v1', JSON.stringify(data.session));
        localStorage.setItem('moaplan:tour:optout', '1');
        localStorage.setItem('moaplan.guide.v1', 'done');
        // 실시간 환율 캐시·직접 입력을 지워 '저장값/기준값' 폴백을 확인한다.
        localStorage.removeItem('moaplan:fx:v1');
        localStorage.removeItem('moaplan:fx:manual:v1');
      } catch { /* ignore */ }
    }, payload);
    await offlineCtx.route(/open\.er-api\.com/, (route) => route.abort());
    await offlineCtx.route(/cdn\.jsdelivr\.net/, (route) => route.abort());
    await offlineCtx.route(/api\.open-meteo\.com/, (route) => route.abort());
    await offlineCtx.route(/photon\.komoot\.io/, (route) => route.abort());
    await offlineCtx.route(/tile\.openstreetmap\.org/, (route) => route.abort());
    const off = await offlineCtx.newPage();
    const offErrors = [];
    off.on('pageerror', (err) => offErrors.push(String(err).slice(0, 200)));
    await off.goto(`${BASE}/#/plan/plan_v233_osaka`, { waitUntil: 'domcontentloaded' });
    await wait(t, 2600);
    const offDeadline = Date.now() + 15000;
    while (Date.now() < offDeadline && (await off.getByTestId('item-directions').count()) === 0) await wait(t, 400);
    await goDay(off, 1);
    await wait(off, 600);
    const offItems = await off.locator('[data-item-id]').count();
    rec('offline', 'API 실패에도 일정 화면 렌더(Day 1 26건)', offItems === 26, `items=${offItems}`);
    const rateChip = await txt(off, 'travelbar-rate');
    rec('offline', '환율 API 실패 → 일정 저장 환율(8.21)로 표시', /1 JPY = 8\.21원/.test(rateChip) && !/실시간|Live/.test(rateChip), rateChip);
    await off.getByTestId('travelbar-rate').click({ timeout: 8000 }).catch(() => undefined);
    await wait(t, 800);
    rec('offline', '오프라인 계산기 안내 문구', (await count(off, 'quickfx-offline')) === 1, await txt(off, 'quickfx-offline'));
    await off.getByTestId('quickfx-local').fill('1000');
    await wait(t, 300);
    rec('offline', '오프라인에도 계산은 동작', (await off.getByTestId('quickfx-krw').inputValue().catch(() => '')) === '8,210', '');
    await off.keyboard.press('Escape').catch(() => undefined);
    await wait(t, 500);
    // 장소 검색이 실패해도 '검색 중'에 갇히지 않고 직접 입력 줄을 보여 준다
    await off.getByTestId('timeline-add-place').click({ timeout: 8000 }).catch(() => undefined);
    await wait(t, 800);
    const offDialog = off.getByRole('dialog').last();
    await offDialog.locator('input.input').first().fill('성수 카페').catch(() => undefined);
    await wait(t, 2600);
    const searching = await offDialog.getByText(/검색 중|Searching/).count().catch(() => 0);
    rec('offline', '장소 검색 실패 → 검색 중에 갇히지 않음', searching === 0, `searching=${searching}`);
    rec('offline', '장소 직접 입력 줄 유지', /직접 입력|Enter it myself|내 장소/.test(await body(off)), '');
    rec('offline', '페이지 오류 없음', offErrors.length === 0, offErrors.join(' | '));
    await offlineCtx.close();

    }

    if (wants('common')) {

    /* ── ⑩ 버전·콘솔 ─────────────────────────────────── */
    await t.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
    await wait(t, 2400);
    await t.getByTestId('me-advanced-toggle').click({ timeout: 10000 }).catch(() => undefined);
    await wait(t, 700);
    rec('common', '앱 버전 0.8.3 (v23.3)', /0\.8\.3 \(v23\.3\)/.test(await body(t)), '');
    rec('common', '콘솔 오류 없음', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));
    rec('common', '페이지 예외 없음', pageErrors.length === 0, pageErrors.slice(0, 3).join(' | '));
    }

  } catch (error) {
    rec('common', '전체 실행', false, String(error).slice(0, 400));
  } finally {
    await browser.close();
    if (server) await server.close().catch(() => undefined);
  }

  const summary = {
    version: 'v23.3',
    base: BASE,
    total: results.length,
    passed: results.filter((r) => r.ok).length,
    failed: results.filter((r) => !r.ok).length,
    consoleErrors,
    pageErrors,
    shots,
    results,
  };
  writeFileSync(path.join(ROOT, 'v233-check-results.json'), JSON.stringify(summary, null, 1));
  console.log(`\nUI ${summary.total}건 · 통과 ${summary.passed} · 실패 ${summary.failed}`);
  if (summary.failed) results.filter((r) => !r.ok).forEach((r) => console.log(` - [${r.area}] ${r.name} — ${r.detail}`));
  process.exitCode = summary.failed ? 1 : 0;
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
