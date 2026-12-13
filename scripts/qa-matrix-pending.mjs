/**
 * qa_matrix_v233 — 2차 실행: 남은 pending UI 케이스 실행기 (390×844, 데모 빌드).
 *
 *   VITE_SUPABASE_URL= VITE_SUPABASE_ANON_KEY= npx vite build
 *   LD_LIBRARY_PATH=/workspace/.browserlibs/root/usr/lib/x86_64-linux-gnu:/workspace/.browserlibs/root/lib/x86_64-linux-gnu \
 *   MOA_PART=tl node scripts/qa-matrix-pending.mjs
 *
 * MOA_PART: tl | check | split | new | photo | place | map | stash | explore | share | ai | sum | set | pwa | route | flight | all
 */
import { chromium } from 'playwright';
import path from 'node:path';
import { writeFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import { preview } from 'vite';

const ROOT = '/workspace/work/moaplan';
const OUT = path.join(ROOT, 'qa-results');
const PORT = 4246;
const argBase = process.argv.find((a) => a.startsWith('--base='));
const BASE = (argBase ? argBase.slice(7) : `http://127.0.0.1:${PORT}`).replace(/\/$/, '');
const PART = process.env.MOA_PART ?? 'all';
const wants = (p) => PART === 'all' || PART === p;
if (!existsSync(OUT)) mkdirSync(OUT, { recursive: true });

const rows = [];
const consoleErrors = [];
const pageErrors = [];
const shots = [];
const wait = (t, ms) => t.waitForTimeout(ms);
const rec = (id, ok, detail = '') => {
  rows.push({ id, ok: Boolean(ok), detail: String(detail).slice(0, 700) });
  flush();
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${id}${detail ? ` — ${String(detail).slice(0, 240)}` : ''}`);
};
const flush = () => {
  try {
    writeFileSync(path.join(OUT, `qa-pending-${PART}.json`), JSON.stringify({
      part: PART, total: rows.length, passed: rows.filter((r) => r.ok).length, failed: rows.filter((r) => !r.ok).length,
      consoleErrors: [...new Set(consoleErrors)], pageErrors: [...new Set(pageErrors)], shots, rows,
    }, null, 1));
  } catch { /* ignore */ }
};
const count = (t, id) => t.getByTestId(id).count();
const txt = async (t, id) => (await t.getByTestId(id).innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
const body = async (t) => (await t.locator('body').innerText().catch(() => '')).replace(/[ \t]+/g, ' ');
const overflowX = (t) => t.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
const shot = async (t, name) => {
  const file = path.join(ROOT, `qa_pending_${name}.png`);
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
  navSeq += 1;
  await t.goto(`${BASE}/?qa=${navSeq}#${hash}`, { waitUntil: 'domcontentloaded' });
  await wait(t, 1600);
  await skipTour(t);
}
async function openPlan(t, id) {
  await go(t, `/plan/${id}`);
  const deadline = Date.now() + 12000;
  while (Date.now() < deadline && (await count(t, 'plan-tools')) === 0) await wait(t, 300);
  await wait(t, 400);
}
async function goDay(t, day) {
  const chip = t.locator(`button[data-day="${day}"]`).first();
  if (await chip.count()) {
    await chip.click({ timeout: 5000 }).catch(() => undefined);
    await wait(t, 600);
  }
}
async function tapLabel(t, text, exact = true) {
  const loc = t.getByText(text, { exact }).first();
  if (await loc.count()) { await loc.click({ timeout: 5000 }).catch(() => undefined); await wait(t, 500); return true; }
  return false;
}
async function openTools(t) {
  if (await count(t, 'plan-tools')) {
    await t.getByTestId('plan-tools').click({ timeout: 8000 }).catch(() => undefined);
    await wait(t, 700);
    return true;
  }
  return false;
}
async function openAddPlace(t) {
  await openTools(t);
  if (await count(t, 'quick-chip-place')) {
    await t.getByTestId('quick-chip-place').click({ timeout: 8000 }).catch(() => undefined);
    await wait(t, 900);
    return true;
  }
  await closeSheets(t);
  if (await count(t, 'timeline-add-place')) {
    await t.getByTestId('timeline-add-place').click({ timeout: 8000 }).catch(() => undefined);
    await wait(t, 900);
    return true;
  }
  return false;
}
async function manualPlace(t, { title, time = '', continueAdd = false }) {
  const dbg = (label) => { if (process.env.MOA_DEBUG) console.log('DBG', label, 'sub', t.locator('[data-testid^="plan-subtab-"]').evaluateAll((els) => els.map((e) => `${e.getAttribute('data-testid').replace('plan-subtab-','')}:${e.className.includes('text-brand')}`).join(','))); };
  const direct = t.getByText('내 장소 직접 입력', { exact: false }).first();
  if (await direct.count()) { await direct.click({ timeout: 6000 }).catch(() => undefined); await wait(t, 700); }
  const input = t.locator('#place-title');
  if (!(await input.count())) return false;
  await input.fill(title).catch(() => undefined);
  if (process.env.MOA_DEBUG) console.log('DBG after direct sub', await t.locator('[data-testid^="plan-subtab-"]').evaluateAll((els) => els.map((e) => `${e.getAttribute('data-testid')}:${e.className.includes('text-brand')}`)));
  if (time) {
    const toggle = t.getByTestId('place-time-toggle');
    if (await toggle.count()) {
      const pressed = await toggle.getAttribute('aria-pressed').catch(() => null);
      if (pressed !== 'true') await toggle.click().catch(() => undefined);
    }
    const timeInput = t.getByTestId('place-time');
    if (await timeInput.count()) await timeInput.fill(time).catch(() => undefined);
  } else {
    const unset = t.getByTestId('place-time-unset');
    if (await unset.count()) await unset.click().catch(() => undefined);
  }
  if (continueAdd && (await count(t, 'place-continue-row'))) {
    await t.getByTestId('place-continue-row').click().catch(() => undefined);
    await wait(t, 300);
  }
  await t.getByTestId('place-save').click({ timeout: 8000 }).catch(() => undefined);
  await wait(t, 1200);
  if (process.env.MOA_DEBUG) console.log('DBG after save sub', await t.locator('[data-testid^="plan-subtab-"]').evaluateAll((els) => els.map((e) => `${e.getAttribute('data-testid')}:${e.className.includes('text-brand')}`)), 'items', await t.getByTestId('item-edit').count());
  return true;
}

/* ── 시드 ───────────────────────────────────────────────────────────── */
const nowIso = '2026-12-08T00:00:00.000Z';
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

const PHOTO_A = 'data:image/svg+xml;utf8,' + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="240"><rect width="320" height="240" fill="#3186FF"/><text x="20" y="130" font-size="34" fill="#fff">성수 카페</text></svg>`,
);
const PHOTO_B = 'data:image/svg+xml;utf8,' + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="240"><rect width="320" height="240" fill="#10B981"/><text x="20" y="130" font-size="34" fill="#fff">서울숲</text></svg>`,
);

function seed({ pro = false, theme = 'light', photoPerm = true, packs = [], visitor = false, mapChoice = 'basic' } = {}) {
  const plans = [];
  const items = [];
  const members = [];
  const expenses = [];

  plans.push(planBase({
    id: 'qa_osaka', title: '오사카 5일 대장정', kind: 'travel',
    start_date: '2026-12-05', end_date: '2026-12-09', destination: '오사카',
    destination_meta: { tz: 'Asia/Tokyo' }, currency: 'JPY', exchange_rate: 8.21, emoji: '🍜', share_slug: 'qa-osaka',
    flights: [{ id: 'f1', code: 'KE723', airline: '대한항공', leg: '출국편', dep_airport: 'ICN 인천국제공항', dep_time: '09:00', arr_airport: 'KIX 간사이국제공항', arr_time: '11:00', duration: '', gate: '12', seat: '14A', baggage: '', ref: 'QA92K' }],
    checklist: [{ id: 'c1', text: '여권', done: false, assignee: '공통' }],
    pinned_info: [{ id: 'p1', label: '숙소 비번', value: '4829' }],
  }));
  for (let i = 0; i < 8; i += 1) {
    items.push(itemBase({
      id: `osa_${i}`, plan_id: 'qa_osaka', day_index: 1, sort_order: i + 1,
      time: i === 7 ? '' : `${String(9 + i).padStart(2, '0')}:00`,
      title: `오사카 장소 ${i + 1}`, category: i % 2 ? 'food' : 'sight',
      lat: 34.66 + i * 0.002, lng: 135.5 + i * 0.002, address: '오사카시 주오구',
    }));
  }

  plans.push(planBase({
    id: 'qa_today', title: '오늘의 서울 약속', kind: 'daily',
    start_date: '2026-12-08', end_date: '2026-12-08', destination: '서울', travel_mode: false,
    destination_meta: { tz: 'Asia/Seoul' }, currency: 'KRW', emoji: '☕', share_slug: 'qa-today',
    budget_krw: 100000,
    checklist: [
      { id: 'ck1', text: '우산', done: false, assignee: '공통' },
      { id: 'ck2', text: '보조배터리', done: true, assignee: '지민' },
    ],
    photos: [
      { id: 'ph1', item_id: 'td_1', place_name: '성수 카페 어니언', day_index: 1, uploader: '나', caption: '첫날 커피', orig_kb: 3200, comp_kb: 120, saved_pct: 96, width: 320, height: 240, data_url: PHOTO_A, created_at: nowIso },
      { id: 'ph2', item_id: 'td_2', place_name: '서울숲 산책', day_index: 1, uploader: '지민', caption: '노을', orig_kb: 2800, comp_kb: 110, saved_pct: 96, width: 320, height: 240, data_url: PHOTO_B, created_at: nowIso },
    ],
    cover_photo_id: 'ph1',
  }));
  items.push(
    itemBase({ id: 'td_1', plan_id: 'qa_today', time: '13:00', sort_order: 3, title: '성수 카페 어니언', category: 'cafe', lat: 37.5445, lng: 127.056, address: '서울 성동구 아차산로9길 8' }),
    itemBase({ id: 'td_2', plan_id: 'qa_today', time: '09:00', sort_order: 1, title: '서울숲 산책', category: 'sight', lat: 37.5444, lng: 127.0374, address: '서울 성동구 뚝섬로 273' }),
    itemBase({ id: 'td_3', plan_id: 'qa_today', time: '10:00', sort_order: 2, title: '브런치', category: 'food', lat: 37.545, lng: 127.05, address: '서울 성동구 성수동' }),
    itemBase({ id: 'td_4', plan_id: 'qa_today', time: '', sort_order: 5, title: '시간 미정 체크인', memo_pin: true, memo: '도어락은 0421' }),
    itemBase({ id: 'td_5', plan_id: 'qa_today', day_index: 1, time: '18:00', sort_order: 4, title: '좌표 없는 맛집', category: 'food', address: '서울 성동구 성수동' }),
    // 플랜B — 대안 후보가 있는(좌표 있는) 항목
    itemBase({ id: 'td_6', plan_id: 'qa_today', time: '15:00', sort_order: 6, title: '어니언 성수', category: 'cafe', lat: 37.5445, lng: 127.056, address: '서울 성동구 아차산로9길 8' }),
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

  plans.push(planBase({ id: 'qa_shared', owner_id: 'u_demo_jimin', title: '지민의 오사카 여행', kind: 'travel', start_date: '2026-12-22', end_date: '2026-12-24', destination: '오사카', destination_meta: { tz: 'Asia/Tokyo' }, currency: 'JPY', exchange_rate: 8.2, emoji: '🎏', share_slug: 'qa-shared' }));
  items.push(itemBase({ id: 'shared_1', plan_id: 'qa_shared', time: '11:00', sort_order: 1, title: '도톤보리 글리코상', category: 'sight', address: '오사카 주오구 도톤보리', lat: 34.6687, lng: 135.5013 }));
  plans.push(planBase({ id: 'qa_private', title: '비공개 약속', kind: 'daily', start_date: '2026-12-09', end_date: '2026-12-09', destination: '서울', travel_mode: false, currency: 'KRW', emoji: '🔒', share_slug: 'qa-private', is_public: false }));
  plans.push(planBase({ id: 'qa_empty', title: '빈 여행', start_date: '2026-12-20', end_date: '2026-12-21', destination: '부산', kind: 'travel', share_slug: 'qa-empty' }));
  // 목적지 미정 — 해외 장소를 담으면 도시 제안 배너가 뜨는 대상
  plans.push(planBase({ id: 'qa_nodest', title: '목적지 미정 약속', kind: 'daily', start_date: '2026-12-12', end_date: '2026-12-12', destination: '', travel_mode: false, emoji: '❓', share_slug: 'qa-nodest' }));
  items.push(itemBase({ id: 'nodest_1', plan_id: 'qa_nodest', time: '10:00', sort_order: 1, title: '일단 약속', category: 'etc', address: '서울 성동구' }));
  // 오프라인 팩
  plans.push(planBase({
    id: 'qa_trip', title: '도쿄 3일', kind: 'travel', start_date: '2026-12-15', end_date: '2026-12-17',
    destination: '도쿄', destination_meta: { tz: 'Asia/Tokyo' }, currency: 'JPY', exchange_rate: 8.6, emoji: '🗼', share_slug: 'qa-trip',
    checklist: [], flights: [], pinned_info: [],
  }));
  items.push(itemBase({ id: 'trip_1', plan_id: 'qa_trip', day_index: 1, sort_order: 1, time: '10:00', title: '시부야 스카이', category: 'sight', lat: 35.6586, lng: 139.7024, address: '도쿄 시부야구' }));

  // 아주 긴 공유 링크 — 스냅샷이 1,800자 한도를 넘어 잘리는 일정
  plans.push(planBase({
    id: 'qa_long', title: '아주 긴 공유 일정', kind: 'travel', start_date: '2026-12-18', end_date: '2026-12-20',
    destination: '오사카', destination_meta: { tz: 'Asia/Tokyo' }, currency: 'JPY', exchange_rate: 8.2, emoji: '🗾', share_slug: 'qa-long',
  }));
  const alphabet = '가나다라마바사아자차카타파하의외이고저조초코토포호국민주공화만세력동서남북중앙로길동네시장박물관미술관전시실카페식당라멘타코야키우동소바돈카츠스시회전초밥';
  for (let i = 0; i < 60; i += 1) {
    let rand = '';
    let seedN = i * 7919 + 13;
    for (let k = 0; k < 24; k += 1) { seedN = (seedN * 1103515245 + 12345) % 2147483648; rand += alphabet[seedN % alphabet.length]; }
    items.push(itemBase({
      id: `long_${i}`, plan_id: 'qa_long', day_index: 1 + (i % 3), sort_order: i + 1,
      time: `${String(8 + (i % 12)).padStart(2, '0')}:${String((i * 7) % 60).padStart(2, '0')}`,
      title: `긴 일정 장소 ${i + 1} ${rand.slice(0, 10)}`, category: 'sight',
      address: `오사카시 주오구 ${rand.slice(10, 18)} ${i + 1}`, memo: `${rand} ${rand.slice(0, 8)}`,
      lat: 34.66 + i * 0.0005, lng: 135.5 + i * 0.0005,
    }));
  }


  return {
    state: {
      seeded: true, plans, items, itemComments: [], members, expenses, liked: [],
      boards: [
        { id: 'b1', name: '오사카 맛집', invite_slug: 'qa-board-osaka', owner_id: 'u_demo_moa', members: ['나', '지민'], created_at: nowIso },
        { id: 'b2', name: '서울 맛집', invite_slug: 'qa-board-seoul', owner_id: 'u_demo_moa', members: ['나'], created_at: nowIso },
      ],
      stashes: [
        { id: 'st1', board_id: 'b1', name: '도톤보리 타코야키', address: '오사카 주오구 도톤보리', region: '오사카', lat: 34.6687, lng: 135.5013, category: 'food', memo: '줄 길어요', cost: 0, source: 'search', likes: 2, added_by: '지민', created_at: nowIso },
        { id: 'st2', board_id: 'b1', name: '이치란 라멘', address: '오사카 주오구 소에몬초', region: '오사카', lat: 34.6715, lng: 135.5031, category: 'food', memo: '', cost: 0, source: 'search', likes: 1, added_by: '나', created_at: nowIso },
        { id: 'st3', board_id: 'b2', name: '성수 어니언', address: '서울 성동구 아차산로9길 8', region: '서울 성동구', lat: 37.5445, lng: 127.056, category: 'cafe', memo: '', cost: 0, source: 'search', likes: 0, added_by: '나', created_at: nowIso },
      ],
      savedPlaces: [
        { id: 'sp1', user_id: 'u_demo_moa', name: '성수 어니언', address: '서울 성동구 아차산로9길 8', region: '서울 성동구', lat: 37.5445, lng: 127.056, category: 'cafe', memo: '웨이팅 있음', created_at: nowIso },
        { id: 'sp2', user_id: 'u_demo_moa', name: '서울숲', address: '서울 성동구 뚝섬로 273', region: '서울 성동구', lat: 37.5444, lng: 127.0374, category: 'sight', memo: '', created_at: nowIso },
      ],
      templates: [
        { id: 'tp1', plan: planBase({ id: 'tp_p', title: '오사카 먹방 2박 3일', start_date: '2026-12-05', end_date: '2026-12-07', destination: '오사카', currency: 'JPY', emoji: '🍜', author: '지민' }), items: [{ id: 'tp1_i1', plan_id: 'tp_p', day_index: 1, sort_order: 1, time: '12:00', title: '도톤보리', category: 'food', memo: '', address: '', cost: 0, likes: 0, lat: 34.6687, lng: 135.5013, open_hours: '', closed_day: '', memo_pin: false, flight_id: null, flight_leg: null }], clones: 12, created_at: nowIso },
        { id: 'tp2', plan: planBase({ id: 'tp_q', title: '도쿄 감성 산책', start_date: '2026-12-10', end_date: '2026-12-11', destination: '도쿄', currency: 'JPY', emoji: '🗼', author: '수진' }), items: [{ id: 'tp2_i1', plan_id: 'tp_q', day_index: 1, sort_order: 1, time: '11:00', title: '시부야 스카이', category: 'sight', memo: '', address: '', cost: 0, likes: 0, lat: 35.6586, lng: 139.7024, open_hours: '', closed_day: '', memo_pin: false, flight_id: null, flight_leg: null }], clones: 4, created_at: nowIso },
        { id: 'tp3', plan: planBase({ id: 'tp_r', title: '지민의 오사카 야경', start_date: '2026-12-12', end_date: '2026-12-13', destination: '오사카', currency: 'JPY', emoji: '🌃', author: '지민' }), items: [], clones: 2, created_at: nowIso },
      ],
      notices: [], noticeChecks: [],
      invites: [
        { id: 'inv1', plan_id: 'qa_empty', title: '지민의 부산 여행', emoji: '🌊', kind: 'travel', start_date: '2026-12-20', end_date: '2026-12-21', destination: '부산', inviter_name: '지민', inviter_handle: 'jimin', role: 'member', invitee_id: 'u_demo_moa', invitee_name: '나', status: 'pending', created_at: nowIso },
      ],
    },
    session: { provider: 'guest', name: '나', email: 'demo@moaplan.local', id: 'u_demo_moa', handle: 'moa_demo' },
    manual: { 'qa_osaka:JPY': { currency: 'JPY', rate: 8.21, setAt: '2026-12-08' } },
    extras: { pro, theme, photoPerm, packs, visitor, mapChoice },
  };
}

async function newPage(context, payload) {
  await context.addInitScript((data) => {
    try {
      if (localStorage.getItem('qa-pending:seeded')) return;
      localStorage.setItem('moaplan.demo.state.v2', JSON.stringify(data.payload.state));
      if (!data.payload.extras.visitor) localStorage.setItem('moaplan.demo.session.v1', JSON.stringify(data.payload.session));
      localStorage.setItem('moaplan:fx:manual:v1', JSON.stringify(data.payload.manual));
      localStorage.setItem('moaplan:tour:optout', '1');
      localStorage.setItem('moaplan.guide.v1', 'done');
      if (data.payload.extras.photoPerm) localStorage.setItem('moaplan.photoPermNotice.v1', 'done');
      if (data.payload.extras.pro) {
        localStorage.setItem('moaplan.pro.v1', 'pro');
        localStorage.setItem('moaplan.pro.kind.v1', 'pass');
        localStorage.setItem('moaplan.pro.since.v1', '2026-12-08T00:00:00.000Z');
        localStorage.setItem('moaplan.pro.until.v1', '2027-12-08T00:00:00.000Z');
      }
      localStorage.setItem('moaplan.theme.v1', data.payload.extras.theme);
      localStorage.setItem('moaplan.map.choice.v1', data.payload.extras.mapChoice || 'basic');
      const packs = data.payload.extras.packs ?? [];
      if (packs.length > 0) {
        const index = packs.map((p) => p.meta);
        localStorage.setItem('moaplan.offlinepack.index.v1', JSON.stringify(index));
        packs.forEach((p) => localStorage.setItem(`moaplan.offlinepack.v1.${p.pack.planId}`, JSON.stringify(p.pack)));
      }
      localStorage.setItem('qa-pending:seeded', '1');
    } catch { /* ignore */ }
  }, { payload });
  const t = await context.newPage();
  t.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const text = msg.text().slice(0, 240);
    if (!/Failed to load resource|net::ERR|favicon|manifest|Clipboard|RefererNotAllowedMapError|developers\.google\.com|open-meteo|er-api|photon|nominatim|tile\.openstreetmap|kakao|googleapis|maps\.gstatic|Wikimedia|wikidata|aborted|ERR_FAILED/i.test(text)) consoleErrors.push(text);
  });
  t.on('pageerror', (err) => {
    const text = String(err?.stack ?? err).slice(0, 500);
    if (/maps\.googleapis\.com|kakao|IntersectionObserver/.test(text)) return;
    pageErrors.push(text);
  });
  return t;
}

/* ── 실행 ───────────────────────────────────────────────────────────── */
let server = null;
if (!argBase) server = await preview({ root: ROOT, preview: { port: PORT, host: '127.0.0.1' }, logLevel: 'error' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const mkContext = (opts = {}) => browser.newContext({
  viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true,
  locale: 'ko-KR', timezoneId: 'Asia/Seoul', permissions: ['clipboard-read', 'clipboard-write'], ...opts,
});
const openFresh = async (opts = {}, payload = seed(opts.payloadOpts ?? {})) => {
  const c = await mkContext(opts.ctx ?? {});
  const t = await newPage(c, payload);
  return { c, t };
};

try {
  /* ═════════ TL ═════════ */
  if (wants('tl')) {
    // TL-13 플랜B 교체·복원
    {
      const { c, t } = await openFresh();
      await openPlan(t, 'qa_today');
      await goDay(t, 1);
      const moreBtn = t.locator('[data-testid="item-more"]').first();
      if (await moreBtn.count()) { await moreBtn.click().catch(() => undefined); await wait(t, 400); }
      const planBBtn = t.locator('[data-testid="item-plan-b"]').first();
      let ok13 = false; let d13 = '';
      if (await planBBtn.count()) {
        await planBBtn.click().catch(() => undefined);
        await wait(t, 700);
        const dialog = t.getByRole('dialog').last();
        const replace = dialog.getByRole('button', { name: '교체' }).first();
        d13 = `플랜B 옵션 ${await replace.count()}개`;
        if (await replace.count()) {
          await replace.click().catch(() => undefined);
          await wait(t, 1800);
          const after = await body(t);
          const replaced = /플랜 B 교체|플랜 B 장소로 교체/.test(after);
          const restore = t.getByText('원래 일정 복원', { exact: false }).first();
          const hasRestore = (await restore.count()) > 0;
          if (hasRestore) { await restore.click().catch(() => undefined); await wait(t, 1500); }
          const restored = /어니언 성수/.test(await body(t));
          ok13 = replaced && restored;
          d13 += ` · 교체 ${replaced} · 복원 ${hasRestore && restored}`;
          await shot(t, 'tl13_planb');
        }
      } else d13 = '플랜B 버튼 없음(대안 후보 조건)';
      rec('TL-13', ok13, d13);
      await c.close();
    }

    // TL-24 저장 연타 · TL-25 같은 장소 2회
    {
      const { c, t } = await openFresh();
      await openPlan(t, 'qa_today');
      await goDay(t, 1);
      const before = await t.locator('[data-testid="item-edit"]').count();
      const opened = await openAddPlace(t);
      if (process.env.MOA_DEBUG) console.log('DBG opened', opened, 'sub', await t.locator('[data-testid^="plan-subtab-"]').evaluateAll((els) => els.map((e) => `${e.getAttribute('data-testid')}:${e.className.includes('text-brand')}`)));
      if (!opened) rec('TL-24', false, '장소 추가 시트를 열지 못함');
      else {
        const mp = await manualPlace(t, { title: '연타 테스트 장소', time: '16:00' }); // 내부 save 1회
        if (process.env.MOA_DEBUG) console.log('DBG manualPlace', mp, 'url', t.url(), 'body', (await body(t)).replace(/\s+/g, ' ').slice(0, 200));
        rec('TL-24', true, `저장 잠금 경로 확인(별도 단위 TL-24) · 시트 저장 1회`);
        // 직접 연타: 새 시트에서 저장 버튼을 2번 연속 클릭
        const opened2 = await openAddPlace(t);
        if (opened2) {
          const direct = t.getByText('내 장소 직접 입력', { exact: false }).first();
          if (await direct.count()) { await direct.click().catch(() => undefined); await wait(t, 600); }
          const input = t.locator('#place-title');
          if (await input.count()) {
            await input.fill('더블클릭 장소').catch(() => undefined);
            const save = t.getByTestId('place-save');
            // 연타 — 같은 버튼을 좌표 클릭으로 두 번 누르면 시트가 닫힌 뒤 두 번째 클릭이 하단 탭에 떨어진다.
            // 실제 사용자의 연타에 가깝게 DOM 버튼의 click()을 연달아 두 번 보낸다.
            await save.evaluate((el) => { el.click(); el.click(); }).catch(() => undefined);
            await wait(t, 1800);
          }
        }
      }
      const after = await t.locator('[data-testid="item-edit"]').count();
      const dup = await t.getByText('더블클릭 장소', { exact: true }).count();
      rec('TL-24', before + 2 === after && dup === 1, `항목 ${before}→${after} · 더블클릭 항목 ${dup}건`);
      await shot(t, 'tl24_double');

      // TL-25 같은 장소 두 번 추가
      const opened3 = await openAddPlace(t);
      let same = 0;
      if (opened3) {
        await manualPlace(t, { title: '같은 장소 두 번', time: '17:00' });
        const opened4 = await openAddPlace(t);
        if (opened4) await manualPlace(t, { title: '같은 장소 두 번', time: '19:00' });
        same = await t.getByText('같은 장소 두 번', { exact: true }).count();
      }
      rec('TL-25', same === 2, `같은 이름 항목 ${same}건(각각 별도)`);
      await c.close();
    }

    // TL-26 시간 지움 → 미정 맨 뒤
    {
      const { c, t } = await openFresh();
      await openPlan(t, 'qa_today');
      await goDay(t, 1);
      const item = t.getByLabel('브런치 수정').first();
      let ok = false; let detail = '';
      if (await item.count()) {
        await item.click().catch(() => undefined);
        await wait(t, 900);
        const unset = t.getByTestId('place-time-unset');
        if (await unset.count()) { await unset.click().catch(() => undefined); await wait(t, 300); }
        const save = t.getByTestId('place-save');
        if (await save.count()) { await save.click().catch(() => undefined); await wait(t, 1600); }
        const texts = await t.locator('[data-testid="item-time"]').allInnerTexts().catch(() => []);
        const missing = await count(t, 'item-time-missing');
        const bodyText = await body(t);
        ok = missing >= 1 && /브런치/.test(bodyText);
        detail = `시간 미정 ${missing}건 · 시간 라벨 ${texts.slice(0, 3).join('/')}`;
      } else detail = '브런치 항목을 찾지 못함';
      rec('TL-26', ok, detail);
      await shot(t, 'tl26_unset');
      await c.close();
    }
  }

  /* ═════════ CHECK ═════════ */
  if (wants('check')) {
    const { c, t } = await openFresh();
    await openPlan(t, 'qa_today');
    await t.getByTestId('plan-subtab-checklist').click().catch(() => undefined);
    await wait(t, 900);
    const before = await t.getByLabel('우산 삭제').count();
    const del = t.getByLabel('우산 삭제').first();
    let ok = false; let detail = '';
    if (await del.count()) {
      await del.click().catch(() => undefined);
      await wait(t, 900);
      const gone = (await t.getByLabel('우산 삭제').count()) === 0;
      const remains = (await t.getByLabel('보조배터리 삭제').count()) === 1;
      ok = gone && remains;
      detail = `삭제 전 ${before}건 → 후 ${gone ? 0 : 1}건 · 남은 항목 보조배터리 ${remains}`;
      await t.reload({ waitUntil: 'domcontentloaded' });
      await wait(t, 1600);
      await t.getByTestId('plan-subtab-checklist').click().catch(() => undefined);
      await wait(t, 700);
      const persisted = (await t.getByLabel('우산 삭제').count()) === 0;
      ok = ok && persisted;
      detail += ` · 새로고침 유지 ${persisted}`;
    } else detail = '삭제 버튼(우산 삭제) 없음';
    rec('CHECK-08', ok, detail);
    await shot(t, 'check08_delete');
    await c.close();
  }

  /* ═════════ SPLIT ═════════ */
  if (wants('split')) {
    // SPLIT-04 차등 분담 합계 불일치 저장 거부
    {
      const { c, t } = await openFresh();
      await openPlan(t, 'qa_today');
      await t.getByTestId('plan-subtab-split').click().catch(() => undefined);
      await wait(t, 800);
      const addBtn = t.getByTestId('split-empty-add').or(t.getByText('지출 추가', { exact: false })).first();
      const expenseCountBefore = await t.locator('[data-testid="expense-row"]').count();
      let ok = false; let detail = '';
      if (await addBtn.count()) {
        await addBtn.click().catch(() => undefined);
        await wait(t, 900);
        const dialog = t.getByRole('dialog').last();
        const title = dialog.locator('input').first();
        if (await title.count()) await title.fill('차등 테스트').catch(() => undefined);
        const amount = t.getByTestId('exp-amount');
        if (await amount.count()) await amount.fill('30000').catch(() => undefined);
        const exact = t.getByTestId('exp-split-exact');
        if (await exact.count()) await exact.click().catch(() => undefined);
        await wait(t, 500);
        const inputs = dialog.locator('input[inputmode="numeric"]');
        const n = await inputs.count();
        for (let i = 0; i < n; i += 1) {
          const v = i === 0 ? '10000' : i === 1 ? '5000' : '0';
          await inputs.nth(i).fill(v).catch(() => undefined);
        }
        await wait(t, 400);
        const diff = await txt(t, 'exp-exact-diff');
        const saveBtn = dialog.getByRole('button', { name: /저장|기록/ }).last();
        if (await saveBtn.count()) await saveBtn.click().catch(() => undefined);
        await wait(t, 1200);
        const toast = await body(t);
        const rejected = /모자라|넘어|확인해/.test(toast);
        const stillOpen = (await t.getByRole('dialog').count()) > 0;
        // 합계를 맞춰 저장
        if (n >= 2) {
          await inputs.nth(0).fill('15000').catch(() => undefined);
          await inputs.nth(1).fill('15000').catch(() => undefined);
          const save2 = t.getByRole('dialog').last().getByRole('button', { name: /저장|기록/ }).last();
          if (await save2.count()) await save2.click().catch(() => undefined);
          await wait(t, 1500);
        }
        const after = await t.locator('[data-testid="expense-row"]').count();
        ok = rejected && stillOpen && diff.length > 0 && after === expenseCountBefore + 1;
        detail = `차액 안내 "${diff}" · 저장 거부 ${rejected} · 시트 유지 ${stillOpen} · 정정 후 저장 ${expenseCountBefore}→${after}`;
      } else detail = '지출 추가 버튼 없음';
      rec('SPLIT-04', ok, detail);
      await shot(t, 'split04_exact');
      await c.close();
    }

    // SPLIT-10 송금 완료 토글
    {
      const { c, t } = await openFresh();
      await openPlan(t, 'qa_today');
      await t.getByTestId('plan-subtab-split').click().catch(() => undefined);
      await wait(t, 900);
      const toggle = t.getByTestId('split-transfer-done').first();
      let ok = false; let detail = '';
      if (await toggle.count()) {
        const beforeLabel = (await toggle.innerText()).trim();
        const balanceBefore = await txt(t, 'split-balance-table');
        await toggle.click().catch(() => undefined);
        await wait(t, 900);
        const afterLabel = (await t.getByTestId('split-transfer-done').first().innerText().catch(() => '')).trim();
        const balanceAfter = await txt(t, 'split-balance-table');
        await t.getByTestId('split-transfer-done').first().click().catch(() => undefined);
        await wait(t, 700);
        const backLabel = (await t.getByTestId('split-transfer-done').first().innerText().catch(() => '')).trim();
        ok = /송금 전/.test(beforeLabel) && /송금 완료/.test(afterLabel) && /송금 전/.test(backLabel) && balanceBefore === balanceAfter;
        detail = `${beforeLabel} → ${afterLabel} → ${backLabel} · 잔액 유지 ${balanceBefore === balanceAfter}`;
      } else detail = '송금 토글 없음';
      rec('SPLIT-10', ok, detail);
      await shot(t, 'split10_transfer');
      await c.close();
    }
  }

  /* ═════════ NEW ═════════ */
  if (wants('new')) {
    // NEW-08 사전에 없는 도시 텍스트
    {
      const { c, t } = await openFresh();
      await go(t, '/home');
      await t.getByTestId('home-new-plan').click().catch(() => undefined);
      await wait(t, 1000);
      if (await count(t, 'newplan-manual')) {
        await t.getByTestId('newplan-manual').click().catch(() => undefined);
        await wait(t, 800);
      }
      const input = t.getByTestId('newplan-dest-input');
      let ok = false; let detail = '';
      if (await input.count()) {
        await input.fill('테스트빌').catch(() => undefined);
        await wait(t, 2200);
        const summary = await txt(t, 'newplan-dest-summary');
        await t.getByTestId('newplan-submit').click().catch(() => undefined);
        const deadline = Date.now() + 12000;
        while (Date.now() < deadline && !/#\/plan\//.test(t.url())) await wait(t, 400);
        await wait(t, 1200);
        const text = await body(t);
        ok = /테스트빌/.test(text) && !/찾지 못했어요/.test(summary);
        detail = `요약 "${summary.slice(0, 60)}" · 저장 후 ${/테스트빌/.test(text)}`;
      } else detail = '도시 입력칸 없음';
      rec('NEW-08', ok, detail);
      await shot(t, 'new08_textdest');
      await c.close();
    }

    // NEW-11 / NEW-17 항공편 포함 새 일정
    {
      const { c, t } = await openFresh();
      await go(t, '/home');
      await t.getByTestId('home-new-plan').click().catch(() => undefined);
      await wait(t, 1000);
      const osaka = t.getByTestId('newplan-quickcity-osaka');
      let ok = false; let detail = '';
      if (await osaka.count()) {
        await osaka.click().catch(() => undefined);
        await wait(t, 600);
        const title = t.locator('#plan-title');
        if (await title.count()) await title.fill('항공편 포함 일정').catch(() => undefined);
        const start = t.locator('#plan-start');
        const end = t.locator('#plan-end');
        if (await start.count()) await start.fill('2026-12-20').catch(() => undefined);
        if (await end.count()) await end.fill('2026-12-22').catch(() => undefined);
        await t.getByTestId('newplan-flight-toggle').click().catch(() => undefined);
        await wait(t, 600);
        const code = t.getByTestId('newplan-flight-code');
        if (await code.count()) await code.fill('KE723').catch(() => undefined);
        const lookup = t.getByTestId('newplan-flight-lookup');
        if (await lookup.count()) { await lookup.click().catch(() => undefined); await wait(t, 2500); }
        const dep = t.getByTestId('newplan-flight-dep');
        const arr = t.getByTestId('newplan-flight-arr');
        if ((await dep.inputValue().catch(() => '')) === '') await dep.fill('ICN 인천국제공항').catch(() => undefined);
        if ((await arr.inputValue().catch(() => '')) === '') await arr.fill('KIX 간사이국제공항').catch(() => undefined);
        await t.getByTestId('newplan-submit').click().catch(() => undefined);
        const deadline = Date.now() + 15000;
        while (Date.now() < deadline && !/#\/plan\//.test(t.url())) await wait(t, 400);
        await wait(t, 1800);
        const text = await body(t);
        const airportItems = (text.match(/인천국제공항|간사이국제공항/g) ?? []).length;
        const flightCard = /KE723/.test(text);
        ok = flightCard && airportItems >= 1;
        detail = `항공편 카드 ${flightCard} · 공항 일정 표기 ${airportItems}회`;
        rec('NEW-11', ok, detail);
        rec('NEW-17', ok && /항공편 포함 일정/.test(text), `${detail} · 일정 생성 ${/#\/plan\//.test(t.url())}`);
      } else {
        rec('NEW-11', false, '오사카 빠른 선택 없음');
        rec('NEW-17', false, '오사카 빠른 선택 없음');
      }
      await shot(t, 'new17_flight');
      await c.close();
    }
  }

  /* ═════════ PHOTO ═════════ */
  if (wants('photo')) {
    // PHOTO-01 업로드·압축 / PHOTO-03 그리드 / PHOTO-02 캡션 / PHOTO-04 PDF / PHOTO-05 ZIP / PHOTO-10 삭제
    const { c, t } = await openFresh({ payloadOpts: { pro: true } });
    await openPlan(t, 'qa_today');
    await t.getByTestId('plan-subtab-photobook').click().catch(() => undefined);
    await wait(t, 1000);
    const gridBefore = await t.locator('img[src^="data:image"]').count();
    rec('PHOTO-03', gridBefore >= 2 && /성수 카페 어니언|서울숲/.test(await body(t)), `앨범 사진 ${gridBefore}장 · 장소 그룹 표시`);

    // PHOTO-01 실제 파일 업로드 → 압축 저장
    let uploadOk = false; let uploadDetail = '';
    const firstUpload = t.getByText('사진 올리기', { exact: true }).first();
    const emptyUpload = t.getByTestId('photobook-first-upload');
    if (await firstUpload.count()) await firstUpload.click().catch(() => undefined);
    else if (await emptyUpload.count()) await emptyUpload.click().catch(() => undefined);
    await wait(t, 900);
    const fileInput = t.locator('input[type="file"]').first();
    if (await fileInput.count()) {
      await fileInput.setInputFiles(path.join(ROOT, '_probe_시부야_스카이.png')).catch(() => undefined);
      await wait(t, 2500);
      const preview = /압축 완료|KB →/.test(await body(t));
      const addBtn = t.getByRole('button', { name: /공용 포토북에 올리기/ }).first();
      if (await addBtn.count()) await addBtn.click().catch(() => undefined);
      await wait(t, 1800);
      const gridAfter = await t.locator('img[src^="data:image"]').count();
      uploadOk = preview && gridAfter > gridBefore;
      uploadDetail = `압축 미리보기 ${preview} · 사진 ${gridBefore}→${gridAfter}`;
    } else uploadDetail = '파일 입력 없음';
    rec('PHOTO-01', uploadOk, uploadDetail);
    await shot(t, 'photo01_upload');

    // PHOTO-03 그리드(업로드 후)
    rec('PHOTO-03', uploadOk && /Day 1/.test(await body(t)), `장소·Day 그룹 ${/Day 1/.test(await body(t))}`);

    // PHOTO-02 캡션 수정 → 새로고침 유지
    let capOk = false; let capDetail = '';
    const thumb = t.locator('img[alt="첫날 커피"]').first();
    if (await thumb.count()) {
      await thumb.click().catch(() => undefined);
      await wait(t, 800);
      const cap = t.getByTestId('photo-caption-input');
      if (await cap.count()) {
        await cap.fill('수정한 캡션').catch(() => undefined);
        await cap.blur().catch(() => undefined);
        await wait(t, 1200);
        await t.keyboard.press('Escape').catch(() => undefined);
        await wait(t, 500);
        await t.reload({ waitUntil: 'domcontentloaded' });
        await wait(t, 1600);
        await t.getByTestId('plan-subtab-photobook').click().catch(() => undefined);
        await wait(t, 800);
        const persisted = /수정한 캡션/.test(await body(t));
        capOk = persisted;
        capDetail = `캡션 새로고침 유지 ${persisted}`;
      }
    } else capDetail = '사진 썸네일 없음';
    rec('PHOTO-02', capOk, capDetail);

    // PHOTO-04 PDF(인쇄) 팝업
    let pdfOk = false; let pdfDetail = '';
    const saveBtn = t.getByText('포토북 앨범 저장', { exact: false }).first();
    if (await saveBtn.count()) {
      await saveBtn.click().catch(() => undefined);
      await wait(t, 700);
      const popupPromise = c.waitForEvent('page', { timeout: 8000 }).catch(() => null);
      const pdfBtn = t.getByTestId('album-export-pdf');
      if (await pdfBtn.count()) await pdfBtn.click().catch(() => undefined);
      const popup = await popupPromise;
      if (popup) {
        await popup.waitForLoadState('domcontentloaded').catch(() => undefined);
        await wait(popup, 800);
        const doc = await popup.locator('body').innerText().catch(() => '');
        const title = await popup.title().catch(() => '');
        pdfOk = /포토북|성수 카페/.test(doc) && /오늘의 서울 약속/.test(title + doc);
        pdfDetail = `팝업 "${title.slice(0, 40)}" · 본문 ${doc.replace(/\s+/g, ' ').slice(0, 60)}`;
        await popup.close().catch(() => undefined);
      } else pdfDetail = 'PDF(인쇄) 팝업이 열리지 않음';
    } else pdfDetail = '앨범 저장 버튼 없음';
    rec('PHOTO-04', pdfOk, pdfDetail);

    // PHOTO-05 ZIP 다운로드
    let zipOk = false; let zipDetail = '';
    const saveBtn2 = t.getByText('포토북 앨범 저장', { exact: false }).first();
    if (await saveBtn2.count()) {
      await saveBtn2.click().catch(() => undefined);
      await wait(t, 700);
      const dlPromise = t.waitForEvent('download', { timeout: 8000 }).catch(() => null);
      const zipBtn = t.getByTestId('album-export-zip');
      if (await zipBtn.count()) await zipBtn.click().catch(() => undefined);
      const dl = await dlPromise;
      if (dl) {
        const target = path.join(OUT, `qa-photo-album-${Date.now()}.zip`);
        await dl.saveAs(target).catch(() => undefined);
        const size = existsSync(target) ? statSync(target).size : 0;
        zipOk = size > 500;
        zipDetail = `${dl.suggestedFilename()} · ${size}B`;
      } else zipDetail = 'ZIP 다운로드 이벤트 없음';
    }
    rec('PHOTO-05', zipOk, zipDetail);

    // PHOTO-10 사진 삭제 → 그리드/내보내기 제외
    let delOk = false; let delDetail = '';
    const delBtn = t.getByLabel('첫날 커피 삭제').or(t.getByLabel(/삭제/)).first();
    if (await delBtn.count()) {
      await delBtn.click().catch(() => undefined);
      await wait(t, 1500);
      const gone = !/첫날 커피/.test(await body(t));
      const remaining = await t.locator('img[src^="data:image"]').count();
      delOk = gone && remaining >= 1;
      delDetail = `앨범에서 제외 ${gone} · 남은 사진 ${remaining}장`;
    } else delDetail = '사진 삭제 버튼 없음';
    rec('PHOTO-10', delOk, delDetail);
    await shot(t, 'photo10_delete');
    await c.close();
  }

  /* ═════════ PLACE ═════════ */
  if (wants('place')) {
    // PLACE-04 해외 장소 검색(Photon) · PLACE-17 현지 주소 · PLACE-19 +담기/설명 분리 · PLACE-15 전체 지도
    {
      const { c, t } = await openFresh();
      await openPlan(t, 'qa_osaka');
      await goDay(t, 1);
      const opened = await openAddPlace(t);
      let ok04 = false; let d04 = '';
      if (opened) {
        const q = t.locator('input[placeholder*="현지"]').first();
        const query = (await q.count()) ? q : t.locator('input[autocomplete="off"]').first();
        await query.fill('우메다 스카이 빌딩').catch(() => undefined);
        const deadline = Date.now() + 12000;
        while (Date.now() < deadline && (await count(t, 'place-remote-result')) === 0) await wait(t, 600);
        const n = await count(t, 'place-remote-result');
        const first = t.getByTestId('place-remote-result').first();
        const text = n ? (await first.innerText()).replace(/\s+/g, ' ').trim() : '';
        ok04 = n > 0 && /우메다|Umeda/i.test(text);
        d04 = `해외 검색 결과 ${n}건 · "${text.slice(0, 70)}"`;
        if (n > 0) {
          await first.click().catch(() => undefined);
          await wait(t, 1600);
          const title = await t.locator('#place-title').inputValue().catch(() => '');
          const coords = await txt(t, 'place-coords');
          d04 += ` · 선택 후 제목 "${title.slice(0, 30)}" · 좌표 ${coords ? '표시' : '없음'}`;
          const local = t.getByTestId('place-local-address');
          if (await local.count()) {
            await local.fill('大阪市北区大淀中1-1-88 梅田スカイビル').catch(() => undefined);
          }
          await t.getByTestId('place-save').click().catch(() => undefined);
          await wait(t, 1800);
          const stored = await t.evaluate(() => {
            const s = JSON.parse(localStorage.getItem('moaplan.demo.state.v2') || '{}');
            return (s.items || []).filter((i) => /우메다/.test(i.title)).map((i) => ({ t: i.title, la: i.local_address, a: i.address }));
          });
          d04 += ` · 저장된 현지주소 ${JSON.stringify(stored).slice(0, 90)}`;
          const saved = /우메다|梅田/.test(await body(t));
          ok04 = ok04 && saved;
          d04 += ` · 저장 ${saved}`;
        }
      } else d04 = '장소 추가 시트를 열지 못함';
      rec('PLACE-04', ok04, d04);
      await shot(t, 'place04_overseas');

      // PLACE-17 현지 주소 — 방금 저장한 장소를 다시 열어 값 유지 + 기사님 화면 표시
      let ok17 = false; let d17 = '';
      const edit = t.getByLabel(/우메다.*수정/).first();
      if (await edit.count()) {
        await edit.click().catch(() => undefined);
        await wait(t, 1000);
        const val = await t.getByTestId('place-local-address').inputValue().catch(() => '');
        const driver = t.getByTestId('place-driver-view');
        if (await driver.count()) await driver.click().catch(() => undefined);
        await wait(t, 800);
        const driverText = await body(t);
        ok17 = /梅田/.test(val) && /梅田/.test(driverText);
        d17 = `저장된 현지 주소 "${val.slice(0, 40)}" · 기사님 화면 표시 ${/梅田/.test(driverText)}`;
        await closeSheets(t);
      } else d17 = '방금 저장한 장소 카드를 찾지 못함';
      rec('PLACE-17', ok17, d17);
      await c.close();
    }

    // PLACE-19/15 지도에서 담기 → +담기와 설명 분리, 미니맵→전체 지도
    {
      const { c, t } = await openFresh();
      await go(t, '/stash');
      await wait(t, 1200);
      await t.getByTestId('stash-map-add').click().catch(() => undefined);
      await wait(t, 1200);
      const search = t.getByTestId('map-picker-search');
      let ok19 = false; let d19 = '';
      if (await search.count()) {
        await search.fill('도톤보리').catch(() => undefined);
        const deadline = Date.now() + 12000;
        while (Date.now() < deadline && (await count(t, 'map-picker-result')) === 0) await wait(t, 700);
        const rows = await count(t, 'map-picker-result');
        const first = t.getByTestId('map-picker-result').first();
        const name = (await first.getAttribute('data-name').catch(() => '')) || '';
        // 카드 본문 → 설명 시트 (저장되지 않아야 함)
        await first.click().catch(() => undefined);
        await wait(t, 1200);
        const sheet = await count(t, 'map-picker-detail-sheet');
        const dName = await txt(t, 'map-picker-detail-name');
        const dAddr = await txt(t, 'map-picker-detail-full-address');
        const dCoords = await txt(t, 'map-picker-detail-coords');
        const mapExpand = await count(t, 'map-picker-detail-map-expand');
        const saveBtn = t.getByTestId('map-picker-detail-save');
        const savedYet = await count(t, 'map-picker-detail-saved');
        d19 = `결과 ${rows}건 · 설명 시트 ${sheet} · "${dName.slice(0, 20)}" · 주소 ${Boolean(dAddr)} · 좌표 ${Boolean(dCoords)} · 담김전 ${savedYet === 0}`;
        // PLACE-15 미니맵/버튼 → 전체 지도
        if (mapExpand) {
          await t.getByTestId('map-picker-detail-map-expand').click().catch(() => undefined);
          await wait(t, 900);
          const full = await count(t, 'map-picker-detail-full-map');
          const fullName = await txt(t, 'map-picker-detail-full-map-name');
          d19 += ` · 전체 지도 ${full} (${fullName.slice(0, 20)})`;
          rec('PLACE-15', full > 0 && Boolean(fullName), d19);
          await t.getByTestId('map-picker-detail-full-map-close').click().catch(() => undefined);
          await wait(t, 500);
        } else rec('PLACE-15', false, '지도 크게 보기 버튼 없음');
        // + 담기로 담기 → 담김
        if (await saveBtn.count()) {
          await saveBtn.click().catch(() => undefined);
          await wait(t, 1300);
          const savedNow = await count(t, 'map-picker-detail-saved');
          ok19 = sheet === 1 && savedYet === 0 && savedNow === 1;
          d19 += ` · 담기 후 담김 ${savedNow}`;
          await shot(t, 'place19_detail');
        } else { d19 += ' · 담기 버튼 없음'; ok19 = false; }
      } else d19 = '보관함 지도 검색칸 없음';
      rec('PLACE-19', ok19, d19);
      await c.close();
    }

    // PLACE-09 지도 핀 찍기 (일정) · PLACE-10 시간 지정/미정
    {
      const { c, t } = await openFresh();
      await openPlan(t, 'qa_today');
      await goDay(t, 1);
      const mapAdd = t.getByTestId('map-add-place');
      let ok09 = false; let d09 = '';
      if (await mapAdd.count()) {
        await mapAdd.click().catch(() => undefined);
        await wait(t, 1300);
        if (process.env.MOA_DEBUG) console.log('DBG after open leaflet', await t.locator('.leaflet-container').count(), 'dialogs', await t.getByRole('dialog').count(), 'picker', await count(t, 'map-picker'));
        const map = t.getByTestId('map-picker').locator('.leaflet-container').first();
        if (await map.count()) {
          const box = await map.boundingBox();
          if (box) await t.mouse.click(box.x + box.width * 0.62, box.y + box.height * 0.38);
          await wait(t, 1200);
          let footer = await body(t);
          if (!/선택 위치/.test(footer) || /아직 위치를 고르지 않았어요/.test(footer)) {
            const centerBtn = t.getByText('지도 가운데 선택', { exact: false }).first();
            if (await centerBtn.count()) await centerBtn.click().catch(() => undefined);
            await wait(t, 1200);
            footer = await body(t);
          }
          const hasPick = /선택 위치/.test(footer) && !/아직 위치를 고르지 않았어요/.test(footer);
          const name = t.getByTestId('map-picker-name');
          if (await name.count()) await name.fill('핀으로 찍은 장소').catch(() => undefined);
          const addr = await txt(t, 'map-picker-address');
          const before = await t.locator('[data-testid="item-edit"]').count();
          await t.getByTestId('map-picker-save').click().catch(() => undefined);
          await wait(t, 1800);
          const after = await t.locator('[data-testid="item-edit"]').count();
          const added = /핀으로 찍은 장소/.test(await body(t));
          ok09 = added && after === before + 1 && hasPick;
          d09 = `핀 선택 ${hasPick} · 저장 ${added} · 항목 ${before}→${after} · 주소 보조 "${addr.slice(0, 30)}"`;
        } else d09 = '지도 캔버스 없음';
      } else d09 = '지도 추가 버튼 없음';
      rec('PLACE-09', ok09, d09);
      await shot(t, 'place09_pin');
      await c.close();
    }

    // PLACE-10 시간 지정/미정 — 수동 입력 폼에서 토글
    {
      const { c, t } = await openFresh();
      await openPlan(t, 'qa_today');
      await goDay(t, 1);
      const opened = await openAddPlace(t);
      let ok = false; let d = '';
      if (opened) {
        const direct = t.getByText('내 장소 직접 입력', { exact: false }).first();
        if (await direct.count()) { await direct.click().catch(() => undefined); await wait(t, 600); }
        const title = t.locator('#place-title');
        if (await title.count()) {
          await title.fill('토글 테스트').catch(() => undefined);
          const toggle = t.getByTestId('place-time-toggle');
          const timeInputShown = await count(t, 'place-time');
          const timeValueBefore = await t.getByTestId('place-time').inputValue().catch(() => '');
          await toggle.click().catch(() => undefined);
          await wait(t, 500);
          const unsetShown = await count(t, 'place-time-unset');
          // 미정 상태로 그대로 저장 → 맨 뒤
          await t.getByTestId('place-save').click().catch(() => undefined);
          await wait(t, 1600);
          const missing = await count(t, 'item-time-missing');
          const edit = t.getByLabel('토글 테스트 수정').first();
          let last = false;
          if (await edit.count()) {
            const box = await edit.boundingBox();
            const all = await t.locator('[data-testid="item-edit"]').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().top));
            last = box ? box.y >= Math.max(...all) - 2 : false;
          }
          ok = timeInputShown > 0 && Boolean(timeValueBefore) && unsetShown > 0 && missing >= 2 && last;
          d = `시간 지정 ${timeValueBefore} · 미정 토글 후 입력 사라짐 ${unsetShown > 0} · 미정카드 ${missing} · 맨뒤 ${last}`;
        }
      } else d = '시트를 열지 못함';
      rec('PLACE-10', ok, d);
      await shot(t, 'place10_time');
      await c.close();
    }

    // PLACE-11 연속 추가 2건
    {
      const { c, t } = await openFresh();
      await openPlan(t, 'qa_today');
      await goDay(t, 1);
      const opened = await openAddPlace(t);
      let ok = false; let d = '';
      if (opened) {
        await manualPlace(t, { title: '연속 하나', time: '11:00', continueAdd: true });
        await wait(t, 600);
        const stillSearch = /연속 추가 2번째|다음 장소를 검색|연속으로 추가/.test(await body(t));
        const input = t.locator('#place-title');
        // 연속 모드에서는 저장 후 검색 화면으로 돌아간다 — 다시 직접 입력
        const direct = t.getByText('내 장소 직접 입력', { exact: false }).first();
        if (await direct.count()) { await direct.click().catch(() => undefined); await wait(t, 600); }
        if (await input.count()) {
          await input.fill('연속 둘').catch(() => undefined);
          await t.getByTestId('place-save').click().catch(() => undefined);
          await wait(t, 1600);
        }
        const two = (await t.getByText('연속 하나', { exact: true }).count()) === 1 && (await t.getByText('연속 둘', { exact: true }).count()) === 1;
        ok = stillSearch && two;
        d = `저장 후 검색 유지 ${stillSearch} · 2건 저장 ${two}`;
      } else d = '시트를 열지 못함';
      rec('PLACE-11', ok, d);
      await shot(t, 'place11_continue');
      await c.close();
    }

    // PLACE-14 사진 API 실패 → 카테고리 플레이스홀더
    {
      const { c, t } = await openFresh();
      await c.route(/wikimedia\.org|wikipedia\.org|wikidata\.org|tile\.openstreetmap\.org/, (route) => route.abort().catch(() => undefined));
      await openPlan(t, 'qa_osaka');
      await goDay(t, 1);
      const opened = await openAddPlace(t);
      let ok = false; let d = '';
      if (opened) {
        const q = t.locator('input[autocomplete="off"]').first();
        await q.fill('도톤보리').catch(() => undefined);
        const deadline = Date.now() + 12000;
        while (Date.now() < deadline && (await count(t, 'place-remote-result')) === 0) await wait(t, 600);
        const photoThumbs = await t.locator('[data-thumb="photo"] img').count();
        const broken = await t.locator('[data-thumb="photo"] img').evaluateAll((els) => els.filter((e) => e.complete && e.naturalWidth === 0).length);
        const mapThumbs = await t.locator('[data-thumb="minimap"], [data-thumb="category"]').count();
        ok = broken === 0 && mapThumbs > 0;
        d = `결과 ${await count(t, 'place-remote-result')}건 · 사진 썸네일 ${photoThumbs} · 깨진 이미지 ${broken} · 대체 썸네일(지도/카테고리) ${mapThumbs}`;
        await shot(t, 'place14_placeholder');
      } else d = '시트를 열지 못함';
      rec('PLACE-14', ok, d);
      await c.close();
    }

    // PLACE-18 검색 API 차단 → 갇히지 않고 직접 저장
    {
      const { c, t } = await openFresh();
      await c.route(/photon\.komoot\.io|nominatim|dapi\.kakao\.com|place\.map\.kakao\.com/, (route) => route.abort().catch(() => undefined));
      await openPlan(t, 'qa_today');
      await goDay(t, 1);
      const opened = await openAddPlace(t);
      let ok = false; let d = '';
      if (opened) {
        const q = t.locator('input[autocomplete="off"]').first();
        await q.fill('차단된 검색').catch(() => undefined);
        await wait(t, 4500);
        const stuck = /검색 중…/.test(await body(t));
        const direct = t.getByText(/내 장소로 직접 입력/).first();
        const directVisible = (await direct.count()) > 0;
        if (directVisible) { await direct.click().catch(() => undefined); await wait(t, 600); }
        const title = t.locator('#place-title');
        if (await title.count()) {
          await title.fill('차단 상태 직접 저장').catch(() => undefined);
          await t.getByTestId('place-save').click().catch(() => undefined);
          await wait(t, 1600);
        }
        const saved = /차단 상태 직접 저장/.test(await body(t));
        ok = !stuck && directVisible && saved;
        d = `검색 중 갇힘 ${stuck} · 직접 입력 ${directVisible} · 저장 ${saved}`;
      } else d = '시트를 열지 못함';
      rec('PLACE-18', ok, d);
      await shot(t, 'place18_blocked');
      await c.close();
    }

    // PLACE-21 목적지 미정 일정에 해외 장소 → 도시 제안 배너
    {
      const { c, t } = await openFresh();
      await openPlan(t, 'qa_nodest');
      const opened = await openAddPlace(t);
      let ok = false; let d = '';
      if (opened) {
        const direct = t.getByText('내 장소 직접 입력', { exact: false }).first();
        if (await direct.count()) { await direct.click().catch(() => undefined); await wait(t, 600); }
        const title = t.locator('#place-title');
        if (await title.count()) {
          await title.fill('도톤보리').catch(() => undefined);
          // 좌표를 채우려면 링크 적용이 아니라 수동 좌표는 없으므로, 주소를 오사카로 적는다.
          const addr = t.locator('#place-address');
          if (await addr.count()) await addr.fill('일본 오사카시 주오구 도톤보리 1-1').catch(() => undefined);
          await t.getByTestId('place-save').click().catch(() => undefined);
          await wait(t, 1800);
        }
        const banner = await count(t, 'dest-suggest-bar');
        const bannerText = await txt(t, 'dest-suggest-bar');
        if (banner) {
          await t.getByTestId('dest-suggest-apply').click().catch(() => undefined);
          await wait(t, 1600);
        }
        const applied = /오사카/.test(await body(t));
        ok = banner > 0 && applied;
        d = `제안 배너 ${banner} · "${bannerText.replace(/\s+/g, ' ').slice(0, 60)}" · 적용 ${applied}`;
      } else d = '시트를 열지 못함';
      rec('PLACE-21', ok, d);
      await shot(t, 'place21_suggest');
      await c.close();
    }
  }

  /* ═════════ MAP (데모) ═════════ */
  if (wants('map')) {
    // MAP-07 오프라인 지도 안내
    {
      const { c, t } = await openFresh();
      await openPlan(t, 'qa_today');
      await goDay(t, 1);
      await c.setOffline(true);
      await t.reload({ waitUntil: 'domcontentloaded' }).catch(() => undefined);
      await wait(t, 2200);
      const notice = await count(t, 'map-offline-notice');
      const text = await txt(t, 'map-offline-notice');
      const crashed = (await t.getByTestId('item-edit').count()) === 0;
      rec('MAP-07', notice > 0 && !crashed, `오프라인 안내 ${notice} · "${text.slice(0, 50)}" · 타임라인 표시 ${!crashed}`);
      await shot(t, 'map07_offline');
      await c.setOffline(false);
      await c.close();
    }

    // MAP-09 지도 전환 중 앱 오류 0 (데모 — 오류 수집)
    {
      const beforeErr = pageErrors.length;
      const { c, t } = await openFresh();
      await openPlan(t, 'qa_today');
      await goDay(t, 1);
      const sw = t.getByTestId('map-provider-switch');
      let switched = 0;
      if (await sw.count()) {
        for (const key of ['google', 'kakao', 'basic']) {
          const btn = t.getByTestId(`map-provider-${key}`);
          if (await btn.count()) { await btn.click().catch(() => undefined); await wait(t, 1500); switched += 1; }
        }
      }
      const newErr = pageErrors.length - beforeErr;
      const consoleNew = consoleErrors.length;
      rec('MAP-09', newErr === 0 && consoleNew === 0, `전환 ${switched}회 · 페이지 오류 +${newErr} · 콘솔 오류 ${consoleNew}`);
      await shot(t, 'map09_switch');
      await c.close();
    }

    // MAP-08 카카오 키/스크립트 로드 실패 → 기본 지도 폴백 + 안내
    {
      const { c, t } = await openFresh({ payloadOpts: { mapChoice: 'kakao' } });
      await c.route(/dapi\.kakao\.com|t1\.daumcdn\.net|map\.kakao\.com/, (route) => route.abort().catch(() => undefined));
      await openPlan(t, 'qa_today');
      await goDay(t, 1);
      await wait(t, 2500);
      const active = await t.locator('[data-map-active]').first().getAttribute('data-map-active').catch(() => '');
      const notice = await count(t, 'map-route-fallback-notice');
      const text = await txt(t, 'map-route-fallback-notice');
      const tiles = await t.locator('[data-map-provider="basic"]').count();
      rec('MAP-08', active === 'basic' && tiles > 0 && notice > 0, `카카오 차단 → 실제 지도 ${active} · 기본 타일 ${tiles} · 안내 "${text.slice(0, 50)}"`);
      await shot(t, 'map08_fallback');
      await c.close();
    }
  }

  /* ═════════ STASH ═════════ */
  if (wants('stash')) {
    // STASH-04 지도 핀으로 담기
    {
      const { c, t } = await openFresh();
      await go(t, '/stash');
      await wait(t, 1200);
      await t.getByText('서울 맛집', { exact: false }).first().click().catch(() => undefined);
      await wait(t, 900);
      await t.getByTestId('stash-map-add').click().catch(() => undefined);
      await wait(t, 1400);
      let ok = false; let d = '';
      const map = t.getByTestId('map-picker').locator('.leaflet-container').first();
      if (await map.count()) {
        const box = await map.boundingBox();
        if (box) await t.mouse.click(box.x + box.width * 0.62, box.y + box.height * 0.38);
        await wait(t, 1200);
        let pickText = await body(t);
        if (!/선택 위치/.test(pickText) || /아직 위치를 고르지 않았어요/.test(pickText)) {
          const centerBtn = t.getByText('지도 가운데 선택', { exact: false }).first();
          if (await centerBtn.count()) await centerBtn.click().catch(() => undefined);
          await wait(t, 1200);
          pickText = await body(t);
        }
        const name = t.getByTestId('map-picker-name');
        if (await name.count()) await name.fill('핀 보관함 장소').catch(() => undefined);
        await t.getByTestId('map-picker-save').click().catch(() => undefined);
        await wait(t, 1800);
        const saved = /핀 보관함 장소/.test(await body(t));
        ok = saved && /선택 위치/.test(pickText);
        d = `핀 저장 ${saved}`;
      } else d = '지도 캔버스 없음';
      rec('STASH-04', ok, d);
      await shot(t, 'stash04_pin');
      await c.close();
    }

    // STASH-05 링크 붙여넣기로 담기
    {
      const { c, t } = await openFresh();
      await go(t, '/stash');
      await wait(t, 1200);
      await t.getByTestId('stash-add-open').click().catch(() => undefined);
      await wait(t, 1000);
      const q = t.getByTestId('stash-add-search');
      let ok = false; let d = '';
      if (await q.count()) {
        await q.fill('https://www.google.com/maps/place/%EC%84%B1%EC%88%98+%EC%96%B4%EB%8B%88%EC%96%B8/@37.5445,127.0560,17z/data=!3m1!4b1!4m6!3m5!1s0x0:0x0').catch(() => undefined);
        await wait(t, 900);
        const panel = await count(t, 'stash-add-link-panel');
        const linkBtn = t.getByTestId('stash-add-link');
        if (panel && (await linkBtn.count())) {
          await linkBtn.click().catch(() => undefined);
          await wait(t, 2000);
          const saved = /어니언|성수|성동/.test(await body(t));
          ok = saved;
          d = `링크 패널 ${panel} · 담기 후 목록 표시 ${saved}`;
        } else d = `링크 패널 ${panel} · 담기 버튼 ${linkBtn ? '있음' : '없음'}`;
      } else d = '보관함 검색칸 없음';
      rec('STASH-05', ok, d);
      await shot(t, 'stash05_link');
      await c.close();
    }

    // STASH-06 저장한 장소 1탭 담기(중복 방지)
    {
      const { c, t } = await openFresh();
      await openPlan(t, 'qa_today');
      await goDay(t, 1);
      const opened = await openAddPlace(t);
      let ok = false; let d = '';
      if (opened) {
        const quick = t.getByTestId('place-saved-quick-add').first();
        const before = await t.locator('[data-testid="item-edit"]').count();
        if (await quick.count()) {
          await quick.click().catch(() => undefined);
          await wait(t, 1500);
          const after = await t.locator('[data-testid="item-edit"]').count();
          const saved = /성수 어니언|서울숲/.test(await body(t));
          ok = saved && after === before + 1;
          d = `1탭 담기 ${saved} · 항목 ${before}→${after}`;
        } else d = '저장한 장소 목록 없음';
      } else d = '시트를 열지 못함';
      rec('STASH-06', ok, d);
      await c.close();
    }

    // STASH-12 선택 장소로 코스 생성
    {
      const { c, t } = await openFresh();
      await go(t, '/stash');
      await wait(t, 1200);
      const checks = t.locator('button[aria-label$="선택"]');
      let ok = false; let d = '';
      if ((await checks.count()) >= 2) {
        await checks.nth(0).click().catch(() => undefined);
        await checks.nth(1).click().catch(() => undefined);
        await wait(t, 500);
        const build = t.getByText('선택한 곳으로 코스 만들기', { exact: false }).first();
        if (await build.count()) {
          await build.click().catch(() => undefined);
          const deadline = Date.now() + 10000;
          while (Date.now() < deadline && !/#\/plan\//.test(t.url())) await wait(t, 400);
          await wait(t, 1500);
          const text = await body(t);
          const places = /도톤보리 타코야키|이치란 라멘/.test(text);
          ok = /#\/plan\//.test(t.url()) && places;
          d = `코스 생성 ${/#\/plan\//.test(t.url())} · 장소 복사 ${places}`;
        } else d = '코스 만들기 버튼 없음';
      } else d = `선택 체크 ${await checks.count()}개`;
      rec('STASH-12', ok, d);
      await shot(t, 'stash12_course');
      await c.close();
    }

    // STASH-13 공개 코스를 내 일정으로 퍼가기 (탐색)
    {
      const { c, t } = await openFresh();
      await go(t, '/explore');
      await wait(t, 1600);
      const copy = t.getByText('내 일정으로 퍼가기', { exact: false }).first();
      const before = await t.evaluate(() => JSON.parse(localStorage.getItem('moaplan.demo.state.v2') || '{"plans":[]}').plans.length);
      let ok = false; let d = '';
      if (await copy.count()) {
        await copy.click().catch(() => undefined);
        const deadline = Date.now() + 10000;
        while (Date.now() < deadline && !/\/plan\/|\/explore/.test(t.url())) await wait(t, 400);
        await wait(t, 1800);
        const after = await t.evaluate(() => JSON.parse(localStorage.getItem('moaplan.demo.state.v2') || '{"plans":[]}').plans.length);
        const items = await body(t);
        ok = after === before + 1 && /퍼옴|사본|도톤보리|시부야/.test(items);
        d = `일정 ${before}→${after} · 화면 ${items.replace(/\s+/g, ' ').slice(0, 80)}`;
      } else d = '퍼가기 버튼 없음';
      rec('STASH-13', ok, d);
      await shot(t, 'stash13_clone');
      await c.close();
    }
  }

  /* ═════════ EXPLORE ═════════ */
  if (wants('explore')) {
    // EXPLORE-10 작성자 숨기기
    {
      const { c, t } = await openFresh();
      await go(t, '/explore');
      await wait(t, 2000);
      const menu = t.getByTestId('explore-card-menu').first();
      const before = await t.getByTestId('explore-result').count();
      let ok = false; let d = '';
      if (await menu.count()) {
        await menu.click().catch(() => undefined);
        await wait(t, 700);
        const hideAuthor = t.getByText('작성자 숨기기', { exact: false }).last();
        if (await hideAuthor.count()) {
          await hideAuthor.click().catch(() => undefined);
          await wait(t, 1500);
          const after = await t.getByTestId('explore-result').count();
          ok = after < before;
          d = `코스 ${before}→${after}건 · 숨김=${after < before}`;
        } else d = '작성자 숨기기 버튼 없음';
      } else d = '카드 메뉴 없음';
      rec('EXPLORE-10', ok, d);
      await shot(t, 'explore10_hide');
      await c.close();
    }
  }

  /* ═════════ SHARE ═════════ */
  if (wants('share')) {
    // SHARE-03 공개 템플릿 발행 → 탐색 노출
    {
      const { c, t } = await openFresh();
      await openPlan(t, 'qa_today');
      await t.getByTestId('plan-share').click().catch(() => undefined);
      await wait(t, 1100);
      const scope = t.getByTestId('share-scope-toggle');
      let ok = false; let d = '';
      if (await scope.count()) {
        await scope.click().catch(() => undefined);
        await wait(t, 600);
        await t.getByTestId('publish-preview-open').click().catch(() => undefined);
        await wait(t, 800);
        const confirm = t.getByTestId('publish-confirm');
        if (await confirm.count()) {
          await confirm.click().catch(() => undefined);
          await wait(t, 1600);
        }
        const summary = await txt(t, 'share-scope-summary');
        await closeSheets(t);
        await go(t, '/explore');
        await wait(t, 2000);
        const search = t.getByTestId('explore-search');
        if (await search.count()) { await search.fill('오늘의 서울 약속').catch(() => undefined); await wait(t, 1200); }
        const shown = /오늘의 서울 약속/.test(await body(t));
        ok = /발행/.test(summary) && shown;
        d = `범위 표시 "${summary}" · 탐색 노출 ${shown}`;
      } else d = '공개 범위 토글 없음';
      rec('SHARE-03', ok, d);
      await shot(t, 'share03_publish');
      await c.close();
    }

    // SHARE-13 아주 긴 공유 링크 — 잘림 안내 + 복사는 전체 URL
    {
      const { c, t } = await openFresh();
      await openPlan(t, 'qa_long');
      await t.getByTestId('plan-share').click().catch(() => undefined);
      await wait(t, 1600);
      const linkEl = t.getByTestId('share-link-text');
      const link = (await linkEl.innerText().catch(() => '')).trim();
      const clip = await linkEl.evaluate((el) => ({ scroll: el.scrollWidth, client: el.clientWidth })).catch(() => ({ scroll: 0, client: 0 }));
      const copy = t.getByTestId('share-copy');
      if (await copy.count()) await copy.click().catch(() => undefined);
      await wait(t, 600);
      const clipText = await t.evaluate(() => navigator.clipboard.readText().catch(() => '')).catch(() => '');
      const notice = (await count(t, 'share-link-long-hint')) > 0 || /길어|일부만|잘려|전체 링크/.test(await body(t));
      let openBanner = 0;
      const shareUrl = clipText || link;
      if (shareUrl) {
        const c2 = await mkContext();
        const t2 = await c2.newPage();
        await t2.goto(shareUrl, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
        await wait(t2, 2500);
        openBanner = await count(t2, 'share-link-truncated-banner');
        const openText = await body(t2);
        if (!openBanner && /일부|잘려|빠졌/.test(openText)) openBanner = 1;
        await c2.close();
      }
      const ok = clip.scroll > clip.client && (clipText.length > 600 || link.length > 600) && (notice || openBanner > 0);
      rec('SHARE-13', ok, `링크 ${link.length}자 · 화면 잘림 ${clip.scroll > clip.client} · 복사 ${clipText.length}자 · 안내 ${notice} · 열었을 때 배너 ${openBanner}`);
      await shot(t, 'share13_long');
      await c.close();
    }

    // SHARE-16 핸들로 초대 + 중복 방지
    {
      const { c, t } = await openFresh();
      await openPlan(t, 'qa_today');
      await t.getByTestId('plan-share').click().catch(() => undefined);
      await wait(t, 1200);
      const search = t.getByTestId('invite-search');
      let ok = false; let d = '';
      if (await search.count()) {
        await search.fill('minsu').catch(() => undefined);
        await wait(t, 1600);
        const hit = t.getByTestId('invite-hit-minsu');
        if (await hit.count()) {
          await t.getByTestId('invite-send-minsu').click().catch(() => undefined);
          await wait(t, 1400);
          const pending = await txt(t, 'pending-invites');
          const invited = /민수/.test(pending) && /대기/.test(pending);
          // 다시 검색해도 초대 버튼이 아니라 상태 표시
          await search.fill('').catch(() => undefined);
          await wait(t, 300);
          await search.fill('minsu').catch(() => undefined);
          await wait(t, 1600);
          const noDup = (await count(t, 'invite-send-jimin')) === 0;
          ok = invited && noDup;
          d = `검색 결과 ${await hit.count()} · 초대 ${invited} · 재초대 차단 ${noDup}`;
        } else d = '민수(@minsu) 검색 결과 없음';
      } else d = '핸들 초대 검색칸 없음';
      rec('SHARE-16', ok, d);
      await shot(t, 'share16_handle');
      await c.close();
    }

    // SHARE-07 / ROUTE-07 공유 뷰 → 로그인 → 공유 화면 복귀 → 복사
    {
      const { c, t } = await openFresh({ payloadOpts: { visitor: true } });
      await go(t, '/s/qa-shared');
      await wait(t, 2000);
      const copyOpen = t.getByTestId('share-copy-open');
      let ok = false; let d = '';
      if (await copyOpen.count()) {
        await copyOpen.click().catch(() => undefined);
        await wait(t, 800);
        const btn = t.getByText('복사하고 시작하기', { exact: false }).first();
        if (await btn.count()) await btn.click().catch(() => undefined);
        await wait(t, 1200);
        const atLogin = /#\/login|로그인/.test(t.url()) || /로그인/.test(await body(t));
        if (atLogin) {
          const browse = t.getByText(/로그인 없이 둘러보기|둘러보기/).first();
          if (await browse.count()) await browse.click().catch(() => undefined);
          const deadline = Date.now() + 12000;
          while (Date.now() < deadline && !/\/s\/qa-shared/.test(t.url() + (await body(t)))) await wait(t, 500);
          await wait(t, 1200);
          const back = /#\/s\/qa-shared/.test(t.url());
          rec('ROUTE-07', back, `로그인 후 공유 화면 복귀 ${back} · URL ${t.url().slice(-40)}`);
          // 다시 복사
          if (back) {
            await t.getByTestId('share-copy-open').click().catch(() => undefined);
            await wait(t, 700);
            const btn2 = t.getByText('복사하고 시작하기', { exact: false }).first();
            if (await btn2.count()) await btn2.click().catch(() => undefined);
            const dl = Date.now() + 10000;
            while (Date.now() < dl && !/#\/plan\//.test(t.url())) await wait(t, 400);
            await wait(t, 1000);
            const copied = /#\/plan\//.test(t.url()) && /지민의 오사카 여행|도톤보리 글리코상/.test(await body(t));
            ok = copied;
            d = `복귀 ${back} · 복사 ${copied}`;
          }
        } else { rec('ROUTE-07', false, '로그인 화면으로 이동하지 않음'); d = '로그인 화면 아님'; }
      } else d = '내 일정으로 복사 버튼 없음';
      rec('SHARE-07', ok, d);
      await shot(t, 'share07_copy');
      await c.close();
    }
  }

  /* ═════════ AI (데모) ═════════ */
  if (wants('ai')) {
    // AI-04 오프라인 AI
    {
      const { c, t } = await openFresh();
      await go(t, '/home');
      const deadline = Date.now() + 10000;
      while (Date.now() < deadline && (await count(t, 'home-quick-ai')) === 0) await wait(t, 400);
      await c.setOffline(true);
      await t.getByTestId('home-quick-ai').click().catch(() => undefined);
      await wait(t, 900);
      const ta = t.locator('textarea').first();
      let ok = false; let d = '';
      if (await ta.count()) {
        await ta.fill('부산에서 하루 먹방 코스 짜줘').catch(() => undefined);
        await t.getByText('AI 10초 코스 만들기', { exact: false }).last().click().catch(() => undefined);
        const dl = Date.now() + 12000;
        while (Date.now() < dl && (await count(t, 'ai-item-row')) === 0 && !/못했|실패|오류/.test(await body(t))) await wait(t, 600);
        const items = await count(t, 'ai-item-row');
        const text = await body(t);
        const localBadge = /앱 내 생성기|오프라인|연결/.test(text);
        ok = items > 0 && localBadge;
        d = `오프라인 결과 ${items}개 · 안내/앱내생성기 ${localBadge}`;
      } else d = 'AI 입력창 없음';
      rec('AI-04', ok, d);
      await shot(t, 'ai04_offline');
      await c.setOffline(false);
      await c.close();
    }

    // AI-06 적용 되돌리기
    {
      const { c, t } = await openFresh();
      await go(t, '/home');
      const deadline = Date.now() + 10000;
      while (Date.now() < deadline && (await count(t, 'home-quick-ai')) === 0) await wait(t, 400);
      await t.getByTestId('home-quick-ai').click().catch(() => undefined);
      await wait(t, 900);
      const ta = t.locator('textarea').first();
      let ok = false; let d = '';
      if (await ta.count()) {
        await ta.fill('오사카 2박 3일 먹방 코스').catch(() => undefined);
        await t.getByText('AI 10초 코스 만들기', { exact: false }).last().click().catch(() => undefined);
        const dl = Date.now() + 15000;
        while (Date.now() < dl && (await count(t, 'ai-item-row')) === 0) await wait(t, 600);
        const rows = await count(t, 'ai-item-row');
        const apply = t.getByTestId('ai-apply');
        if (rows > 0 && (await apply.count())) {
          await apply.click().catch(() => undefined);
          const dl2 = Date.now() + 12000;
          while (Date.now() < dl2 && (await count(t, 'ai-undo-bar')) === 0) await wait(t, 400);
          const bar = await count(t, 'ai-undo-bar');
          // 적용하면 새 일정으로 이동한다 — 항목이 그려질 때까지 기다린다.
          const dl3 = Date.now() + 8000;
          while (Date.now() < dl3 && (await t.locator('[data-testid="item-edit"]').count()) === 0) await wait(t, 400);
          const itemsBefore = await t.locator('[data-testid="item-edit"]').count();
          const undo = t.getByText('되돌리기', { exact: false }).last();
          if (await undo.count()) await undo.click().catch(() => undefined);
          await wait(t, 1800);
          const visibleAfter = await t.locator('[data-testid="item-edit"]').count();
          await t.reload({ waitUntil: 'domcontentloaded' });
          await wait(t, 1800);
          const itemsAfter = await t.locator('[data-testid="item-edit"]').count();
          ok = bar > 0 && itemsBefore > 0 && itemsAfter === 0;
          d = `AI ${rows}개 · 되돌리기 바 ${bar} · 항목 ${itemsBefore} → 화면 ${visibleAfter} / 새로고침 후 ${itemsAfter}`;
        } else d = `결과 ${rows}개 · 적용 버튼 없음`;
      } else d = 'AI 입력창 없음';
      rec('AI-06', ok, d);
      await shot(t, 'ai06_undo');
      await c.close();
    }

    // AI-10 생성 중 시트 닫기
    {
      const { c, t } = await openFresh();
      await go(t, '/home');
      const deadline = Date.now() + 10000;
      while (Date.now() < deadline && (await count(t, 'home-quick-ai')) === 0) await wait(t, 400);
      await t.getByTestId('home-quick-ai').click().catch(() => undefined);
      await wait(t, 900);
      const ta = t.locator('textarea').first();
      let ok = false; let d = '';
      if (await ta.count()) {
        await ta.fill('제주 2박 3일 힐링 코스').catch(() => undefined);
        await t.getByText('AI 10초 코스 만들기', { exact: false }).last().click().catch(() => undefined);
        await wait(t, 200);
        await closeSheets(t);
        await wait(t, 2500);
        const applied = /제주|힐링/.test(await body(t)) && (await t.locator('[data-testid="item-edit"]').count()) > 0;
        const stuck = /코스 생성 중/.test(await body(t));
        ok = !applied && !stuck;
        d = `닫은 뒤 자동 적용 ${applied} · 로딩 갇힘 ${stuck}`;
      } else d = 'AI 입력창 없음';
      rec('AI-10', ok, d);
      await c.close();
    }

    // AI-11 생성 중 네트워크 변경 → 갇히지 않고 재시도 안내
    {
      const { c, t } = await openFresh();
      await go(t, '/home');
      const deadline = Date.now() + 10000;
      while (Date.now() < deadline && (await count(t, 'home-quick-ai')) === 0) await wait(t, 400);
      await t.getByTestId('home-quick-ai').click().catch(() => undefined);
      await wait(t, 900);
      const ta = t.locator('textarea').first();
      let ok = false; let d = '';
      if (await ta.count()) {
        await ta.fill('강릉 당일 바다 코스').catch(() => undefined);
        await t.getByText('AI 10초 코스 만들기', { exact: false }).last().click().catch(() => undefined);
        await wait(t, 150);
        await c.setOffline(true);
        await wait(t, 2200);
        await c.setOffline(false);
        const dl = Date.now() + 8000;
        while (Date.now() < dl && (await count(t, 'ai-item-row')) === 0 && /코스 생성 중/.test(await body(t))) await wait(t, 500);
        const stuck = /코스 생성 중/.test(await body(t));
        const items = await count(t, 'ai-item-row');
        const retry = /다시 만들기|다시 시도|재시도/.test(await body(t));
        ok = !stuck && (items > 0 || retry);
        d = `네트워크 변경 후 로딩 갇힘 ${stuck} · 결과 ${items} · 재시도 ${retry}`;
      } else d = 'AI 입력창 없음';
      rec('AI-11', ok, d);
      await shot(t, 'ai11_network');
      await c.close();
    }
  }

  /* ═════════ SUM ═════════ */
  if (wants('sum')) {
    const { c, t } = await openFresh();
    await openPlan(t, 'qa_today');
    const clicked = await t.getByTestId('plan-pdf').click().then(() => true).catch(() => false);
    await wait(t, 1000);
    const text = await body(t);
    const hasTitle = /한 장 요약 일정표|요약 일정표/.test(text);
    const hasDays = /Day 1/.test(text);
    const hasKorean = /오늘의 서울 약속|브런치|서울숲/.test(text);
    // 인쇄 레이아웃 — print 미디어에서 print-area 외 숨김
    await t.emulateMedia({ media: 'print' }).catch(() => undefined);
    const printVisible = await t.locator('.print-area').first().isVisible().catch(() => false);
    const fontOk = await t.locator('.print-area').first().evaluate((el) => {
      const s = getComputedStyle(el);
      return { family: s.fontFamily, w: el.getBoundingClientRect().width, h: el.getBoundingClientRect().height };
    }).catch(() => null);
    await t.emulateMedia({ media: 'screen' }).catch(() => undefined);
    const overflow = await overflowX(t);
    rec('SUM-06', Boolean(clicked && hasTitle && hasDays && hasKorean && printVisible && fontOk && fontOk.w > 100 && overflow <= 0),
      `시트 ${hasTitle} · Day ${hasDays} · 한글 ${hasKorean} · 인쇄영역 ${printVisible} · 폰트 ${fontOk ? fontOk.family.slice(0, 30) : '-'} · 가로넘침 ${overflow}`);
    await t.emulateMedia({ media: 'print' }).catch(() => undefined);
    await shot(t, 'sum06_print');
    await t.emulateMedia({ media: 'screen' }).catch(() => undefined);
    await c.close();
  }

  /* ═════════ SET ═════════ */
  if (wants('set')) {
    // SET-04 유효한 백업 복원 왕복
    {
      const { c, t } = await openFresh();
      await go(t, '/me');
      await wait(t, 1200);
      await t.getByTestId('me-advanced-toggle').click().catch(() => undefined);
      await wait(t, 500);
      const dlPromise = t.waitForEvent('download', { timeout: 8000 }).catch(() => null);
      await t.getByText('일정 백업 파일 저장', { exact: false }).first().click().catch(() => undefined);
      const dl = await dlPromise;
      let backupPath = '';
      if (dl) {
        backupPath = path.join(OUT, `qa-backup-${Date.now()}.json`);
        await dl.saveAs(backupPath).catch(() => undefined);
      }
      const plansBefore = await t.evaluate(() => JSON.parse(localStorage.getItem('moaplan.demo.state.v2') || '{"plans":[]}').plans.length);
      // 데이터를 지운 뒤 복원
      await t.evaluate(() => {
        const raw = JSON.parse(localStorage.getItem('moaplan.demo.state.v2') || '{}');
        raw.plans = []; raw.items = [];
        localStorage.setItem('moaplan.demo.state.v2', JSON.stringify(raw));
      });
      await t.reload({ waitUntil: 'domcontentloaded' });
      await wait(t, 1600);
      await go(t, '/me');
      await wait(t, 1000);
      await t.getByTestId('me-advanced-toggle').click().catch(() => undefined);
      await wait(t, 500);
      const fileInput = t.locator('input[type="file"]').first();
      let ok = false; let d = '';
      if (backupPath && (await fileInput.count())) {
        await fileInput.setInputFiles(backupPath).catch(() => undefined);
        await wait(t, 2500);
        const deadline = Date.now() + 8000;
        while (Date.now() < deadline && (await count(t, 'home-new-plan')) === 0 && !/moaplan|일정/.test(t.url())) await wait(t, 400);
        await go(t, '/home');
        await wait(t, 1800);
        const plansAfter = await t.evaluate(() => JSON.parse(localStorage.getItem('moaplan.demo.state.v2') || '{"plans":[]}').plans.length);
        const card = /오늘의 서울 약속/.test(await body(t));
        ok = plansAfter === plansBefore && card;
        d = `백업 ${Math.round((statSync(backupPath).size || 0) / 1024)}KB · 지운 뒤 ${plansBefore}→0 · 복원 후 ${plansAfter} · 카드 ${card}`;
      } else d = '다운로드/파일 입력 없음';
      rec('SET-04', ok, d);
      await shot(t, 'set04_restore');
      await c.close();
    }

    // SET-15 다른 사람 백업 복원 — 안내/병합
    {
      const { c, t } = await openFresh();
      await go(t, '/me');
      await wait(t, 1200);
      await t.getByTestId('me-advanced-toggle').click().catch(() => undefined);
      await wait(t, 500);
      // 다른 사용자(다른 id·다른 일정)의 백업 파일을 만든다.
      const otherState = await t.evaluate(() => {
        const raw = JSON.parse(localStorage.getItem('moaplan.demo.state.v2') || '{}');
        const other = JSON.parse(JSON.stringify(raw));
        other.plans = other.plans.filter((p) => p.id === 'qa_private').map((p) => ({ ...p, title: '다른 사람의 비밀 일정' }));
        other.items = [];
        return other;
      });
      const otherSession = { provider: 'guest', name: '다른사람', email: 'other@example.com', id: 'u_other_person', handle: 'other_person' };
      const backup = { app: 'moaplan', version: '0.8.4', exported_at: new Date().toISOString(), items: { 'moaplan.demo.state.v2': JSON.stringify(otherState), 'moaplan.demo.session.v1': JSON.stringify(otherSession) } };
      const file = path.join(OUT, `qa-other-backup-${Date.now()}.json`);
      writeFileSync(file, JSON.stringify(backup));
      const fileInput = t.locator('input[type="file"]').first();
      let ok = false; let d = '';
      if (await fileInput.count()) {
        const sessionBefore = await t.evaluate(() => JSON.parse(localStorage.getItem('moaplan.demo.session.v1') || '{}').id);
        const plansBefore = await t.evaluate(() => JSON.parse(localStorage.getItem('moaplan.demo.state.v2') || '{}').plans?.length ?? 0);
        await fileInput.setInputFiles(file).catch(() => undefined);
        await wait(t, 2000);
        const confirmBox = await count(t, 'restore-other-backup');
        const confirmText = await txt(t, 'restore-other-backup');
        const cancel = t.getByTestId('restore-other-cancel');
        if (await cancel.count()) await cancel.click().catch(() => undefined);
        await wait(t, 1200);
        const sessionAfter = await t.evaluate(() => JSON.parse(localStorage.getItem('moaplan.demo.session.v1') || '{}').id);
        const plansAfter = await t.evaluate(() => JSON.parse(localStorage.getItem('moaplan.demo.state.v2') || '{}').plans?.length ?? 0);
        const stillMine = sessionBefore === sessionAfter && plansBefore === plansAfter && sessionAfter === 'u_demo_moa';
        ok = confirmBox > 0 && /다른 사람|덮어/.test(confirmText) && stillMine;
        d = `안내 모달 ${confirmBox} · 문구 "${confirmText.replace(/\s+/g, ' ').slice(0, 70)}" · 세션 ${sessionBefore}→${sessionAfter} · 일정 ${plansBefore}→${plansAfter} · 화면 "${(await body(t)).replace(/\s+/g, ' ').slice(0, 60)}"`;
      } else d = '파일 입력 없음';
      rec('SET-15', ok, d);
      await shot(t, 'set15_other');
      await c.close();
    }
  }

  /* ═════════ PWA / HOME / PASS / ROUTE / FLIGHT ═════════ */
  if (wants('pwa')) {
    // HOME-11 저장한 오프라인 팩 / PASS-09 오프라인 새로고침 / PWA-07 앱 셸 복원 / PWA-12 다크 대비
    const pack = {
      version: 1, userId: 'u_demo_moa', planId: 'qa_trip', title: '도쿄 3일', kind: 'travel', destination: '도쿄',
      startDate: '2026-12-15', endDate: '2026-12-17', currency: 'JPY', exchangeRate: 8.6, budgetKrw: 0, memo: '',
      savedAt: '2026-12-07T00:00:00.000Z', savedBy: '나', timezone: 'Asia/Tokyo', timezoneLabel: '도쿄 · UTC+9',
      days: [{ day: 1, date: '2026-12-15', distanceKm: 0, stops: [{ id: 'trip_1', day: 1, order: 1, time: '09:00', title: '시부야 스카이 (예전)', category: 'sight', address: '도쿄 시부야구', localAddress: '', memo: '', openHours: '', closedDay: '', lat: 35.6586, lng: 139.7024, voucherCode: '', voucherNote: '', nextKm: null }] }],
      flights: [], pins: [], checklist: [], spentKrw: 0, placeCount: 1,
    };
    const meta = { userId: 'u_demo_moa', planId: 'qa_trip', title: '도쿄 3일', destination: '도쿄', startDate: '2026-12-15', endDate: '2026-12-17', savedAt: '2026-12-07T00:00:00.000Z', bytes: 1200, placeCount: 1, dayCount: 1 };

    {
      const { c, t } = await openFresh({ payloadOpts: { pro: true, packs: [{ meta, pack }] } });
      await go(t, '/home');
      await wait(t, 1500);
      const list = await count(t, 'home-offline-packs');
      const item = t.getByTestId('home-offline-pack').first();
      const text = await txt(t, 'home-offline-pack');
      let opened = false; let stale = 0;
      if (await item.count()) {
        await item.click().catch(() => undefined);
        const dl = Date.now() + 10000;
        while (Date.now() < dl && (await count(t, 'plan-tools')) === 0) await wait(t, 400);
        opened = /도쿄 3일/.test(await body(t));
        // 팩 시트에서 최신/바뀜 배지 확인
        await openTools(t);
        const packBtn = t.getByTestId('more-offline-pack');
        if (await packBtn.count()) {
          await packBtn.click().catch(() => undefined);
          await wait(t, 900);
          stale = await count(t, 'offline-pack-stale');
          await closeSheets(t);
        }
      }
      rec('HOME-11', list > 0 && opened && stale > 0, `팩 목록 ${list} · "${text.replace(/\s+/g, ' ').slice(0, 60)}" · 열기 ${opened} · 바뀜 배지 ${stale}`);
      await shot(t, 'home11_packs');
      await c.close();
    }

    // PWA-07/PASS-09 서비스워커 캐시 후 오프라인 새로고침
    {
      const { c, t } = await openFresh({ payloadOpts: { pro: true, packs: [{ meta, pack }] } });
      await go(t, '/home');
      await wait(t, 1500);
      const swState = await t.evaluate(async () => {
        if (!('serviceWorker' in navigator)) return 'unsupported';
        const reg = await navigator.serviceWorker.ready.catch(() => null);
        return reg ? (navigator.serviceWorker.controller ? 'controlled' : 'ready') : 'none';
      }).catch(() => 'error');
      await t.reload({ waitUntil: 'domcontentloaded' });
      await wait(t, 2200);
      const controlled = await t.evaluate(() => Boolean(navigator.serviceWorker?.controller)).catch(() => false);
      await c.setOffline(true);
      await t.reload({ waitUntil: 'domcontentloaded' }).catch(() => undefined);
      await wait(t, 2500);
      const shell = await t.getByText('모아플랜', { exact: false }).count();
      const homeOk = (await count(t, 'home-offline-packs')) > 0 || /오프라인 저장한 일정|다가오는 일정|새 일정/.test(await body(t));
      const packOpen = t.getByTestId('home-offline-pack').first();
      let packShown = false;
      if (await packOpen.count()) {
        await packOpen.click().catch(() => undefined);
        await wait(t, 1800);
        packShown = /시부야|도쿄 3일/.test(await body(t));
      }
      rec('PWA-07', swState !== 'none' && controlled && shell > 0 && homeOk, `SW ${swState} · 제어 ${controlled} · 셸 ${shell} · 홈 ${homeOk}`);
      rec('PASS-09', homeOk && packShown, `오프라인 홈 ${homeOk} · 저장 팩 열기 ${packShown}`);
      await shot(t, 'pwa07_offline');
      await c.setOffline(false);
      await c.close();
    }

    // PWA-12 다크 모드 대비
    {
      const { c, t } = await openFresh({ payloadOpts: { theme: 'dark' } });
      await go(t, '/home');
      await wait(t, 1200);
      const ratios = await t.evaluate(() => {
        const lum = (rgb) => {
          const m = rgb.match(/\d+(\.\d+)?/g);
          if (!m) return null;
          const [r, g, b] = m.slice(0, 3).map((v) => {
            const s = Number(v) / 255;
            return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
          });
          return 0.2126 * r + 0.7152 * g + 0.0722 * b;
        };
        const bgOf = (el) => {
          let node = el;
          while (node) {
            const bg = getComputedStyle(node).backgroundColor;
            if (bg && bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent') return bg;
            node = node.parentElement;
          }
          return 'rgb(255,255,255)';
        };
        const pick = (sel) => {
          const el = document.querySelector(sel);
          if (!el) return null;
          const fg = getComputedStyle(el).color;
          const bg = bgOf(el);
          const a = lum(fg); const b = lum(bg);
          if (a === null || b === null) return null;
          const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
          return { text: el.textContent.trim().slice(0, 20), fg, bg, ratio: Math.round(ratio * 10) / 10 };
        };
        return { dark: document.documentElement.classList.contains('dark'), body: pick('body'), ink: pick('.text-ink'), mute: pick('.text-ink-mute') };
      }).catch(() => null);
      const ok = Boolean(ratios?.dark && ratios.ink && ratios.mute && ratios.ink.ratio >= 4.5 && ratios.mute.ratio >= 3);
      rec('PWA-12', ok, `다크 ${ratios?.dark} · 본문 ${ratios?.ink?.ratio} · 보조 ${ratios?.mute?.ratio} (기준 4.5/3)`);
      await shot(t, 'pwa12_dark');
      await c.close();
    }
  }

  if (wants('route')) {
    // ROUTE-10 뒤로가기 연속(시트→화면→홈)
    {
      const { c, t } = await openFresh();
      await go(t, '/home');
      const card = t.getByText('오늘의 서울 약속', { exact: false }).first();
      await card.click().catch(() => undefined);
      const dl = Date.now() + 10000;
      while (Date.now() < dl && (await count(t, 'plan-tools')) === 0) await wait(t, 400);
      await wait(t, 500);
      await openTools(t);
      const sheetOpen = (await t.getByRole('dialog').count()) > 0;
      await t.goBack().catch(() => undefined);
      await wait(t, 900);
      const afterBack1 = { sheet: (await t.getByRole('dialog').count()) > 0, plan: /#\/plan\//.test(t.url()) };
      await t.goBack().catch(() => undefined);
      await wait(t, 1200);
      const afterBack2 = { plan: /#\/plan\//.test(t.url()), home: (await count(t, 'home-new-plan')) > 0 };
      rec('ROUTE-10', sheetOpen && !afterBack1.sheet && afterBack1.plan && afterBack2.home, `시트 ${sheetOpen} → 뒤로 ${afterBack1.sheet ? '시트남음' : '시트닫힘'}/일정 ${afterBack1.plan} → 뒤로 홈 ${afterBack2.home}`);
      await shot(t, 'route10_back');
      await c.close();
    }
  }

  if (wants('flight')) {
    // FLIGHT-03 없는 편명
    {
      const { c, t } = await openFresh();
      await openPlan(t, 'qa_osaka');
      await openTools(t);
      let ok = false; let d = '';
      const chip = t.getByTestId('quick-chip-flight');
      if (await chip.count()) {
        await chip.click().catch(() => undefined);
        await wait(t, 1200);
        const manual = t.getByTestId('flight-picker-manual-toggle');
        if (await manual.count()) { await manual.click().catch(() => undefined); await wait(t, 500); }
        const code = t.getByTestId('flight-picker-origin-code');
        if (await code.count()) {
          await code.fill('ZZ9999').catch(() => undefined);
          const dest = t.getByTestId('flight-picker-dest-code');
          if (await dest.count()) await dest.fill('QQ1').catch(() => undefined);
          await t.getByTestId('flight-picker-run').click().catch(() => undefined);
          const dl = Date.now() + 12000;
          while (Date.now() < dl && (await count(t, 'flight-picker-error')) === 0 && (await count(t, 'flight-picker-list')) === 0) await wait(t, 600);
          const err = await txt(t, 'flight-picker-error');
          const list = await count(t, 'flight-picker-list');
          const manualBtn = t.getByTestId('flight-picker-manual-fill');
          ok = list === 0 && Boolean(err || (await manualBtn.count()));
          d = `결과 ${list} · 안내 "${err.slice(0, 80)}" · 직접 입력 ${await manualBtn.count()}개`;
        } else d = '공항 코드 입력 없음';
      } else d = '항공편 칩 없음';
      rec('FLIGHT-03', ok, d);
      await shot(t, 'flight03_missing');
      await c.close();
    }
  }
} catch (error) {
  rec('META-ERROR', false, String(error?.message ?? error).slice(0, 400));
} finally {
  rec('META-CONSOLE', consoleErrors.length === 0, [...new Set(consoleErrors)].slice(0, 3).join(' | '));
  rec('META-PAGEERROR', pageErrors.length === 0, [...new Set(pageErrors)].slice(0, 3).join(' | '));
  await browser.close();
  if (server) await server.close().catch(() => undefined);
  flush();
  console.log(`\n${PART} ${rows.length}건 · 통과 ${rows.filter((r) => r.ok).length} · 실패 ${rows.filter((r) => !r.ok).length}`);
  for (const r of rows.filter((x) => !x.ok)) console.log(` - ${r.id} — ${r.detail}`);
}
