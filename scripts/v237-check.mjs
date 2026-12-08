/**
 * v23.7 예외·파생 케이스 UI 검증 (데모 모드, 모바일 390×844).
 *
 *   npm run build:demo
 *   node scripts/v237-check.mjs
 *
 * 사전 데이터를 localStorage 에 심어 연말 일정·종료 일정·이모지 긴 제목·다통화 정산·
 * 비밀번호 마스킹·깨진 공유 링크·시트 중첩 뒤로가기·손상 백업 복원을 실제 화면에서 확인한다.
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const PORT = Number(process.env.PORT ?? 4174);
const BASE = `http://127.0.0.1:${PORT}`;
const results = [];
const consoleErrors = [];
const pageErrors = [];
const rec = (area, name, ok, detail = '') => {
  results.push({ area, name, ok: Boolean(ok), detail: String(detail ?? '').slice(0, 500) });
  console.log(`${ok ? 'PASS' : 'FAIL'} · [${area}] ${name}${detail ? ` — ${String(detail).slice(0, 200)}` : ''}`);
};
const wait = (page, ms) => page.waitForTimeout(ms);
const count = (page, id) => page.getByTestId(id).count();
const txt = async (page, id) => (await page.getByTestId(id).innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
const body = async (page) => (await page.locator('body').innerText().catch(() => '')).replace(/[ \t]+/g, ' ');
const domClick = (page, selector) => page.evaluate((sel) => document.querySelector(sel)?.click(), selector);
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
  await page.waitForTimeout(500);
  await page.goto(`${BASE}/#/plan/${id}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1900);
  await dismissTour(page);
};
const domClickWait = async (page, selector) => {
  await page.waitForSelector(selector, { state: 'attached', timeout: 15000 }).catch(() => undefined);
  await page.evaluate((sel) => document.querySelector(sel)?.click(), selector);
};

const plan = (patch) => ({
  id: 'plan_x',
  owner_id: 'u_demo_moa',
  title: '일정',
  kind: 'travel',
  start_date: '2026-12-31',
  end_date: '2027-01-01',
  destination: '오사카',
  memo: '',
  emoji: '🍜',
  share_slug: 'x',
  is_public: true,
  travel_mode: true,
  currency: 'JPY',
  exchange_rate: 9.4,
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
  created_at: '2026-12-01T00:00:00Z',
  updated_at: '2026-12-01T00:00:00Z',
  destination_meta: { city: '오사카', cityEn: 'Osaka', country: '일본', countryEn: 'Japan', cc: 'JP', flag: '🇯🇵', lat: 34.6937, lng: 135.5023, tz: 'Asia/Tokyo', currency: 'JPY' },
  ...patch,
});
const item = (patch) => ({
  id: 'it_x',
  plan_id: 'plan_x',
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
const member = (id, name, patch = {}) => ({
  id,
  plan_id: 'plan_ny',
  user_id: null,
  name,
  is_me: false,
  is_owner: false,
  role: 'member',
  live_status: '준비중',
  live_updated_at: null,
  group_tag: '',
  ...patch,
});
const expense = (id, payer_id, amount, patch = {}) => ({
  id,
  plan_id: 'plan_ny',
  payer_id,
  title: '지출',
  amount,
  participant_ids: ['m_a', 'm_b', 'm_c'],
  category: 'etc',
  split_mode: 'equal',
  created_at: '2026-12-05T00:00:00Z',
  ...patch,
});

function seedState() {
  const yearPlan = plan({
    id: 'plan_ny',
    title: '연말 오사카',
    share_slug: 'ny-osaka',
    pinned_info: [{ id: 'p1', label: '숙소 비번', value: '4829*' }],
  });
  const endedPlan = plan({
    id: 'plan_ended',
    title: '지난 부산',
    start_date: '2026-12-01',
    end_date: '2026-12-02',
    destination: '부산',
    currency: 'KRW',
    exchange_rate: 1,
    share_slug: 'busan-ended',
    destination_meta: { city: '부산', cityEn: 'Busan', country: '대한민국', countryEn: 'Korea', cc: 'KR', flag: '🇰🇷', lat: 35.1796, lng: 129.0756, tz: 'Asia/Seoul', currency: 'KRW' },
  });
  const emojiPlan = plan({
    id: 'plan_emoji',
    title: '👨‍👩‍👧‍👦 가족여행 🏳️‍🌈 '.repeat(12),
    start_date: '2027-02-01',
    end_date: '2027-02-03',
    destination: '도쿄',
    share_slug: 'family-emoji',
  });
  return {
    seeded: true,
    plans: [yearPlan, endedPlan, emojiPlan],
    items: [
      item({ id: 'ny1', plan_id: 'plan_ny', day_index: 1, sort_order: 1, time: '23:30', title: '숙소 도착', memo: '문 비번 4829* 입니다' }),
      item({ id: 'ny2', plan_id: 'plan_ny', day_index: 1, sort_order: 2, time: '', title: '시간 미정 카페' }),
      item({ id: 'ny3', plan_id: 'plan_ny', day_index: 2, sort_order: 1, time: '00:30', title: '자정 이후 편의점' }),
      item({ id: 'en1', plan_id: 'plan_ended', day_index: 1, sort_order: 1, time: '09:00', title: '부산역 도착' }),
      item({ id: 'em1', plan_id: 'plan_emoji', day_index: 1, sort_order: 1, time: '09:00', title: '😀 장소' }),
    ],
    members: [
      member('m_a', '성우', { user_id: 'u_demo_moa', is_me: true, is_owner: true, role: 'owner' }),
      member('m_b', '=1+1'),
      member('m_c', '김,철수'),
      member('m_a2', '성우', { plan_id: 'plan_ended', is_me: true, is_owner: true, role: 'owner', user_id: 'u_demo_moa' }),
      member('m_a3', '성우', { plan_id: 'plan_emoji', is_me: true, is_owner: true, role: 'owner', user_id: 'u_demo_moa' }),
    ],
    expenses: [
      expense('e1', 'm_a', 47000, { title: '이자카야', original_currency: 'JPY', original_amount: 5000, applied_rate: 9.4 }),
      expense('e2', 'm_b', 13800, { title: '택시', original_currency: 'USD', original_amount: 10, applied_rate: 1380 }),
      expense('e3', 'm_gone', 30000, { title: '나간 사람이 낸 숙소' }),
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
  const badBackup = path.join(ROOT, 'qa-results', 'v237-bad-backup.json');
  writeFileSync(
    badBackup,
    JSON.stringify({
      app: 'moaplan',
      items: {
        'moaplan.demo.state.v2': JSON.stringify({ seeded: true, plans: [{ id: 'bad', title: '깨진 일정', start_date: { oops: true } }], items: [] }),
      },
    }),
  );

  const inUse = await fetch(`${BASE}/`).then(() => true).catch(() => false);
  const server = inUse
    ? null
    : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: PORT, strictPort: true }, logLevel: 'warn' });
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
  const seed = seedState();
  await context.addInitScript((data) => {
    try {
      // 새로고침할 때마다 다시 심으면 방금 저장한 메모가 사라진다 — 처음 한 번만 심는다.
      localStorage.setItem('moaplan.tour:optout', '1');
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
  }, seed);
  const page = await context.newPage();
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const text = msg.text().slice(0, 240);
    if (/Failed to load resource|net::ERR|favicon|manifest|Clipboard|maps\.googleapis|RefererNotAllowed|Google Maps JavaScript API|open-meteo|er-api|photon|tile/i.test(text)) return;
    consoleErrors.push(text);
  });
  page.on('pageerror', (err) => pageErrors.push(String(err)));

  try {
    /* ── 1. 홈: 연말·종료·이모지 일정 ─────────────────── */
    await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
    await wait(page, 2600);
    rec('home', '홈 도착', (await count(page, 'home-new-plan')) === 1, page.url());
    const cards = await count(page, 'plan-card');
    const hero = await count(page, 'home-hero');
    rec('home', '다가오는 일정 2개(히어로+카드)', cards + hero >= 2, `hero=${hero}, cards=${cards}`);
    rec('home', '종료 묶음 개수 표시', (await txt(page, 'home-ended-count')) === '1', await txt(page, 'home-ended-count'));
    await page.locator('[data-testid="home-ended-toggle"]').first().click();
    await wait(page, 600);
    const endedCards = await count(page, 'plan-card-ended');
    rec('home', '종료 일정을 펼치면 카드 1개', endedCards === 1, String(endedCards));
    await page.screenshot({ path: path.join(ROOT, 'v237_01b_home_ended.png') });
    await page.locator('[data-testid="home-ended-toggle"]').first().click();
    await wait(page, 400);
    const homeText = await body(page);
    rec('home', '연말 D-day 표시', /D-2\d/.test(homeText), (homeText.match(/D-\d+/g) ?? []).slice(0, 4).join(','));
    rec('home', '연말 기간이 해를 넘겨 표시', homeText.includes('12.31') && homeText.includes('1.1'), '');
    const overflow = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
    rec('home', '390px 가로 넘침 없음(긴 이모지 제목)', overflow.sw <= overflow.iw + 1, JSON.stringify(overflow));
    await page.screenshot({ path: path.join(ROOT, 'v237_01_home_year_end.png') });

    /* ── 2. 연말 일정 상세·Day 이동·시트 중첩 ─────────── */
    const heroCard = page.locator('[data-testid="home-hero"]', { hasText: '연말 오사카' });
    if ((await heroCard.count()) > 0) await heroCard.first().click();
    else await page.locator('[data-testid="plan-card"]', { hasText: '연말 오사카' }).first().click();
    await wait(page, 2200);
    rec('plan', '연말 일정 열림', /#\/plan\/plan_ny/.test(page.url()), page.url());
    rec('plan', 'Day 2 탭 날짜가 새해', (await body(page)).includes('1.1'), '');
    const day1Text = await body(page);
    rec('plan', 'Day 1 첫 항목 23:30', day1Text.includes('23:30'), '');
    rec('plan', '시간 미정 항목 표시', day1Text.includes('시간 미정'), '');
    const localTimeText = await txt(page, 'plan-local-time-value');
    const tokyoNow = new Date().toLocaleTimeString('en-GB', { timeZone: 'Asia/Tokyo', hour: '2-digit', minute: '2-digit' });
    const localMatch = localTimeText.match(/(\d{1,2}):(\d{2})/);
    const localMinutes = localMatch ? Number(localMatch[1]) * 60 + Number(localMatch[2]) : -1;
    const tokyoMinutes = Number(tokyoNow.slice(0, 2)) * 60 + Number(tokyoNow.slice(3, 5));
    rec('plan', '현지 시간이 도쿄 시각과 일치', Math.abs(localMinutes - tokyoMinutes) <= 2, `${localTimeText} vs ${tokyoNow}`);
    await page.screenshot({ path: path.join(ROOT, 'v237_02_plan_day1.png') });
    await domClick(page, '[data-day="2"]');
    await wait(page, 800);
    rec('plan', 'Day 2 자정 이후 항목', (await body(page)).includes('자정 이후 편의점'), '');

    await domClick(page, '[data-testid="travelbar-rate"]');
    await wait(page, 900);
    rec('sheet', '환율 계산기 시트', (await count(page, 'quickfx-sheet')) === 1, '');
    await domClick(page, '[data-testid="quickfx-settings"]');
    await wait(page, 800);
    const dialogsStacked = await page.getByRole('dialog').count();
    rec('sheet', '시트 위에 설정 시트가 겹침', dialogsStacked >= 2, String(dialogsStacked));
    await page.screenshot({ path: path.join(ROOT, 'v237_03_sheet_stack.png') });
    await page.evaluate(() => history.back());
    await wait(page, 800);
    const dialogsAfterBack = await page.getByRole('dialog').count();
    rec('sheet', '뒤로가기로 시트가 닫힘(계산기·설정)', dialogsAfterBack < dialogsStacked && (await count(page, 'quickfx-sheet')) === 0, `${dialogsStacked}→${dialogsAfterBack}`);
    rec('sheet', '뒤로가기가 일정 화면을 벗어나지 않음', /#\/plan\/plan_ny/.test(page.url()), page.url());

    /* ── 3. 공유 요약: 비밀번호 마스킹 ────────────────── */
    await openPlan(page, 'plan_ny');
    await domClickWait(page, '[data-testid="plan-share"]');
    await wait(page, 1100);
    const summary = await txt(page, 'summary-preview');
    rec('share', '공유 시트 요약 표시', summary.length > 20 && summary.includes('연말 오사카'), summary.slice(0, 60));
    rec('share', '요약에 숙소 비번이 남지 않음', !summary.includes('4829'), summary.slice(0, 160));
    rec('share', '요약에 마스킹 표시', summary.includes('•••'), '');
    await page.screenshot({ path: path.join(ROOT, 'v237_04_share_summary.png') });

    /* ── 4. 다통화 정산 · CSV 인젝션 ──────────────────── */
    await openPlan(page, 'plan_ny');
    await domClickWait(page, '[data-testid="plan-subtab-split"]');
    await page.waitForSelector('[data-testid="expense-row"]', { state: 'attached', timeout: 20000 }).catch(() => undefined);
    await wait(page, 800);
    const splitText = await body(page);
    rec('split', '지출 3건 표시', (await count(page, 'expense-row')) === 3, String(await count(page, 'expense-row')));
    rec('split', '통화 혼합 지출 표시', splitText.includes('JPY') || splitText.includes('¥') || splitText.includes('USD'), '');
    rec('split', '나간 결제자 지출도 목록에 있음', splitText.includes('나간 사람이 낸 숙소'), '');
    await page.screenshot({ path: path.join(ROOT, 'v237_05_split_balances.png') });
    await domClickWait(page, '[data-testid="settlement-report-card"]');
    await wait(page, 900);
    const downloadPromise = page.waitForEvent('download', { timeout: 8000 }).catch(() => null);
    await page.getByTestId('report-csv').first().click().catch(() => undefined);
    const download = await downloadPromise;
    let csvText = '';
    if (download) {
      const file = await download.path();
      csvText = readFileSync(file, 'utf8');
    }
    rec('csv', '정산 CSV 내려받기', Boolean(download) && csvText.length > 100, String(csvText.length));
    if (csvText) {
      rec('csv', '이름이 수식으로 시작하지 않음', !/(^|,)=1\+1/m.test(csvText), (csvText.split('\n').find((l) => l.includes('1+1')) ?? '').slice(0, 80));
      rec('csv', '수식 이름은 작은따옴표로 보호', csvText.includes("'=1+1"), '');
      rec('csv', '쉼표 이름은 따옴표로 감쌈', csvText.includes('"김,철수"'), '');
      rec('csv', '다통화 통화별 합계 포함', csvText.includes('JPY') && csvText.includes('USD'), '');
      rec('csv', 'CSV에 NaN 없음', !/NaN/.test(csvText), '');
      const memberSection = csvText.split('\r\n').findIndex((line) => line.includes('참여자별 정산') || line.includes('By member'));
      const memberRows = memberSection >= 0 ? csvText.split('\r\n').slice(memberSection + 1, memberSection + 6) : [];
      const balances = memberRows
        .filter((line) => /,\-?\d+,\-?\d+,\-?\d+$/.test(line))
        .map((line) => Number(line.split(',').pop()));
      const balanceSum = balances.reduce((sum, value) => sum + value, 0);
      rec('csv', '참여자 잔액 합이 0원(나간 결제자 포함)', balances.length === 3 && balanceSum === 0, `${memberRows.join(' | ')} => ${balanceSum}`);
      rec('csv', '나간 결제자 이름이 정산 명단에 없음', !csvText.includes('m_gone'), '');
      writeFileSync(path.join(ROOT, 'qa-results', 'v237-report-sample.csv'), csvText);
    }
    await page.screenshot({ path: path.join(ROOT, 'v237_06_settlement_report.png') });

    /* ── 5. 종료된 일정 수정 ──────────────────────────── */
    await openPlan(page, 'plan_ended');
    rec('ended', '종료된 일정 열림', (await body(page)).includes('지난 부산'), '');
    await domClickWait(page, '[data-testid="timeline-add-memo"]');
    await wait(page, 800);
    await page.locator('[data-testid="memo-text"]').fill('종료 후 추가 메모 🧾');
    await page.locator('[data-testid="memo-time"]').fill('14:00').catch(() => undefined);
    await page.locator('[data-testid="memo-save"]').click();
    await wait(page, 1200);
    const savedInState = await page.evaluate(() => {
      const raw = localStorage.getItem('moaplan.demo.state.v2');
      const state = raw ? JSON.parse(raw) : null;
      return (state?.items ?? []).filter((row) => String(row.title ?? '').includes('종료 후 추가 메모')).length;
    });
    if (process.env.DEBUG_V237) {
      const dump = await page.evaluate(() => {
        const raw = localStorage.getItem('moaplan.demo.state.v2');
        const state = raw ? JSON.parse(raw) : null;
        return (state?.items ?? []).map((row) => `${row.plan_id}:${row.day_index}:${row.time}:${row.title}`);
      });
      console.log('DEBUG items', JSON.stringify(dump));
      console.log('DEBUG body', (await body(page)).slice(-400));
    }
    rec('ended', '종료된 일정에 메모 저장', savedInState === 1, String(savedInState));
    await page.reload({ waitUntil: 'domcontentloaded' });
    await wait(page, 2200);
    const afterReloadItems = await page.evaluate(() => {
      const raw = localStorage.getItem('moaplan.demo.state.v2');
      const state = raw ? JSON.parse(raw) : null;
      return (state?.items ?? []).filter((row) => String(row.title ?? '').includes('종료 후 추가 메모')).length;
    });
    if (process.env.DEBUG_V237) {
      const dump = await page.evaluate(() => {
        const raw = localStorage.getItem('moaplan.demo.state.v2');
        const state = raw ? JSON.parse(raw) : null;
        return (state?.items ?? []).map((row) => `${row.plan_id}:${row.day_index}:${row.time}:${row.title}`);
      });
      console.log('DEBUG after reload items', JSON.stringify(dump));
      console.log('DEBUG after reload body', (await body(page)).slice(0, 500));
    }
    rec('ended', '새로고침 뒤에도 저장됨', afterReloadItems === 1 && (await body(page)).includes('종료 후 추가 메모'), `state=${afterReloadItems}`);
    const endedOverflow = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
    rec('ended', '종료 일정 화면 가로 넘침 없음', endedOverflow.sw <= endedOverflow.iw + 1, JSON.stringify(endedOverflow));
    await page.screenshot({ path: path.join(ROOT, 'v237_07_ended_plan_edit.png') });

    /* ── 6. 깨진 공유 링크 ────────────────────────────── */
    await page.goto(`${BASE}/#/s/%E0%A4%A`, { waitUntil: 'domcontentloaded' });
    await wait(page, 1800);
    const brokenText = await body(page);
    rec('broken', '깨진 링크에서 하얀 화면 아님', brokenText.trim().length > 10, brokenText.slice(0, 80));
    rec('broken', '깨진 링크 안내 표시', /찾을 수 없|없는|불러오|공유/i.test(brokenText), brokenText.slice(0, 120));
    await page.screenshot({ path: path.join(ROOT, 'v237_08_broken_share_link.png') });

    /* ── 7. 손상 백업 복원 거부 ───────────────────────── */
    await page.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
    await wait(page, 1600);
    await page.getByRole('button', { name: /고급/ }).first().click().catch(() => undefined);
    await wait(page, 500);
    const beforePlans = await page.evaluate(() => {
      const raw = localStorage.getItem('moaplan.demo.state.v2');
      return raw ? (JSON.parse(raw).plans ?? []).length : -1;
    });
    await page.locator('input[type="file"]').first().setInputFiles(badBackup).catch(() => undefined);
    await wait(page, 1400);
    const meText = await body(page);
    rec('backup', '손상 백업 안내 표시', /손상|백업 파일이 아니/.test(meText), meText.slice(0, 120));
    const afterPlans = await page.evaluate(() => {
      const raw = localStorage.getItem('moaplan.demo.state.v2');
      return raw ? (JSON.parse(raw).plans ?? []).length : -1;
    });
    rec('backup', '손상 백업은 기존 데이터를 바꾸지 않음', afterPlans === beforePlans && afterPlans >= 3, `${beforePlans}→${afterPlans}`);
    await page.screenshot({ path: path.join(ROOT, 'v237_09_backup_rejected.png') });

    const appPageErrors = pageErrors.filter((text) => !/IntersectionObserver/.test(text));
    rec('errors', '치명적 페이지 오류 없음', appPageErrors.length === 0, appPageErrors.join(' | ').slice(0, 300));
    rec('errors', '예상 밖 콘솔 오류 없음', consoleErrors.length === 0, consoleErrors.join(' | ').slice(0, 300));
  } catch (error) {
    rec('run', '검증 중 예외', false, String(error).slice(0, 300));
    await page.screenshot({ path: path.join(ROOT, 'v237_99_error.png') }).catch(() => undefined);
  } finally {
    await browser.close();
    if (server) await server.close();
  }

  const out = {
    version: 'v23.7',
    base: BASE,
    total: results.length,
    passed: results.filter((r) => r.ok).length,
    failed: results.filter((r) => !r.ok).length,
    consoleErrors,
    pageErrors,
    results,
  };
  writeFileSync(path.join(ROOT, 'qa-results', 'v237-ui.json'), JSON.stringify(out, null, 1));
  console.log(`\nUI ${out.total}건 · 통과 ${out.passed} · 실패 ${out.failed}`);
  if (out.failed) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
