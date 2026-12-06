/**
 * v23.2 (0.8.2) — 1초 환율 계산기 · 타임라인 바로 길 찾기 · 카톡용 일정 요약 복사 390×844 실측.
 *
 *   npm run build:demo
 *   node scripts/v232-check.mjs                          # 로컬 dist (4241)
 *   node scripts/v232-check.mjs --base=https://dkdzlffptm-star.github.io/moaplan/
 *
 * 데모(로컬 저장) 모드로 돌려 Supabase 계정을 만들지 않는다.
 * 일정·장소는 데모 저장소에 미리 심어 두고(seeded) 화면 동작만 본다.
 *
 * 영역:
 *  fx        환율 칩 → 1초 계산기(양방향·빠른 칩·직접 입력 환율 반영)
 *  settings  환율 설정(수동 입력) 시트 회귀 — 저장하면 계산기도 그 값을 쓴다
 *  dir       타임라인 카드 길 찾기(해외=구글맵 바로, 국내=앱 선택 시트)
 *  summary   카톡용 일정 요약 복사(미리보기·클립보드·민감정보 제외)
 *  common    버전 표기·390px 가로 스크롤·콘솔 오류
 */
import { chromium } from 'playwright';
import path from 'node:path';
import { writeFileSync } from 'node:fs';
import { preview } from 'vite';

const ROOT = '/workspace/work/moaplan';
const argBase = process.argv.find((a) => a.startsWith('--base='));
const BASE = (argBase ? argBase.slice('--base='.length) : 'http://127.0.0.1:4241').replace(/\/$/, '');
const results = [];
const consoleErrors = [];
const shots = [];

const rec = (area, name, ok, detail = '') => {
  results.push({ area, name, ok: Boolean(ok), detail: String(detail ?? '').slice(0, 600) });
  console.log(`${ok ? 'PASS' : 'FAIL'} · [${area}] ${name}${detail ? ` — ${String(detail).slice(0, 200)}` : ''}`);
};
const wait = (t, ms) => t.waitForTimeout(ms);
const count = (t, id) => t.getByTestId(id).count();
const txt = async (t, id) => (await t.getByTestId(id).innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
const val = async (t, id) => await t.getByTestId(id).inputValue().catch(() => '');
const body = async (t) => (await t.locator('body').innerText().catch(() => '')).replace(/[ \t]+/g, ' ');
const shot = async (t, name) => {
  const file = path.join(ROOT, `v232_${name}.png`);
  await t.screenshot({ path: file, timeout: 25000 }).catch(() => undefined);
  shots.push(file);
  return file;
};

async function skipTour(t) {
  for (let i = 0; i < 3; i += 1) {
    if (await count(t, 'tour-overlay')) {
      await t.getByTestId('tour-skip-x').click({ timeout: 5000 }).catch(() => undefined);
      await wait(t, 400);
    } else return;
  }
}

/** 데모 저장소에 심어 둘 일정·장소 (실서버 스타터 일정과 같은 모양 — PNR·숙소 비번 포함) */
function seed() {
  const now = '2026-12-06T00:00:00.000Z';
  const planBase = (patch) => ({
    owner_id: 'u_demo_moa',
    kind: 'travel',
    memo: '',
    emoji: '🧭',
    share_slug: 'v232',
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
    plan_id: 'plan_v232_osaka',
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

  const osaka = planBase({
    id: 'plan_v232_osaka',
    title: 'v232 오사카 먹방 여행',
    start_date: '2026-12-05',
    end_date: '2026-12-07',
    destination: '오사카',
    emoji: '🍜',
    currency: 'JPY',
    exchange_rate: 9.4,
    share_slug: 'v232-osaka',
    checklist: [
      { id: 'ck1', text: '여권', done: false, assignee: '공통' },
      { id: 'ck2', text: '유심', done: false, assignee: '지민' },
      { id: 'ck3', text: '충전기', done: true, assignee: '공통' },
    ],
    flights: [
      {
        id: 'fl_v232',
        code: 'KE723',
        airline: '대한항공',
        leg: '출국편',
        dep_airport: 'ICN 인천 T2',
        dep_time: '09:00',
        arr_airport: 'KIX 간사이 T1',
        arr_time: '10:50',
        duration: '1시간 50분',
        gate: '248',
        seat: '32A',
        baggage: '위탁 23kg',
        ref: 'ABC92K',
      },
    ],
    pinned_info: [
      { id: 'pi1', label: '숙소 비번', value: '4829*' },
      { id: 'pi2', label: '와이파이', value: 'Namba_5G' },
    ],
  });

  const seoul = planBase({
    id: 'plan_v232_seoul',
    title: 'v232 서울 주말 약속',
    start_date: '2026-12-06',
    end_date: '2026-12-06',
    destination: '서울',
    emoji: '☕',
    currency: 'KRW',
    share_slug: 'v232-seoul',
  });

  // 외국 출발 항공편(도쿄→삿포로)을 넣어 볼 일정 — 항공편 카드가 없는 상태로 시작한다.
  const hokkaido = planBase({
    id: 'plan_v232_hokkaido',
    title: 'v232 홋카이도 2박 3일',
    start_date: '2026-12-05',
    end_date: '2026-12-07',
    destination: '삿포로',
    emoji: '❄️',
    currency: 'JPY',
    exchange_rate: 8.21,
    share_slug: 'v232-hokkaido',
  });

  const items = [
    itemBase({ id: 'it_namba', plan_id: 'plan_v232_osaka', day_index: 1, sort_order: 1, time: '09:30', title: '난바역 도착', category: 'move', lat: 34.6661, lng: 135.5002 }),
    itemBase({ id: 'it_dotonbori', plan_id: 'plan_v232_osaka', day_index: 1, sort_order: 2, time: '14:00', title: '도톤보리 산책', memo: '타코야키 먹기', lat: 34.6687, lng: 135.5013 }),
    itemBase({ id: 'it_hotel', plan_id: 'plan_v232_osaka', day_index: 1, sort_order: 3, time: '', title: '호텔 체크인 — 프론트 3층', memo_pin: true }),
    itemBase({ id: 'it_osakajo', plan_id: 'plan_v232_osaka', day_index: 2, sort_order: 1, time: '10:00', title: '오사카성', memo: '입장권 미리 예약', lat: 34.6873, lng: 135.5259 }),
    itemBase({
      id: 'it_ichiran',
      plan_id: 'plan_v232_osaka',
      day_index: 2,
      sort_order: 2,
      time: '19:00',
      title: '이치란 라멘',
      voucher: { code: 'VCH-7788-9911', note: '19시 예약', img: '' },
      lat: 34.6719,
      lng: 135.5013,
    }),
    itemBase({
      id: 'it_seongsu',
      plan_id: 'plan_v232_seoul',
      day_index: 1,
      sort_order: 1,
      time: '11:00',
      title: '성수 카페 어니언',
      address: '서울 성동구 아차산로9길 8',
      category: 'cafe',
      lat: 37.5445,
      lng: 127.056,
    }),
  ];

  const members = [
    { id: 'm_v232_1', plan_id: 'plan_v232_osaka', user_id: 'u_demo_moa', name: '나', is_me: true, is_owner: true, role: 'owner' },
    { id: 'm_v232_2', plan_id: 'plan_v232_osaka', user_id: null, name: '지민', is_me: false, role: 'member' },
    { id: 'm_v232_3', plan_id: 'plan_v232_seoul', user_id: 'u_demo_moa', name: '나', is_me: true, is_owner: true, role: 'owner' },
    { id: 'm_v232_4', plan_id: 'plan_v232_hokkaido', user_id: 'u_demo_moa', name: '나', is_me: true, is_owner: true, role: 'owner' },
  ];

  return {
    state: {
      seeded: true,
      plans: [osaka, seoul, hokkaido],
      items,
      itemComments: [],
      members,
      expenses: [],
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
    // 환율을 직접 입력한 상태로 시작 — 실시간 API 값과 무관하게 계산기를 검증한다.
    manual: { 'plan_v232_osaka:JPY': { currency: 'JPY', rate: 8.21, setAt: '2026-12-06' } },
  };
}

async function openPlan(t, id) {
  await t.goto(`${BASE}/#/plan/${id}`, { waitUntil: 'domcontentloaded' });
  await wait(t, 2400);
  await skipTour(t);
  await wait(t, 900);
  // 타임라인이 그려질 때까지 기다린다(장소 카드의 길 찾기 버튼이 기준).
  const deadline = Date.now() + 20000;
  while (Date.now() < deadline && (await t.getByTestId('item-directions').count()) === 0) await wait(t, 500);
}

/** 'Day 1' 칩으로 이동(기본은 현지 오늘이 있는 날) */
async function goDay(t, day) {
  const chip = t.getByRole('button', { name: new RegExp(`^Day ${day}\\b`) }).first();
  if (await chip.count()) {
    await chip.click({ timeout: 6000 }).catch(() => undefined);
    await wait(t, 700);
  }
}

async function main() {
  let server = null;
  if (!argBase) {
    server = await preview({ root: ROOT, preview: { port: 4241, host: '127.0.0.1' }, logLevel: 'error' });
  }
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true,
    locale: 'ko-KR',
    permissions: ['clipboard-read', 'clipboard-write'],
  });
  const payload = seed();
  await context.addInitScript((data) => {
    try {
      if (localStorage.getItem('moaplan:v232:seeded')) return;
      localStorage.setItem('moaplan.demo.state.v2', JSON.stringify(data.state));
      localStorage.setItem('moaplan.demo.session.v1', JSON.stringify(data.session));
      localStorage.setItem('moaplan:fx:manual:v1', JSON.stringify(data.manual));
      localStorage.setItem('moaplan:v232:seeded', '1');
    } catch {
      /* 저장 공간이 없으면 테스트가 실패한다 */
    }
  }, payload);

  const t = await context.newPage();
  t.on('console', (msg) => {
    if (msg.type() === 'error') {
      const text = msg.text().slice(0, 200);
      // RefererNotAllowedMapError: 로컬(127.0.0.1) 주소는 구글맵 키 허용 목록에 없어서 나는 환경 오류.
      if (!/Failed to load resource|net::ERR|favicon|manifest|Clipboard|RefererNotAllowedMapError|developers\.google\.com\/maps/i.test(text)) {
        consoleErrors.push(text);
      }
    }
  });

  try {
    /* ── 준비: 오사카 일정 열기 ─────────────────────────── */
    await openPlan(t, 'plan_v232_osaka');
    rec('fx', '일정 화면 열림', /#\/plan\/plan_v232_osaka/.test(t.url()) && (await count(t, 'item-directions')) > 0, t.url());

    /* ── ① 환율 칩 → 1초 계산기 ────────────────────────── */
    const chip = await txt(t, 'travelbar-rate');
    rec('fx', '상단 환율 칩에 직접 입력 환율', /1 JPY = 8\.21원/.test(chip) && /직접 입력/.test(chip), chip);
    await t.getByTestId('travelbar-rate').click({ timeout: 8000 }).catch(() => undefined);
    await wait(t, 700);
    rec('fx', '환율 칩을 누르면 계산기 시트', (await count(t, 'quickfx-sheet')) === 1, '');
    rec('fx', '계산기 머리말에 환율·출처', /1 JPY = 8\.21원/.test(await txt(t, 'quickfx-rate')) && /직접 입력/.test(await txt(t, 'quickfx-rate-source')), `${await txt(t, 'quickfx-rate')} / ${await txt(t, 'quickfx-rate-source')}`);

    await t.getByTestId('quickfx-local').fill('1000');
    await wait(t, 350);
    rec('fx', '1,000엔 → 8,210원', (await val(t, 'quickfx-krw')) === '8,210', await val(t, 'quickfx-krw'));
    rec('fx', '결과 한 줄 안내', /8,210/.test(await txt(t, 'quickfx-result')), await txt(t, 'quickfx-result'));

    const chips = await t.locator('[data-testid^="quickfx-chip-"]').evaluateAll((els) => els.map((el) => el.getAttribute('data-testid')));
    rec('fx', '엔 빠른 금액 칩 5개(100~10,000)', JSON.stringify(chips) === JSON.stringify(['quickfx-chip-100', 'quickfx-chip-500', 'quickfx-chip-1000', 'quickfx-chip-5000', 'quickfx-chip-10000']), chips.join(','));

    await t.getByTestId('quickfx-chip-1000').click({ timeout: 6000 }).catch(() => undefined);
    await wait(t, 350);
    rec('fx', '칩 1,000 → 현지 1000·원화 8,210', (await val(t, 'quickfx-local')) === '1000' && (await val(t, 'quickfx-krw')) === '8,210', `${await val(t, 'quickfx-local')} / ${await val(t, 'quickfx-krw')}`);
    await shot(t, '01_quickfx');

    await t.getByTestId('quickfx-krw').fill('10000');
    await wait(t, 350);
    rec('fx', '원화 10,000 → 1,218엔(반대 방향)', (await val(t, 'quickfx-local')) === '1,218', await val(t, 'quickfx-local'));
    await t.getByTestId('quickfx-krw').fill('50000');
    await wait(t, 250);
    rec('fx', '원화 50,000 → 6,090엔', (await val(t, 'quickfx-local')) === '6,090', await val(t, 'quickfx-local'));

    /* ── ② 기존 환율 설정 회귀 ─────────────────────────── */
    await t.getByTestId('quickfx-settings').click({ timeout: 8000 }).catch(() => undefined);
    await wait(t, 700);
    rec('settings', '계산기에서 환율 설정 시트로 이어짐', (await t.locator('#travel-rate').count()) === 1, '');
    await t.locator('#travel-rate').fill('9.5').catch(() => undefined);
    await wait(t, 200);
    await t.getByRole('button', { name: /환율 저장/ }).first().click({ timeout: 8000 }).catch(() => undefined);
    await wait(t, 900);
    const chipAfter = await txt(t, 'travelbar-rate');
    rec('settings', '직접 입력한 환율이 저장·반영', /1 JPY = 9\.5원/.test(chipAfter) && /직접 입력/.test(chipAfter), chipAfter);
    await t.getByTestId('travelbar-rate').click({ timeout: 8000 }).catch(() => undefined);
    await wait(t, 600);
    rec('settings', '계산기도 저장한 환율 사용', /1 JPY = 9\.5원/.test(await txt(t, 'quickfx-rate')), await txt(t, 'quickfx-rate'));
    await t.getByTestId('quickfx-local').fill('1000');
    await wait(t, 300);
    rec('settings', '9.5원 기준 1,000엔 = 9,500원', (await val(t, 'quickfx-krw')) === '9,500', await val(t, 'quickfx-krw'));
    await t.getByTestId('quickfx-close').click({ timeout: 6000 }).catch(() => undefined);
    await wait(t, 500);

    /* ── ③ 타임라인 바로 길 찾기 ───────────────────────── */
    await goDay(t, 1);
    await t.getByTestId('item-directions').first().scrollIntoViewIfNeeded().catch(() => undefined);
    await wait(t, 400);
    const dirButtons = await count(t, 'item-directions');
    rec('dir', '장소 카드마다 길 찾기 버튼', dirButtons === 2, `buttons=${dirButtons} (Day 1 장소 2곳)`);
    const memoCard = t.locator('[data-item-id="it_hotel"]');
    rec(
      'dir',
      '순수 메모 카드에는 길 찾기 없음',
      (await memoCard.count()) === 1 && (await memoCard.getByTestId('item-directions').count()) === 0 && (await memoCard.getByTestId('item-map-open').count()) === 0,
      `memoCards=${await memoCard.count()}`,
    );

    const popupPromise = context.waitForEvent('page', { timeout: 12000 }).catch(() => null);
    await t.locator('[data-item-id="it_namba"]').getByTestId('item-directions').click({ timeout: 8000 }).catch(() => undefined);
    const popup = await popupPromise;
    const popupUrl = popup ? popup.url() : '';
    rec('dir', '해외 장소는 구글맵 길 안내가 바로 열림', /google\.com\/maps\/dir\/\?api=1/.test(popupUrl), popupUrl);
    rec('dir', '도착지 좌표가 실려 있음', /destination=34\.6661%2C135\.5002/.test(popupUrl) && /travelmode=transit/.test(popupUrl), popupUrl);
    if (popup) await popup.close().catch(() => undefined);

    /* ── ③-2 외국 출발 항공편(해외↔해외) ────────────────── */
    await openPlan(t, 'plan_v232_hokkaido');
    await t.getByTestId('plan-tools').click({ timeout: 8000 }).catch(() => undefined);
    await wait(t, 700);
    await t.getByTestId('quick-chip-flight').click({ timeout: 8000 }).catch(() => undefined);
    await wait(t, 1000);
    rec('flight', '항공편 추가 시트 열림', (await count(t, 'flight-picker')) === 1, '');
    await t.getByTestId('flight-picker-origin').fill('CDG').catch(() => undefined);
    await wait(t, 500);
    await t.getByTestId('flight-picker-origin-option-CDG').click({ timeout: 6000 }).catch(() => undefined);
    await wait(t, 400);
    await t.getByTestId('flight-picker-dest').fill('LHR').catch(() => undefined);
    await wait(t, 500);
    await t.getByTestId('flight-picker-dest-option-LHR').click({ timeout: 6000 }).catch(() => undefined);
    await wait(t, 500);
    rec('flight', '전 세계 공항 자동완성(파리 CDG·런던 LHR)', /CDG/.test(await val(t, 'flight-picker-origin')) && /LHR/.test(await val(t, 'flight-picker-dest')), `${await val(t, 'flight-picker-origin')} → ${await val(t, 'flight-picker-dest')}`);
    rec('flight', '해외↔해외 노선이면 직접 입력 안내', (await count(t, 'flight-picker-foreign-hint')) === 1, '');
    await t.getByTestId('flight-picker-manual-fill').click({ timeout: 6000 }).catch(() => undefined);
    await wait(t, 500);
    rec('flight', '안내 버튼이 출도착 칸을 채움', /CDG 샤를드골/.test(await val(t, 'flight-dep-airport')) && /LHR 히스로/.test(await val(t, 'flight-arr-airport')), `${await val(t, 'flight-dep-airport')} → ${await val(t, 'flight-arr-airport')}`);
    const flightSheet = t.getByRole('dialog').last();
    await flightSheet.getByTestId('flight-dep-time').fill('10:30').catch(() => undefined);
    await flightSheet.getByTestId('flight-arr-time').fill('10:55').catch(() => undefined);
    await t.locator('#fl-lookup').fill('BA304').catch(() => undefined);
    await t.getByRole('button', { name: /번호 조회|Look up/ }).first().click({ timeout: 6000 }).catch(() => undefined);
    await wait(t, 800);
    const previewNote = await txt(t, 'flight-preview-note');
    rec('flight', '시차 반영 비행시간 미리보기(1시간 25분)', /1시간 25분|1h 25m/.test(previewNote), previewNote);
    rec('flight', '도착 같은 날 표시', /같은 날|same day/.test(previewNote), previewNote);
    await t.getByTestId('flight-preview-note').scrollIntoViewIfNeeded().catch(() => undefined);
    await wait(t, 400);
    await shot(t, '02_flight_add');
    // 저장하지 않고 닫는다(이 화면은 미리보기 확인용) — 카드가 늘지 않아야 한다.
    await t.keyboard.press('Escape').catch(() => undefined);
    await wait(t, 900);
    rec('flight', '닫으면 카드가 생기지 않음', (await count(t, 'flight-card')) === 0, `cards=${await count(t, 'flight-card')}`);

    // 도쿄 09:00 → 삿포로 10:35 (해외↔해외, 같은 날)
    await t.getByTestId('plan-tools').click({ timeout: 8000 }).catch(() => undefined);
    await wait(t, 700);
    await t.getByTestId('quick-chip-flight').click({ timeout: 8000 }).catch(() => undefined);
    await wait(t, 1000);
    await t.getByTestId('flight-picker-origin').fill('NRT').catch(() => undefined);
    await wait(t, 400);
    await t.getByTestId('flight-picker-origin-option-NRT').click({ timeout: 6000 }).catch(() => undefined);
    await t.getByTestId('flight-picker-dest').fill('CTS').catch(() => undefined);
    await wait(t, 400);
    await t.getByTestId('flight-picker-dest-option-CTS').click({ timeout: 6000 }).catch(() => undefined);
    await wait(t, 400);
    await t.getByTestId('flight-picker-manual-fill').click({ timeout: 6000 }).catch(() => undefined);
    await wait(t, 500);
    const flightSheet2 = t.getByRole('dialog').last();
    await flightSheet2.getByTestId('flight-dep-time').fill('09:00').catch(() => undefined);
    await flightSheet2.getByTestId('flight-arr-time').fill('10:35').catch(() => undefined);
    await t.locator('#fl-lookup').fill('JL501').catch(() => undefined);
    await t.getByRole('button', { name: /번호 조회|Look up/ }).first().click({ timeout: 6000 }).catch(() => undefined);
    await wait(t, 700);
    rec('flight', '도쿄→삿포로 비행 1시간 35분', /1시간 35분|1h 35m/.test(await txt(t, 'flight-preview-note')), await txt(t, 'flight-preview-note'));
    await t.getByRole('button', { name: /항공편 번호 카드 등록|Add flight card/ }).first().click({ timeout: 8000 }).catch(() => undefined);
    await wait(t, 2400);
    rec('flight', '해외↔해외 항공편 카드 등록', (await count(t, 'flight-card')) === 1, `cards=${await count(t, 'flight-card')}`);
    const hokkaidoBody = await body(t);
    rec('flight', '나리타 출발·신치토세 도착 일정 자동', /나리타국제공항 출발/.test(hokkaidoBody) && /신치토세공항 도착/.test(hokkaidoBody), '');

    // 자정을 넘기는 두 번째 구간(23:30 → 01:00) — 도착은 다음 날
    await t.getByTestId('plan-tools').click({ timeout: 8000 }).catch(() => undefined);
    await wait(t, 700);
    await t.getByTestId('quick-chip-flight').click({ timeout: 8000 }).catch(() => undefined);
    await wait(t, 1000);
    await t.getByTestId('flight-picker-origin').fill('CTS').catch(() => undefined);
    await wait(t, 400);
    await t.getByTestId('flight-picker-origin-option-CTS').click({ timeout: 6000 }).catch(() => undefined);
    await t.getByTestId('flight-picker-dest').fill('NRT').catch(() => undefined);
    await wait(t, 400);
    await t.getByTestId('flight-picker-dest-option-NRT').click({ timeout: 6000 }).catch(() => undefined);
    await wait(t, 400);
    await t.getByTestId('flight-picker-manual-fill').click({ timeout: 6000 }).catch(() => undefined);
    await wait(t, 500);
    const flightSheet3 = t.getByRole('dialog').last();
    await flightSheet3.getByTestId('flight-dep-time').fill('23:30').catch(() => undefined);
    await flightSheet3.getByTestId('flight-arr-time').fill('01:00').catch(() => undefined);
    await t.locator('#fl-lookup').fill('JL502').catch(() => undefined);
    await t.getByRole('button', { name: /번호 조회|Look up/ }).first().click({ timeout: 6000 }).catch(() => undefined);
    await wait(t, 700);
    rec('flight', '자정 넘긴 편은 도착 +1일로 계산', /\+1일|\+1d/.test(await txt(t, 'flight-preview-note')), await txt(t, 'flight-preview-note'));
    await t.getByRole('button', { name: /항공편 번호 카드 등록|Add flight card/ }).first().click({ timeout: 8000 }).catch(() => undefined);
    await wait(t, 2400);
    rec('flight', '다구간(2번째 항공편) 등록', (await count(t, 'flight-card')) === 2, `cards=${await count(t, 'flight-card')}`);
    rec('flight', '카드에 도착 +1일 배지', (await count(t, 'flight-arr-next-day')) >= 1, '');
    await goDay(t, 2);
    rec('flight', '자정 도착 일정이 다음 날(Day 2)에', /나리타국제공항 도착/.test(await body(t)), '');
    await goDay(t, 1);
    await wait(t, 500);
    await shot(t, '03_timeline');

    /* ── ④ 카톡용 일정 요약 복사 ───────────────────────── */
    await openPlan(t, 'plan_v232_osaka');
    await t.getByTestId('plan-share').click({ timeout: 8000 }).catch(() => undefined);
    await wait(t, 900);
    const preview = await txt(t, 'summary-preview');
    rec('summary', '공유 시트에 요약 패널', (await count(t, 'summary-panel')) === 1, '');
    rec('summary', '요약 첫 줄은 일정 제목', preview.startsWith('📋 v232 오사카 먹방 여행'), preview.slice(0, 60));
    rec('summary', 'Day 1·Day 2와 시간순 장소', /Day 1 · 12\.05\(토\)/.test(preview) && /09:30 난바역 도착/.test(preview) && /14:00 도톤보리 산책 — 타코야키 먹기/.test(preview) && /Day 2 · 12\.06\(일\)/.test(preview), preview.slice(0, 300));
    rec('summary', '항공편 출도착 시간 포함', /KE723/.test(preview) && /인천 T2 09:00 → 간사이 T1 10:50/.test(preview), '');
    rec('summary', '준비물 요약 포함', /🎒 준비물/.test(preview) && /여권/.test(preview), '');
    rec('summary', '민감정보(예약번호) 미포함', !preview.includes('ABC92K'), '');
    rec('summary', '민감정보(숙소 비번·와이파이·바우처) 미포함', !preview.includes('4829*') && !preview.includes('Namba_5G') && !preview.includes('VCH-7788-9911'), '');
    await shot(t, '04_summary');

    await t.getByTestId('summary-copy').click({ timeout: 8000 }).catch(() => undefined);
    await wait(t, 900);
    const clipboard = await t.evaluate(() => navigator.clipboard.readText().catch(() => '')).catch(() => '');
    rec('summary', '복사한 글이 화면 미리보기와 같음', clipboard.length > 40 && clipboard.includes('📋 v232 오사카 먹방 여행') && clipboard.includes('Day 1 · 12.05(토)'), clipboard.slice(0, 80));
    rec('summary', '복사한 글에도 예약번호 없음', !clipboard.includes('ABC92K') && !clipboard.includes('4829*'), '');
    rec('summary', '복사 완료 토스트', /복사했어요/.test(await body(t)), '');
    await t.keyboard.press('Escape').catch(() => undefined);
    await wait(t, 500);

    /* ── ⑤ 국내 장소 길 찾기(앱 선택 시트) ──────────────── */
    await openPlan(t, 'plan_v232_seoul');
    await t.getByTestId('item-directions').first().scrollIntoViewIfNeeded().catch(() => undefined);
    await wait(t, 400);
    await t.locator('[data-testid="item-directions"]').first().click({ timeout: 8000 }).catch(() => undefined);
    await wait(t, 800);
    rec('dir', '국내 장소는 지도 앱 선택 시트', (await count(t, 'directions-sheet')) === 1, '');
    rec('dir', '시트에 장소명', /성수 카페 어니언/.test(await txt(t, 'directions-target')), await txt(t, 'directions-target'));
    const kakaoHref = await t.getByTestId('directions-kakao').getAttribute('href').catch(() => '');
    const naverHref = await t.getByTestId('directions-naver').getAttribute('href').catch(() => '');
    const googleHref = await t.getByTestId('directions-google').getAttribute('href').catch(() => '');
    rec('dir', '카카오맵 link/to (현재 위치→장소)', /map\.kakao\.com\/link\/to\//.test(kakaoHref) && /37\.5445,127\.056/.test(kakaoHref), kakaoHref);
    rec('dir', '네이버지도 길찾기', /map\.naver\.com\/p\/directions\/-\/127\.056,37\.5445/.test(naverHref), naverHref);
    rec('dir', '구글맵 길찾기', /google\.com\/maps\/dir\/\?api=1/.test(googleHref) && /destination=37\.5445%2C127\.056/.test(googleHref), googleHref);
    await t.keyboard.press('Escape').catch(() => undefined);
    await wait(t, 500);

    /* ── ⑥ 공통: 버전·레이아웃 ─────────────────────────── */
    await t.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
    await wait(t, 2200);
    // 앱 버전은 '고급' 안에 있다.
    await t.getByTestId('me-advanced-toggle').click({ timeout: 8000 }).catch(() => undefined);
    await wait(t, 600);
    const meBody = await body(t);
    // v23.3 이후에도 통과하도록 '0.8.x (v23.x)' 표기 자체를 확인한다(버전은 v233 검사에서 고정).
    rec('common', '설정에 새 버전 표기', /0\.8\.\d+ \(v23\.\d+\)/.test(meBody), meBody.slice(0, 120));
    await openPlan(t, 'plan_v232_osaka');
    const overflow = await t.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    rec('common', '390px 가로 스크롤 없음', overflow <= 1, `overflow=${overflow}px`);
    const cardOverflow = await t.evaluate(() => {
      const card = document.querySelector('[data-testid="item-directions"]');
      if (!card) return -1;
      const rect = card.getBoundingClientRect();
      return Math.max(0, Math.round(rect.right - window.innerWidth));
    });
    rec('common', '길 찾기 버튼이 화면 밖으로 넘치지 않음', cardOverflow >= 0 && cardOverflow <= 1, `rightOverflow=${cardOverflow}px`);
    rec('common', '콘솔 오류 없음', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));
  } catch (error) {
    rec('common', '전체 실행', false, String(error).slice(0, 300));
  }

  await browser.close();
  if (server) await server.close().catch(() => undefined);

  const summary = {
    version: 'v23.2',
    base: BASE,
    total: results.length,
    passed: results.filter((r) => r.ok).length,
    failed: results.filter((r) => !r.ok).length,
    consoleErrors,
    shots,
    results,
  };
  writeFileSync(path.join(ROOT, 'qa-results/v232/v232-ui.json'), JSON.stringify(summary, null, 1));
  console.log(`\nUI ${summary.total}건 · 통과 ${summary.passed} · 실패 ${summary.failed}`);
  if (summary.failed) {
    console.log('실패 목록:');
    results.filter((r) => !r.ok).forEach((r) => console.log(` - [${r.area}] ${r.name} — ${r.detail}`));
  }
  process.exitCode = summary.failed ? 1 : 0;
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
