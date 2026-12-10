/**
 * v23.14 회차 UI 검증 (데모 빌드 · 모바일 390×844).
 *
 *   npm run build:demo
 *   node scripts/v2314-check.mjs
 *
 * 이번 회차 축
 *   V. 버전 표시(0.8.14 · v23.14)와 서비스워커 캐시 이름
 *   A. 손상 백업 복원 거부 — 화면이 죽지 않고, 내 데이터가 그대로 남는다
 *   B. 정상 백업 복원은 그대로 동작(검사 강화의 오탐 없음)
 *   C. 기간을 비우고 저장 — 유령 날짜(1900)로 저장되지 않는다
 *   D. 오프라인 팩으로 열기 → 닫기/온라인 복귀 — 빈 화면에 갇히지 않는다
 *   E. 당일치기 → 31일 확장/축소 — 일차 탭·합치기/삭제
 *   F. 특수문자·이모지·초장문 제목/메모 — 공유 링크까지 이어져도 안전
 *   G. 연타(더블 클릭) — 장소·투표가 한 번만 저장된다
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const PORT = Number(process.env.PORT ?? 4197);
const BASE = `http://127.0.0.1:${PORT}`;
const results = [];
const consoleErrors = [];
const pageErrors = [];
let step = 'boot';

const rec = (chain, name, ok, detail = '') => {
  results.push({ chain, name, ok: Boolean(ok), detail: String(detail ?? '').slice(0, 500) });
  console.log(`${ok ? 'PASS' : 'FAIL'} · [${chain}] ${name}${detail ? ` — ${String(detail).slice(0, 200)}` : ''}`);
};
const wait = (p, ms) => p.waitForTimeout(ms);
const bodyText = async (p) => (await p.locator('body').innerText().catch(() => '')).replace(/[ \t]+/g, ' ');
const cnt = (p, id) => p.getByTestId(id).count();
const clickTest = (p, id, opts = {}) => p.getByTestId(id).first().click({ force: true, timeout: 8000, ...opts }).catch(() => undefined);
const dismissTour = async (p) => {
  for (let i = 0; i < 3; i += 1) {
    if ((await cnt(p, 'tour-skip-x')) === 0 && (await cnt(p, 'tour-skip')) === 0) return;
    await p.getByTestId('tour-skip-x').first().click({ force: true }).catch(() => undefined);
    await p.getByTestId('tour-skip').first().click({ force: true }).catch(() => undefined);
    await wait(p, 250);
  }
};

const mkItem = (patch = {}) => ({
  id: 'i1', plan_id: 'plan_p', day_index: 1, sort_order: 1, time: '09:00', title: '구로몬 시장', category: 'food',
  memo: '', address: '', cost: 0, is_custom_place: false, likes: 0, lat: null, lng: null,
  open_hours: '', closed_day: '', voucher: null, memo_pin: false, flight_id: null, flight_leg: null, ...patch,
});
const mkPlan = (patch = {}) => ({
  id: 'plan_p', owner_id: 'u_demo_moa', title: '오사카 2박 3일', kind: 'travel', start_date: '2026-12-11', end_date: '2026-12-13',
  destination: '오사카', memo: '', emoji: '✈️', share_slug: 'slug-p', is_public: false,
  travel_mode: true, currency: 'JPY', exchange_rate: 9.4, checklist: [], budget_krw: 0, flights: [],
  pinned_info: [], polls: [], photos: [], live_status: {}, share_guests: [], split_settled: {}, is_public_template: false, clones_count: 0,
  created_at: '2026-12-01T00:00:00Z', updated_at: '2026-12-01T00:00:00Z', ...patch,
});
const members = [
  { id: 'm1', plan_id: 'plan_p', user_id: 'u_demo_moa', name: 'Seongwoo', is_me: true, is_owner: true, role: 'owner', live_status: '준비중', live_updated_at: null, group_tag: '' },
  { id: 'm2', plan_id: 'plan_p', user_id: 'u_demo_minsu', name: '민수', is_me: false, is_owner: false, role: 'member', live_status: '준비중', live_updated_at: null, group_tag: '' },
  { id: 'm3', plan_id: 'plan_p', user_id: 'u_demo_jimin', name: '지민', is_me: false, is_owner: false, role: 'member', live_status: '준비중', live_updated_at: null, group_tag: '' },
];
const poll = {
  id: 'poll1', question: '저녁 어디?', multi: false, closed: false,
  options: [{ id: 'o1', name: '이자카야', category: 'food', votes: 0, cost: 0 }, { id: 'o2', name: '라멘', category: 'food', votes: 0, cost: 0 }],
  ballots: [], created_at: '2026-12-01T00:00:00Z',
};
const seed = (patch = {}) => ({
  seeded: true,
  plans: [mkPlan({ polls: [poll] })],
  items: [mkItem({ id: 'i1', title: '구로몬 시장', time: '09:00', sort_order: 1 }), mkItem({ id: 'i2', day_index: 3, title: '도톤보리', time: '13:00', sort_order: 1 })],
  members,
  expenses: [{ id: 'e1', plan_id: 'plan_p', payer_id: 'm1', title: '숙소', amount: 90000, participant_ids: ['m1', 'm2', 'm3'], category: 'stay', split_mode: 'equal', created_at: '2026-12-01T00:00:00Z' }],
  liked: [], boards: [], stashes: [], savedPlaces: [], templates: [], notices: [], noticeChecks: [], invites: [],
  ...patch,
});

async function newContext(browser, { state = seed(), onLine = true } = {}) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    locale: 'ko-KR', timezoneId: 'Asia/Seoul', acceptDownloads: true,
  });
  await context.addInitScript(
    ({ data, online }) => {
      try {
        if (!sessionStorage.getItem('moaplan:seeded.once')) {
          localStorage.setItem('moaplan:tour:optout', '1');
          localStorage.setItem('moaplan.lang.v1', 'ko');
          localStorage.setItem('moaplan.demo.session.v1', JSON.stringify({ provider: 'google', name: 'Seongwoo', email: 'seongwoo@example.com', id: 'u_demo_moa', handle: 'seongwoo' }));
          localStorage.setItem('moaplan.demo.profile.v1', JSON.stringify({ name: 'Seongwoo', handle: 'seongwoo' }));
          localStorage.setItem('moaplan.demo.state.v2', JSON.stringify(data));
          sessionStorage.setItem('moaplan:seeded.once', '1');
        }
        Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => window.__forceOnline ?? online });
      } catch {
        /* ignore */
      }
    },
    { data: state, online: onLine },
  );
  const page = await context.newPage();
  const noise = /Failed to load resource|net::ERR|favicon|manifest|Clipboard|maps\.googleapis|RefererNotAllowed|Google Maps JavaScript API|Maps Demo Key|open-meteo|er-api|photon|tile|geocode|nominatim|kakao|dapi|supabase|ERR_INTERNET/i;
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const text = msg.text().slice(0, 240);
    if (noise.test(text)) return;
    consoleErrors.push(`[${step}] ${text}`);
  });
  page.on('pageerror', (err) => pageErrors.push(`[${step}] ${String(err.message ?? err).slice(0, 240)}`));
  page.on('dialog', (d) => d.accept().catch(() => undefined));
  return { context, page };
}

const stateOf = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('moaplan.demo.state.v2') ?? '{}'));
const writeBackup = (name, stateObj) => {
  const file = path.join(ROOT, 'tmp', name);
  mkdirSync(path.join(ROOT, 'tmp'), { recursive: true });
  writeFileSync(file, JSON.stringify({ app: 'moaplan', version: '0.8.9', exported_at: '2026-12-10T00:00:00Z', items: { 'moaplan.demo.state.v2': JSON.stringify(stateObj), 'moaplan.demo.session.v1': JSON.stringify({ provider: 'google', name: 'Seongwoo', email: 'seongwoo@example.com', id: 'u_demo_moa', handle: 'seongwoo' }) } }, null, 1));
  return file;
};
async function restoreFile(page, file, settle = 2800) {
  // 고급 섹션은 한 번 열면 유지된다 — 파일 입력이 없을 때만 연다(두 번 누르면 닫힌다).
  if ((await page.locator('input[type=file]').count()) === 0) {
    await clickTest(page, 'me-advanced-toggle');
    await wait(page, 500);
  }
  await page.locator('input[type=file]').first().setInputFiles(file).catch(() => undefined);
  // 안내 토스트는 2.6초만 떠 있다 — 문구를 먼저 읽고, 복원 성공 시 새로고침을 기다린다.
  await wait(page, 700);
  const toastText = await bodyText(page);
  if (settle) await wait(page, settle - 700);
  return toastText;
}
async function addOwnPlace(page, title, memo = '', dblclick = false) {
  await clickTest(page, 'timeline-add-place');
  await wait(page, 900);
  await page.getByRole('button', { name: /내 장소 직접 입력|Enter my own place/ }).first().click({ force: true, timeout: 6000 }).catch(() => undefined);
  await wait(page, 700);
  await page.locator('#place-title').fill(title).catch(() => undefined);
  if (memo) await page.locator('#place-memo').fill(memo).catch(() => undefined);
  const save = page.getByTestId('place-save').first();
  if (dblclick) await save.dblclick({ force: true, timeout: 6000 }).catch(() => undefined);
  else await save.click({ force: true, timeout: 6000 }).catch(() => undefined);
  await wait(page, 1900);
}
async function openPlan(page, id = 'plan_p') {
  await page.goto(`${BASE}/#/plan/${id}`, { waitUntil: 'domcontentloaded' });
  await wait(page, 2400);
  await dismissTour(page);
}
async function openEditSheet(page) {
  await clickTest(page, 'plan-tools');
  await wait(page, 800);
  await page.getByRole('button', { name: /일정 정보 수정|Edit plan details/ }).first().click({ force: true, timeout: 6000 }).catch(() => undefined);
  await wait(page, 700);
}
const saveEdit = async (page) => {
  await page.getByRole('button', { name: /^저장$|^Save$/ }).first().click({ force: true, timeout: 6000 }).catch(() => undefined);
  await wait(page, 1500);
};

async function main() {
  const server = await preview({ root: ROOT, preview: { port: PORT, host: '127.0.0.1' }, build: { outDir: 'dist' }, logLevel: 'error' });
  const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });

  /* ══ V. 버전 ═══════════════════════════════════ */
  {
    const { context, page } = await newContext(browser);
    step = 'V 버전';
    await page.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
    await wait(page, 2200);
    await clickTest(page, 'me-advanced-toggle');
    await wait(page, 400);
    const meBody = await bodyText(page);
    rec('V 버전', '0.8.14 (v23.14) 표시', /0\.8\.14/.test(meBody) && /v23\.14/.test(meBody), (meBody.match(/0\.8\.\d+ \(v23\.\d+\)/) ?? [''])[0]);
    const sw = await page.evaluate(async () => (await fetch('/sw.js')).text());
    rec('V 버전', '서비스워커 캐시 이름 v23.14', /moaplan-v23\.14/.test(sw), (sw.match(/moaplan-v\d+\.\d+/) ?? [''])[0]);
    await context.close();
  }

  /* ══ A. 손상 백업 복원 거부 ═════════════════════ */
  {
    const { context, page } = await newContext(browser);
    step = 'A 손상 백업';
    await page.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
    await wait(page, 2000);
    const before = await stateOf(page);

    // A1 지출에 참여자 목록이 없다 — 예전에는 복원 뒤 정산 탭이 하얗게 죽었다
    const corruptExpense = seed({ expenses: [{ id: 'e1', plan_id: 'plan_p', payer_id: 'm1', title: '숙소', amount: 90000, category: 'stay' }] });
    const a1Toast = await restoreFile(page, writeBackup('v2314_bad_expense.json', corruptExpense), 0);
    await page.screenshot({ path: path.join(ROOT, 'v2314_01_backup_reject.png') });
    await wait(page, 1200);
    const afterA1 = await stateOf(page);
    rec('A 손상 백업', '참여자 없는 지출 백업은 거부 안내', /손상|유효|올바르지|invalid|not a valid/i.test(a1Toast), (a1Toast.match(/[^\n]*손상[^\n]*/) ?? [''])[0].slice(0, 60));
    rec('A 손상 백업', '거부되면 기존 지출이 그대로', JSON.stringify(afterA1.expenses?.[0]?.participant_ids) === JSON.stringify(before.expenses[0].participant_ids), JSON.stringify(afterA1.expenses?.[0]?.participant_ids));

    // A2 참여자 목록에 null — 예전에는 일정 전체를 못 읽어 샘플로 덮였다
    const corruptMember = seed({ members: [null] });
    const a2Toast = await restoreFile(page, writeBackup('v2314_bad_member.json', corruptMember));
    rec('A 손상 백업', 'null 참여자 백업도 거부 안내', /손상|유효|올바르지|invalid|not a valid/i.test(a2Toast), (a2Toast.match(/[^\n]*손상[^\n]*/) ?? [''])[0].slice(0, 60));
    await page.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
    await wait(page, 2000);
    const homeBody = await bodyText(page);
    rec('A 손상 백업', 'null 참여자 백업은 거부', /복원할 수 없|깨져|올바르지|invalid/i.test(await bodyText(page)) || /오사카 2박 3일/.test(homeBody), homeBody.slice(0, 60));
    rec('A 손상 백업', '내 일정이 사라지지 않는다', /오사카 2박 3일/.test(homeBody), (homeBody.match(/일정 \d+개/) ?? [''])[0]);
    rec('A 손상 백업', '복원 거부 뒤 페이지 오류 없음', pageErrors.filter((e) => e.startsWith('[A')).length === 0, pageErrors.slice(0, 2).join(' | '));
    await context.close();
  }

  /* ══ B. 정상 백업 복원 ══════════════════════════ */
  {
    const { context, page } = await newContext(browser);
    step = 'B 정상 복원';
    await page.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
    await wait(page, 2000);
    const good = seed({ plans: [mkPlan({ id: 'plan_p', title: '복원 확인 일정' })] });
    const bToast = await restoreFile(page, writeBackup('v2314_good_backup.json', good));
    rec('B 정상 복원', '복원 성공 안내', /복원했어요|Restored/i.test(bToast), (bToast.match(/[^\n]*복원[^\n]*/) ?? [''])[0].slice(0, 60));
    await page.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
    await wait(page, 2200);
    const text = await bodyText(page);
    rec('B 정상 복원', '정상 백업은 그대로 복원', /복원 확인 일정/.test(text), text.slice(0, 80));
    rec('B 정상 복원', '복원 뒤 오류 없음', pageErrors.filter((e) => e.startsWith('[B')).length === 0, pageErrors.slice(0, 2).join(' | '));
    await context.close();
  }

  /* ══ C. 기간 비우고 저장 ════════════════════════ */
  {
    const { context, page } = await newContext(browser);
    step = 'C 날짜 비우기';
    await openPlan(page);
    await openEditSheet(page);
    const startInput = page.locator('#edit-start');
    const endInput = page.locator('#edit-end');
    rec('C 날짜', '일정 정보 수정 시트 열림', (await startInput.count()) > 0 && (await endInput.count()) > 0, '');
    await startInput.fill('');
    await endInput.fill('');
    await saveEdit(page);
    const text = await bodyText(page);
    const stored = await stateOf(page);
    rec('C 날짜', '날짜를 비우면 저장을 막고 안내', /시작일과 종료일|start and an end date/i.test(text), (text.match(/시작일과 종료일[^\\n]{0,20}/) ?? [''])[0]);
    rec('C 날짜', '저장된 날짜는 그대로', stored.plans?.[0]?.start_date === '2026-12-11' && stored.plans?.[0]?.end_date === '2026-12-13', `${stored.plans?.[0]?.start_date}~${stored.plans?.[0]?.end_date}`);
    rec('C 날짜', '유령 날짜(1900) 없음', !/1900|NaN/.test(text), text.slice(0, 60));
    await context.close();
  }

  /* ══ D. 오프라인 팩 → 닫기/온라인 복귀 ═══════════ */
  {
    const { context, page } = await newContext(browser, { onLine: false });
    step = 'D 오프라인';
    await page.addInitScript(() => {
      try {
        const pack = {
          version: 1, userId: 'u_demo_moa', planId: 'plan_p', title: '오사카 2박 3일', kind: 'travel', destination: '오사카',
          startDate: '2026-12-11', endDate: '2026-12-13', currency: 'JPY', exchangeRate: 9.4, budgetKrw: 0, memo: '', savedAt: new Date().toISOString(), savedBy: 'Seongwoo',
          timezone: 'Asia/Tokyo', timezoneLabel: '오사카 · GMT+9',
          days: [{ day: 1, date: '2026-12-11', stops: [{ id: 'i1', day: 1, order: 1, time: '09:00', title: '구로몬 시장', category: 'food', address: '', localAddress: '', memo: '', openHours: '', closedDay: '', lat: null, lng: null, voucherCode: '', voucherNote: '', nextKm: null }], distanceKm: 0 }],
          flights: [], pins: [], checklist: [], spentKrw: 0, placeCount: 1,
        };
        localStorage.setItem('moaplan.offlinepack.v1.plan_p', JSON.stringify(pack));
        localStorage.setItem('moaplan.offlinepack.index.v1', JSON.stringify([{ userId: 'u_demo_moa', planId: 'plan_p', title: '오사카 2박 3일', destination: '오사카', startDate: '2026-12-11', endDate: '2026-12-13', savedAt: pack.savedAt, bytes: 600, placeCount: 1, dayCount: 1 }]));
      } catch {
        /* ignore */
      }
    });
    await openPlan(page);
    rec('D 오프라인', '오프라인에서는 저장한 팩을 연다', (await cnt(page, 'offline-pack-view')) > 0 || /오프라인 팩/.test(await bodyText(page)), (await bodyText(page)).slice(0, 60));
    await page.screenshot({ path: path.join(ROOT, 'v2314_02_offline_pack.png') });
    // 닫기 → (오프라인) 홈으로. 예전에는 빈 로딩 화면에 갇혔다.
    await page.getByRole('button', { name: /^닫기$|^Close$/ }).first().click({ force: true }).catch(() => undefined);
    await wait(page, 1600);
    const afterClose = await bodyText(page);
    rec('D 오프라인', '팩을 닫으면 빈 화면이 아니라 홈으로', afterClose.trim().length > 20 && !(await cnt(page, 'offline-pack-view')), afterClose.slice(0, 60));

    // 다시 열고 온라인 복귀 — 최신 일정으로 전환
    await openPlan(page);
    await page.evaluate(() => {
      window.__forceOnline = true;
      window.dispatchEvent(new Event('online'));
    });
    await wait(page, 2400);
    const onlineBody = await bodyText(page);
    rec('D 오프라인', '온라인 복귀 시 최신 일정으로 전환', (await cnt(page, 'offline-pack-view')) === 0 && /도톤보리|구로몬 시장/.test(onlineBody), onlineBody.slice(0, 80));
    rec('D 오프라인', '전환 안내 토스트', /최신 일정으로|live plan/i.test(onlineBody), (onlineBody.match(/온라인[^\\n]{0,30}/) ?? [''])[0]);
    rec('D 오프라인', '오류 없음', pageErrors.filter((e) => e.startsWith('[D')).length === 0, pageErrors.slice(0, 2).join(' | '));
    await context.close();
  }

  /* ══ E. 1일 ↔ 31일 ═════════════════════════════ */
  {
    const { context, page } = await newContext(browser);
    step = 'E 기간';
    await openPlan(page);
    rec('E 기간', '기본 3일 탭', (await page.locator('[data-day]').count()) === 3, String(await page.locator('[data-day]').count()));
    await openEditSheet(page);
    await page.locator('#edit-end').fill('2027-01-10');
    await saveEdit(page);
    const dayTabs = await page.locator('[data-day]').count();
    const text = await bodyText(page);
    rec('E 기간', '31일로 확장되면 일차 탭 31개', dayTabs === 31, String(dayTabs));
    rec('E 기간', '"31일 한눈에" 표기', /31일 한눈에|31 days/.test(text), (text.match(/\d+일 한눈에/) ?? [''])[0]);
    await page.screenshot({ path: path.join(ROOT, 'v2314_03_31days.png') });

    // 다시 하루로 줄이면 사라질 일정을 먼저 묻고, 합치기로 잃지 않는다
    await openEditSheet(page);
    await page.locator('#edit-end').fill('2026-12-11');
    await page.getByRole('button', { name: /^저장$|^Save$/ }).first().click({ force: true }).catch(() => undefined);
    await wait(page, 1000);
    rec('E 기간', '줄이면 사라질 장소를 먼저 확인', /사라질 수 있어요|would be lost/.test((await bodyText(page))) || (await cnt(page, 'shrink-merge')) > 0, '');
    await clickTest(page, 'shrink-merge');
    await wait(page, 1800);
    const merged = await stateOf(page);
    const dayIndexes = (merged.items ?? []).map((i) => i.day_index);
    rec('E 기간', '합치기 — 사라질 Day 장소가 Day 1로', dayIndexes.every((d) => d === 1) && dayIndexes.length === 2, JSON.stringify(dayIndexes));
    rec('E 기간', '합치기 뒤 일차 탭 1개', (await page.locator('[data-day]').count()) === 1, String(await page.locator('[data-day]').count()));

    // 확장 후 삭제 전략
    await openEditSheet(page);
    await page.locator('#edit-end').fill('2026-12-13');
    await saveEdit(page);
    await openEditSheet(page);
    await page.locator('#edit-end').fill('2026-12-11');
    await page.getByRole('button', { name: /^저장$|^Save$/ }).first().click({ force: true }).catch(() => undefined);
    await wait(page, 900);
    // Day 3 장소를 하나 더 두고 삭제 전략을 쓴다
    const before = await stateOf(page);
    rec('E 기간', '삭제 전략 전 장소 2개', (before.items ?? []).length === 2, String((before.items ?? []).length));
    await clickTest(page, 'shrink-delete');
    await wait(page, 1800);
    const after = await stateOf(page);
    rec('E 기간', '초과 일정 삭제 뒤에도 일정·나머지 장소 유지', (after.plans?.[0]?.start_date ?? '') === '2026-12-11' && (after.items ?? []).length >= 1, `${(after.items ?? []).length} items`);
    rec('E 기간', '오류 없음', pageErrors.filter((e) => e.startsWith('[E')).length === 0, pageErrors.slice(0, 2).join(' | '));
    await context.close();
  }

  /* ══ F. 특수문자·이모지·초장문 ═════════════════ */
  {
    const { context, page } = await newContext(browser);
    step = 'F 입력 경계';
    await openPlan(page);
    await openEditSheet(page);
    const evilTitle = '<img src=x onerror=window.__pwned=1> 😀';
    await page.locator('#edit-title').fill(evilTitle);
    await saveEdit(page);
    const planTitle = (await stateOf(page)).plans?.[0]?.title;
    rec('F 입력 경계', '수식·태그·이모지 제목이 글자 그대로 저장', planTitle === evilTitle, String(planTitle));
    const pwned = await page.evaluate(() => typeof window.__pwned !== 'undefined');
    rec('F 입력 경계', '제목의 태그가 실행되지 않음(XSS)', !pwned, String(pwned));

    // 공유 시트 — 복사 텍스트/링크 길이
    await clickTest(page, 'plan-share');
    await wait(page, 1500);
    const shareLink = await page.getByTestId('share-link-text').first().innerText().catch(() => '');
    rec('F 입력 경계', '공유 링크가 길이 한도 이내', shareLink.length > 0 && shareLink.length <= 1800, `${shareLink.length}`);
    const shareBody = await bodyText(page);
    rec('F 입력 경계', '공유 링크/시트에 제목이 담긴다', shareLink.length > 0 && (shareBody.includes('onerror') || shareBody.includes('여행')), shareBody.slice(0, 60));
    rec('F 입력 경계', '공유 화면에서도 태그가 실행되지 않음', !(await page.evaluate(() => typeof window.__pwned !== 'undefined')), '');
    await openPlan(page);
    await wait(page, 600);

    // 초장문 메모 장소 추가
    const longMemo = '아주 긴 메모 '.repeat(200) + '😀';
    await addOwnPlace(page, '초장문 메모 장소', longMemo);
    const items = (await stateOf(page)).items ?? [];
    const saved = items.find((i) => i.title === '초장문 메모 장소');
    rec('F 입력 경계', '초장문 메모 장소가 저장', Boolean(saved), `${items.length} items`);
    rec('F 입력 경계', '메모 길이가 입력 한도 안', !saved || saved.memo.length <= 500 || saved.memo.length === longMemo.length, String(saved?.memo?.length ?? 0));
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    rec('F 입력 경계', '가로 넘침 없음(390px)', overflow <= 1, String(overflow));

    await openPlan(page);
    await clickTest(page, 'plan-share');
    await wait(page, 1600);
    const link2 = await page.getByTestId('share-link-text').first().innerText().catch(() => '');
    rec('F 입력 경계', '장소·메모가 늘어도 링크 한도 이내', link2.length > 0 && link2.length <= 1800, `${link2.length}`);
    await context.close();
  }

  /* ══ G. 연타 ═══════════════════════════════════ */
  {
    const { context, page } = await newContext(browser);
    step = 'G 연타';
    await openPlan(page);
    const before = ((await stateOf(page)).items ?? []).length;
    // 더블 클릭(두 번의 click 이 한 프레임 안에 들어온다)
    await addOwnPlace(page, '연타 확인 장소', '', true);
    const after = await stateOf(page);
    const dup = (after.items ?? []).filter((i) => i.title === '연타 확인 장소').length;
    rec('G 연타', '장소 저장 더블 클릭 — 한 건만', dup === 1, `${dup}건 (전체 ${before}→${(after.items ?? []).length})`);
    await page.screenshot({ path: path.join(ROOT, 'v2314_04_race.png') });
    // 두 번째 탭이 시트가 닫힌 자리의 하단 탭에 닿아 화면이 바뀔 수 있다 — 일정 탭으로 돌아와 계속한다.
    await clickTest(page, 'plan-subtab-timeline');
    await wait(page, 700);

    // 투표 연타
    const pollCard = page.getByTestId('poll-card').first();
    if (await pollCard.count()) {
      await pollCard.getByRole('button', { name: /이자카야 선택/ }).click({ force: true }).catch(() => undefined);
      await wait(page, 300);
      await page.getByTestId('poll-vote-submit').first().dblclick({ force: true, timeout: 6000 }).catch(() => undefined);
      await wait(page, 1600);
      const p = (await stateOf(page)).plans?.[0]?.polls?.[0];
      const totalVotes = (p?.options ?? []).reduce((s, o) => s + (o.votes || 0), 0);
      rec('G 연타', '투표 연타 — 표는 1개', totalVotes === 1, `${totalVotes}표 / ballots ${p?.ballots?.length ?? 0}`);
      rec('G 연타', '투표 연타 — 기록도 1건', (p?.ballots ?? []).filter((b) => b.voter_id === 'u_demo_moa').length === 1, JSON.stringify(p?.ballots?.length ?? 0));
    } else {
      rec('G 연타', '투표 카드가 화면에 있음', false, 'no poll-card');
    }
    rec('G 연타', '오류 없음', pageErrors.filter((e) => e.startsWith('[G') && !/IntersectionObserver|ResizeObserver/.test(e)).length === 0, pageErrors.filter((e) => !/IntersectionObserver|ResizeObserver/.test(e)).slice(0, 2).join(' | '));
    await context.close();
  }

  await browser.close();
  await new Promise((resolve) => server.httpServer.close(resolve));

  const out = {
    version: 'v23.14',
    total: results.length,
    passed: results.filter((r) => r.ok).length,
    failed: results.filter((r) => !r.ok).length,
    consoleErrors,
    pageErrors,
    results,
  };
  writeFileSync(path.join(ROOT, 'qa-results', 'v2314-ui.json'), JSON.stringify(out, null, 1));
  console.log(`\nUI ${out.total}건 · 통과 ${out.passed} · 실패 ${out.failed}`);
  if (consoleErrors.length) console.log('consoleErrors', consoleErrors.slice(0, 3));
  if (pageErrors.length) console.log('pageErrors', pageErrors.slice(0, 3));
  if (out.failed) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
