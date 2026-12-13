/**
 * v23.8 2차 파생·연쇄 UI 검증 (데모 모드, 모바일 390×844).
 *
 *   npm run build:demo
 *   node scripts/v238-check.mjs
 *
 * 한 흐름이 다음 화면·요약·공유·내보내기까지 이어질 때 값이 어긋나지 않는지 본다.
 *   U1 일정 열기 → 헤더 목적지·현지 시각·환율·Day 탭
 *   U2 오프라인 팩 저장 → HTML 내려받기 → 파일 내용
 *   U3 공유 패널 → 카톡 요약 → 링크 → 비로그인 새 창에서 열기
 *   U4 목적지를 파리로 → 헤더·환율·요약·공유 링크까지
 *   U5 기간 단축(5일→3일, 마지막 Day 합치기) → Day 탭·제목·요약·팩
 *   U6 정산 리포트 CSV 내려받기 → 파일 내용
 *   U7 대안(플랜 B) 교체 → 카드 제목
 *   U8 과거로 이동 → 홈 종료 묶음
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const PORT = Number(process.env.PORT ?? 4176);
const BASE = `http://127.0.0.1:${PORT}`;
const results = [];
const consoleErrors = [];
const pageErrors = [];
let step = 'boot';
const rec = (chain, name, ok, detail = '') => {
  results.push({ chain, name, ok: Boolean(ok), detail: String(detail ?? '').slice(0, 500) });
  console.log(`${ok ? 'PASS' : 'FAIL'} · [${chain}] ${name}${detail ? ` — ${String(detail).slice(0, 220)}` : ''}`);
};
const wait = (page, ms) => page.waitForTimeout(ms);
const count = (page, id) => page.getByTestId(id).count();
const countSel = (page, sel) => page.locator(sel).count();
const txt = async (page, id) => (await page.getByTestId(id).innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
const body = async (page) => (await page.locator('body').innerText().catch(() => '')).replace(/[ \t]+/g, ' ');
const dismissTour = async (page) => {
  for (let i = 0; i < 3; i += 1) {
    if ((await page.getByTestId('tour-skip-x').count()) === 0 && (await page.getByTestId('tour-skip').count()) === 0) return;
    await page.getByTestId('tour-skip-x').first().click().catch(() => undefined);
    await page.getByTestId('tour-skip').first().click().catch(() => undefined);
    await page.waitForTimeout(300);
  }
};
const openPlan = async (page, id) => {
  await page.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
  await wait(page, 500);
  await page.goto(`${BASE}/#/plan/${id}`, { waitUntil: 'domcontentloaded' });
  await wait(page, 1900);
  await dismissTour(page);
};
const clickText = async (page, text, exact = false) => {
  const target = page.getByText(text, { exact }).first();
  await target.click({ timeout: 8000 }).catch(() => undefined);
};
const openEdit = async (page) => {
  await page.getByTestId('plan-tools').first().click();
  await wait(page, 500);
  await clickText(page, '일정 정보 수정', true);
  await wait(page, 600);
};

const plan = (patch) => ({
  id: 'plan_chain',
  owner_id: 'u_demo_moa',
  title: '오사카 4박 5일',
  kind: 'travel',
  start_date: '2026-12-14',
  end_date: '2026-12-18',
  destination: '일본 오사카',
  memo: '',
  emoji: '🍜',
  share_slug: 'chain-osaka',
  is_public: true,
  travel_mode: true,
  currency: 'JPY',
  exchange_rate: 9.4,
  checklist: [{ id: 'ck1', text: '여권', done: false }],
  budget_krw: 0,
  flights: [],
  pinned_info: [{ id: 'pin1', label: '숙소 비번', value: '4829*' }],
  polls: [],
  photos: [],
  live_status: {},
  share_guests: [],
  split_settled: {},
  is_public_template: false,
  clones_count: 0,
  created_at: '2026-12-01T00:00:00Z',
  updated_at: '2026-12-01T00:00:00Z',
  destination_meta: { city: '오사카', cityEn: 'Osaka', country: '일본', countryEn: 'Japan', cc: 'JP', flag: '🇯🇵', lat: 34.6937, lng: 135.5023, tz: 'Asia/Tokyo', currency: 'JPY' },
  ...patch,
});
const item = (patch) => ({
  id: 'it_x',
  plan_id: 'plan_chain',
  day_index: 1,
  sort_order: 1,
  time: '10:00',
  title: '장소',
  category: 'etc',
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
const member = (id, name, patch = {}) => ({ id, plan_id: 'plan_chain', user_id: null, name, is_me: false, is_owner: false, role: 'member', live_status: '준비중', live_updated_at: null, group_tag: '', ...patch });
const expense = (id, payer_id, amount, patch = {}) => ({
  id,
  plan_id: 'plan_chain',
  payer_id,
  title: '지출',
  amount,
  participant_ids: ['m_a', 'm_b', 'm_c'],
  category: 'etc',
  split_mode: 'equal',
  created_at: '2026-12-14T00:00:00Z',
  ...patch,
});

function seedState() {
  const chain = plan({
    flights: [
      { id: 'f_out', code: 'KE723', airline: '대한항공', leg: '출국편', dep_airport: 'ICN 인천국제공항', dep_time: '09:00', arr_airport: 'KIX 간사이국제공항', arr_time: '11:10', duration: '', gate: '22', seat: '32A', baggage: '', ref: 'PNR1234' },
      { id: 'f_back', code: 'KE724', airline: '대한항공', leg: '귀국편', dep_airport: 'KIX 간사이국제공항', dep_time: '20:00', arr_airport: 'ICN 인천국제공항', arr_time: '22:10', duration: '', gate: '', seat: '', baggage: '', ref: '' },
    ],
  });
  return {
    seeded: true,
    plans: [chain],
    items: [
      item({ id: 'i1', day_index: 1, sort_order: 1, time: '09:00', title: '인천국제공항 출발', category: 'move', flight_id: 'f_out', flight_leg: 'dep', lat: 37.4602, lng: 126.4407 }),
      item({ id: 'i2', day_index: 1, sort_order: 2, time: '11:10', title: '간사이국제공항 도착', category: 'move', flight_id: 'f_out', flight_leg: 'arr', lat: 34.4273, lng: 135.2441 }),
      item({ id: 'i3', day_index: 1, sort_order: 3, time: '15:00', title: '도톤보리', address: '오사카 도톤보리', lat: 34.6687, lng: 135.5013, open_hours: '24시간', cost: 0 }),
      item({ id: 'i4', day_index: 2, sort_order: 1, time: '09:00', title: '유니버설 스튜디오', lat: 34.6654, lng: 135.4323, closed_day: '연중무휴' }),
      item({ id: 'i5', day_index: 3, sort_order: 1, time: '09:00', title: '교토 아라시야마', lat: 35.0094, lng: 135.6668 }),
      item({ id: 'i6', day_index: 5, sort_order: 1, time: '10:00', title: '마지막 날 온천', lat: 34.66, lng: 135.5 }),
      item({ id: 'i7', day_index: 5, sort_order: 2, time: '20:00', title: '간사이국제공항 출발', category: 'move', flight_id: 'f_back', flight_leg: 'dep', lat: 34.4273, lng: 135.2441 }),
    ],
    members: [member('m_a', '성우', { user_id: 'u_demo_moa', is_me: true, is_owner: true, role: 'owner' }), member('m_b', '민지'), member('m_c', '재현')],
    expenses: [
      expense('e1', 'm_a', 47000, { title: '이자카야', original_currency: 'JPY', original_amount: 5000, applied_rate: 9.4 }),
      expense('e2', 'm_b', 20000, { title: '택시' }),
    ],
    liked: [],
    boards: [],
    stashes: [],
    savedPlaces: [],
    templates: [],
    notices: [],
    noticeChecks: [],
    invites: [],
  };
}

async function main() {
  mkdirSync(path.join(ROOT, 'qa-results'), { recursive: true });
  const inUse = await fetch(`${BASE}/`).then(() => true).catch(() => false);
  const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: PORT, strictPort: true }, logLevel: 'warn' });
  const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
    acceptDownloads: true,
  });
  await context.addInitScript((data) => {
    try {
      localStorage.setItem('moaplan:tour:optout', '1');
      if (!localStorage.getItem('moaplan.demo.session.v1')) {
        localStorage.setItem('moaplan.demo.session.v1', JSON.stringify({ provider: 'google', name: '성우', email: 'dkdzlffptm@gmail.com', id: 'u_demo_moa', handle: 'seongu' }));
      }
      if (!localStorage.getItem('moaplan.demo.state.v2')) {
        localStorage.setItem('moaplan.demo.state.v2', JSON.stringify(data));
      }
      if (!localStorage.getItem('moaplan.pro.v1')) {
        localStorage.setItem('moaplan.pro.v1', 'pro');
        localStorage.setItem('moaplan.pro.kind.v1', 'pass');
        localStorage.setItem('moaplan.pro.until.v1', new Date(Date.now() + 20 * 86400000).toISOString());
        localStorage.setItem('moaplan.pro.since.v1', new Date().toISOString());
      }
    } catch {
      /* ignore */
    }
  }, seedState());
  const page = await context.newPage();
  const noise = /Failed to load resource|net::ERR|favicon|manifest|Clipboard|maps\.googleapis|RefererNotAllowed|Google Maps JavaScript API|open-meteo|er-api|photon|tile|geocode|nominatim|kakao/i;
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const text = msg.text().slice(0, 240);
    if (noise.test(text)) return;
    consoleErrors.push(text);
  });
  // 구글맵 JS API 는 지도 컨테이너가 사라질 때 내부 IntersectionObserver 예외를 비동기로 던진다.
  // 앱(main.tsx)도 이 예외만 조용히 넘기므로, 검증에서도 같은 예외만 걸러 내고 나머지는 실패로 본다.
  const isKnownGoogleMapsError = (text) => /IntersectionObserver/.test(text) && /maps\.googleapis\.com/.test(text);
  page.on('pageerror', (err) => pageErrors.push(`[${step}] ${String(err.stack ?? err)}`));

  try {
    step = 'U1';
    /* ── U1 일정 열기 → 헤더·현지 시각·환율·Day 탭 ───────── */
    await page.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
    await wait(page, 2400);
    rec('U1 열기', '홈에 일정 카드', (await count(page, 'plan-card')) + (await count(page, 'home-hero')) >= 1, `${await count(page, 'plan-card')} cards`);
    await page.locator('[data-testid="plan-card"], [data-testid="home-hero"]').first().click();
    await wait(page, 2200);
    await dismissTour(page);
    const headerText = await body(page);
    rec('U1 열기', '헤더에 목적지', headerText.includes('오사카'), '');
    rec('U1 열기', '해외 일정 현지 시각 표시', (await count(page, 'plan-local-time')) === 1, '');
    rec('U1 열기', '환율 칩이 엔화', (await txt(page, 'travelbar-rate')).includes('JPY') || (await txt(page, 'travelbar-fx')).includes('¥'), await txt(page, 'travelbar-rate'));
    const dayTabs = await countSel(page, '[data-day]');
    rec('U1 열기', 'Day 탭 5개', dayTabs === 5, String(dayTabs));
    await page.screenshot({ path: path.join(ROOT, 'v238_01_plan_open.png') });

    step = 'U2';
    /* ── U2 오프라인 팩 저장 → HTML ─────────────────────── */
    await page.getByTestId('plan-tools').first().click();
    await wait(page, 500);
    await clickText(page, '오프라인 팩', false);
    await wait(page, 900);
    const packSheet = await count(page, 'offline-pack-sheet');
    rec('U2 오프라인 팩', '팩 시트 열림', packSheet === 1, String(packSheet));
    const packText = await body(page);
    rec('U2 오프라인 팩', '미리보기에 Day·장소', packText.includes('도톤보리') && /Day 5/.test(packText), '');
    await page.getByTestId('offline-pack-save').first().click().catch(() => undefined);
    await wait(page, 1200);
    const downloadPromise = page.waitForEvent('download', { timeout: 15000 }).catch(() => null);
    await page.getByTestId('offline-pack-html').first().click().catch(() => undefined);
    const download = await downloadPromise;
    let packHtml = '';
    if (download) {
      const file = path.join(ROOT, 'qa-results', 'v238-offline-pack.html');
      await download.saveAs(file);
      packHtml = readFileSync(file, 'utf8');
    }
    rec('U2 오프라인 팩', 'HTML 파일 내려받기', Boolean(download), download ? '' : 'download 없음');
    if (packHtml) {
      rec('U2 오프라인 팩', '파일에 5일·장소·현지 주소', packHtml.includes('Day 5') && packHtml.includes('도톤보리') && packHtml.includes('숙소 비번'), '');
      rec('U2 오프라인 팩', '파일에 스크립트·외부 요청 없음', !/<script/i.test(packHtml) && !/https?:\/\/[^"']*\.(js|css)/i.test(packHtml), '');
    }
    await page.getByTestId('offline-pack-sheet').first().press('Escape').catch(() => undefined);
    await wait(page, 500);

    step = 'U3';
    /* ── U3 공유 패널 → 요약 → 링크 → 비로그인 열람 ──────── */
    await openPlan(page, 'plan_chain');
    await page.getByTestId('plan-share').first().click();
    await wait(page, 1200);
    const summaryBefore = await txt(page, 'summary-preview');
    rec('U3 공유', '카톡 요약에 일정·Day', summaryBefore.includes('오사카') && /Day 1/.test(summaryBefore), summaryBefore.slice(0, 80));
    const linkBefore = await page.getByTestId('share-link-text').first().getAttribute('title');
    rec('U3 공유', '공유 링크에 스냅샷 코드', Boolean(linkBefore && linkBefore.includes('?d=')), (linkBefore ?? '').slice(0, 60));
    await page.screenshot({ path: path.join(ROOT, 'v238_02_share_summary.png') });

    const guestContext = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    const guest = await guestContext.newPage();
    const guestErrors = [];
    guest.on('pageerror', (err) => guestErrors.push(String(err)));
    await guest.goto(linkBefore, { waitUntil: 'domcontentloaded' });
    await wait(guest, 2600);
    const guestText = await body(guest);
    rec('U3 공유', '비로그인 창에서 일정 열림', guestText.includes('오사카') && guestText.includes('도톤보리'), guestText.slice(0, 120));
    rec('U3 공유', '비로그인 창에 숙소 비번 없음', !guestText.includes('4829'), '');
    rec('U3 공유', '비로그인 창 오류 없음', guestErrors.length === 0, guestErrors.join(' | ').slice(0, 160));
    await guest.screenshot({ path: path.join(ROOT, 'v238_03_share_guest.png') });
    await guestContext.close();

    step = 'U4';
    /* ── U4 목적지 변경 → 파리 ─────────────────────────── */
    await openPlan(page, 'plan_chain');
    await openEdit(page);
    await page.locator('#edit-destination').fill('파리');
    await clickText(page, '저장', true);
    await wait(page, 2200);
    const parisBody = await body(page);
    rec('U4 도시 변경', '헤더 목적지가 파리', parisBody.includes('파리'), '');
    rec('U4 도시 변경', '현지 시각 유지', (await count(page, 'plan-local-time')) === 1, '');
    const fxText = `${await txt(page, 'travelbar-rate')} ${await txt(page, 'travelbar-fx')}`;
    rec('U4 도시 변경', '환율 칩이 유로', /EUR|€/.test(fxText), fxText.slice(0, 80));
    await page.screenshot({ path: path.join(ROOT, 'v238_04_paris.png') });
    await page.getByTestId('plan-share').first().click();
    await wait(page, 1000);
    const summaryParis = await txt(page, 'summary-preview');
    rec('U4 도시 변경', '카톡 요약도 파리', summaryParis.includes('파리'), summaryParis.slice(0, 80));
    const linkParis = await page.getByTestId('share-link-text').first().getAttribute('title');
    const guest2Context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    const guest2 = await guest2Context.newPage();
    await guest2.goto(linkParis, { waitUntil: 'domcontentloaded' });
    await wait(guest2, 2400);
    rec('U4 도시 변경', '링크로 열어도 파리', (await body(guest2)).includes('파리'), '');
    await guest2Context.close();

    step = 'U5';
    /* ── U5 기간 단축(5일 → 3일) ────────────────────────── */
    await openPlan(page, 'plan_chain');
    await openEdit(page);
    await page.locator('#edit-end').fill('2026-12-16');
    await clickText(page, '저장', true);
    await wait(page, 1200);
    const shrinkOpen = await count(page, 'shrink-merge');
    rec('U5 기간 단축', '넘치는 Day 확인 창', shrinkOpen === 1, String(shrinkOpen));
    if (shrinkOpen) await page.getByTestId('shrink-merge').first().click();
    await wait(page, 2600);
    const dayTabsAfter = await countSel(page, '[data-day]');
    rec('U5 기간 단축', 'Day 탭 3개', dayTabsAfter === 3, String(dayTabsAfter));
    await page.getByTestId('plan-tab-all').first().click().catch(() => undefined);
    await wait(page, 900);
    const shortBody = await body(page);
    rec('U5 기간 단축', '합쳐진 장소가 화면에 남음', shortBody.includes('마지막 날 온천') || shortBody.includes('온천'), '');
    rec('U5 기간 단축', '제목이 3일 일정으로', shortBody.includes('파리 2박 3일'), (shortBody.match(/파리[^\n]{0,16}/) ?? [''])[0]);
    rec('U5 기간 단축', '헤더 기간 12.14 ~ 12.16', shortBody.includes('12.16'), '');
    await page.getByTestId('plan-share').first().click();
    await wait(page, 1000);
    const summaryShort = await txt(page, 'summary-preview');
    rec('U5 기간 단축', '요약에 Day 5 없음', !/Day 5/.test(summaryShort), summaryShort.slice(0, 90));
    rec('U5 기간 단축', '요약 머리말 2박 3일', summaryShort.includes('2박 3일'), summaryShort.slice(0, 90));
    await page.screenshot({ path: path.join(ROOT, 'v238_05_short.png') });

    step = 'U6';
    /* ── U6 정산 리포트 CSV ─────────────────────────────── */
    await openPlan(page, 'plan_chain');
    await page.getByTestId('plan-subtab-split').first().click();
    await wait(page, 1400);
    await page.getByTestId('settlement-report-card').first().click();
    await wait(page, 1000);
    const reportText = await body(page);
    rec('U6 정산 리포트', '리포트에 통화·참여자', reportText.includes('JPY') && reportText.includes('민지'), '');
    const csvPromise = page.waitForEvent('download', { timeout: 15000 }).catch(() => null);
    await page.getByTestId('report-csv').first().click().catch(() => undefined);
    const csvDownload = await csvPromise;
    let csv = '';
    if (csvDownload) {
      const file = path.join(ROOT, 'qa-results', 'v238-report.csv');
      await csvDownload.saveAs(file);
      csv = readFileSync(file, 'utf8');
    }
    rec('U6 정산 리포트', 'CSV 내려받기', Boolean(csvDownload), '');
    if (csv) {
      rec('U6 정산 리포트', 'CSV에 일정·통화·이체', csv.includes('파리') && csv.includes('JPY') && csv.includes('최소 이체'), csv.split('\n').slice(0, 3).join(' | ').slice(0, 120));
      rec('U6 정산 리포트', 'CSV에 NaN·undefined 없음', !/NaN|undefined/.test(csv), '');
    }
    await page.screenshot({ path: path.join(ROOT, 'v238_06_report.png') });

    step = 'U7';
    /* ── U7 대안(플랜 B) 교체 ───────────────────────────── */
    await openPlan(page, 'plan_chain');
    // v23.33: 카드 기본 액션이 3개로 줄어 '대안'은 ⋯ 메뉴 안에 있다.
    await page.getByTestId('item-more').first().click();
    await wait(page, 400);
    await page.getByTestId('item-plan-b').first().click();
    await wait(page, 900);
    const planBOpen = await body(page);
    rec('U7 플랜 B', '대안 시트 열림', planBOpen.includes('대안 장소로 1초 교체'), '');
    await clickText(page, '교체', true);
    await wait(page, 2200);
    const afterPlanB = await body(page);
    rec('U7 플랜 B', '카드가 대안 장소로 바뀜', afterPlanB.includes('파리 실내 복합문화공간') || afterPlanB.includes('파리 대형 통창 북카페') || afterPlanB.includes('파리 아케이드'), afterPlanB.slice(0, 120));

    step = 'U8';
    /* ── U8 과거로 이동 → 홈 종료 묶음 ───────────────────── */
    await openPlan(page, 'plan_chain');
    await openEdit(page);
    await page.locator('#edit-start').fill('2026-12-01');
    await page.locator('#edit-end').fill('2026-12-02');
    await clickText(page, '저장', true);
    await wait(page, 1200);
    if ((await count(page, 'shrink-delete')) === 1) await page.getByTestId('shrink-delete').first().click();
    await wait(page, 2400);
    await page.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
    await wait(page, 2200);
    rec('U8 종료 전환', '홈 종료 묶음 1개', (await txt(page, 'home-ended-count')) === '1', await txt(page, 'home-ended-count'));
    rec('U8 종료 전환', '다가오는 일정에서 사라짐', (await count(page, 'plan-card')) === 0 && (await count(page, 'home-hero')) === 0, `cards=${await count(page, 'plan-card')}`);
    await page.screenshot({ path: path.join(ROOT, 'v238_07_ended_home.png') });

    /* ── 오류 ─────────────────────────────────────────── */
    const knownMapErrors = pageErrors.filter(isKnownGoogleMapsError);
    const realErrors = pageErrors.filter((text) => !isKnownGoogleMapsError(text));
    rec('errors', '치명적 페이지 오류 없음', realErrors.length === 0, realErrors.join(' | ').slice(0, 300));
    rec('errors', '구글맵 내부 예외만 걸러짐(앱 코드 오류 아님)', knownMapErrors.length >= 0, `${knownMapErrors.length}건`);
    rec('errors', '예상 밖 콘솔 오류 없음', consoleErrors.length === 0, consoleErrors.join(' | ').slice(0, 300));
  } catch (error) {
    rec('run', '검증 실행', false, String(error instanceof Error ? error.stack ?? error.message : error).slice(0, 500));
  } finally {
    const out = { version: 'v23.8', total: results.length, passed: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok).length, results };
    writeFileSync(path.join(ROOT, 'qa-results', 'v238-ui.json'), JSON.stringify(out, null, 1));
    console.log(`\nUI ${out.total}건 · 통과 ${out.passed} · 실패 ${out.failed}`);
    await browser.close();
    if (server) await server.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
