/**
 * v23.9 케이스별 집중 UI 검증 (데모 빌드, 모바일 390×844).
 *
 *   npm run build:demo
 *   node scripts/v239-check.mjs
 *
 *   A EN 모드 화면 문구(도구·공유·새 일정·장소·설정)
 *   B 공유 요약 vs ?d= 스냅샷 마스킹·PNR·빈 제목
 *   C 긴 링크(900자 안내·1800자 잘림·받는 화면 안내)
 *   D 오프라인 새로고침·복구(서비스워커)
 *   E 시트 뒤로가기·저장 연타
 *   F 생활형: 당일치기·8인 다통화 정산·30일
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const PORT = Number(process.env.PORT ?? 4182);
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
const body = async (p) => (await p.locator('body').innerText().catch(() => '')).replace(/[ \t]+/g, ' ');
const has = async (p, text) => (await body(p)).includes(text);
const cnt = (p, id) => p.getByTestId(id).count();
const txt = async (p, id) => (await p.getByTestId(id).innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
const clickTest = (p, id) => p.getByTestId(id).first().click({ timeout: 8000 }).catch(() => undefined);
const dismissTour = async (p) => {
  for (let i = 0; i < 3; i += 1) {
    if ((await p.getByTestId('tour-skip-x').count()) === 0 && (await p.getByTestId('tour-skip').count()) === 0) return;
    await p.getByTestId('tour-skip-x').first().click().catch(() => undefined);
    await p.getByTestId('tour-skip').first().click().catch(() => undefined);
    await wait(p, 250);
  }
};

const meta = { city: '오사카', cityEn: 'Osaka', country: '일본', countryEn: 'Japan', cc: 'JP', flag: '🇯🇵', lat: 34.6937, lng: 135.5023, tz: 'Asia/Tokyo', currency: 'JPY' };
const mkPlan = (patch = {}) => ({
  id: 'plan_a', owner_id: 'u_demo_moa', title: '', kind: 'travel', start_date: '2026-12-14', end_date: '2026-12-15',
  destination: '오사카', memo: '숙소 비번 4829 / 계좌 110-123-456789', emoji: '🍜', share_slug: 'slug-a', is_public: true,
  travel_mode: true, currency: 'JPY', exchange_rate: 9.4, checklist: [{ id: 'c1', text: '여권', done: false }],
  budget_krw: 0,
  flights: [{ id: 'f1', code: 'KE723', airline: '대한항공', leg: '출국편', dep_airport: 'ICN 인천국제공항', dep_time: '09:00', arr_airport: 'KIX 간사이국제공항', arr_time: '11:10', duration: '', gate: '22', seat: '32A', baggage: '', ref: 'PNR1234' }],
  pinned_info: [{ id: 'p1', label: '숙소 비번', value: '4829' }], polls: [], photos: [], live_status: {},
  share_guests: [], split_settled: {}, is_public_template: false, clones_count: 0,
  created_at: '2026-12-01T00:00:00Z', updated_at: '2026-12-01T00:00:00Z', destination_meta: meta, ...patch,
});
const mkItem = (patch = {}) => ({
  id: 'i1', plan_id: 'plan_a', day_index: 1, sort_order: 1, time: '10:00', title: '도톤보리', category: 'etc',
  memo: '숙소 비번 4829 / 도어락 0421 / 예약번호 PNR1234', address: '', cost: 0, is_custom_place: false, likes: 0,
  lat: 34.6687, lng: 135.5013, open_hours: '', closed_day: '', voucher: null, memo_pin: false, flight_id: null, flight_leg: null, ...patch,
});

function seed() {
  const plans = [
    mkPlan({}),
    mkPlan({ id: 'plan_day', title: '서울 당일치기', kind: 'daily', destination: '서울', start_date: '2026-12-20', end_date: '2026-12-20', currency: 'KRW', exchange_rate: 1, travel_mode: false, share_slug: 'slug-day', destination_meta: { city: '서울', cityEn: 'Seoul', country: '대한민국', countryEn: 'Korea', cc: 'KR', flag: '🇰🇷', lat: 37.5665, lng: 126.978, tz: 'Asia/Seoul', currency: 'KRW' } }),
    mkPlan({ id: 'plan_long', title: '긴 여행 30일', start_date: '2027-01-01', end_date: '2027-01-30', share_slug: 'slug-long' }),
  ];
  const items = [mkItem({}), mkItem({ id: 'i2', title: '유니버설 스튜디오', time: '15:00', day_index: 2, memo: '' })];
  // 8인 정산
  const members = [{ id: 'm1', plan_id: 'plan_a', user_id: 'u_demo_moa', name: '성우', is_me: true, is_owner: true, role: 'owner', live_status: '준비중', live_updated_at: null, group_tag: '' }];
  for (let i = 2; i <= 8; i += 1) members.push({ id: `m${i}`, plan_id: 'plan_a', user_id: null, name: `친구${i}`, is_me: false, is_owner: false, role: 'member', live_status: '준비중', live_updated_at: null, group_tag: '' });
  const expenses = [
    { id: 'e1', plan_id: 'plan_a', payer_id: 'm1', title: '숙소', amount: 120000, participant_ids: members.map((m) => m.id), category: 'stay', split_mode: 'equal', original_currency: 'USD', original_amount: 88.9, applied_rate: 1350, created_at: '2026-12-14T00:00:00Z' },
    { id: 'e2', plan_id: 'plan_a', payer_id: 'm2', title: '렌터카', amount: 54000, participant_ids: members.map((m) => m.id), category: 'move', split_mode: 'equal', original_currency: 'USD', original_amount: 40, applied_rate: 1350, created_at: '2026-12-14T00:00:00Z' },
    { id: 'e3', plan_id: 'plan_a', payer_id: 'm3', title: '저녁', amount: 36000, participant_ids: members.slice(0, 4).map((m) => m.id), category: 'food', split_mode: 'equal', original_currency: 'JPY', original_amount: 3800, applied_rate: 9.5, created_at: '2026-12-14T00:00:00Z' },
  ];
  // 30일: Day마다 1개
  for (let d = 1; d <= 30; d += 1) items.push(mkItem({ id: `long${d}`, plan_id: 'plan_long', day_index: d, sort_order: 1, title: `유럽 ${d}일차`, memo: `메모 ${'가'.repeat(80)}`, lat: 48.85 + d * 0.001, lng: 2.35 }));
  // 긴 링크: plan_a에 80개 장소(2일 안에 몰아넣기)
  for (let n = 1; n <= 80; n += 1) items.push(mkItem({ id: `many${n}`, plan_a: 'plan_a', plan_id: 'plan_a', day_index: n % 2 === 0 ? 2 : 1, sort_order: 10 + n, time: '11:00', title: `오사카 맛집 ${n} 도톤보리 근처 라멘`, memo: `메모 ${'나'.repeat(100)}`, address: '오사카부 오사카시 주오구 도톤보리 1-1-1' }));
  items.push(mkItem({ id: 'day1', plan_id: 'plan_day', day_index: 1, time: '12:00', title: '경복궁', memo: '' }));
  return {
    seeded: true, plans, items, members, expenses,
    membersByPlan: { plan_day: [], plan_long: [] },
    liked: [], boards: [], stashes: [], savedPlaces: [], templates: [], notices: [], noticeChecks: [], invites: [],
  };
}

async function newContext(browser, lang) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: lang === 'en' ? 'en-US' : 'ko-KR',
    timezoneId: 'Asia/Seoul',
    acceptDownloads: true,
  });
  await context.addInitScript((data) => {
    try {
      localStorage.setItem('moaplan:tour:optout', '1');
      if (!localStorage.getItem('moaplan.demo.session.v1')) {
        localStorage.setItem('moaplan.demo.session.v1', JSON.stringify({ provider: 'google', name: '성우', email: 'dkdzlffptm@gmail.com', id: 'u_demo_moa', handle: 'seongu' }));
      }
      if (!localStorage.getItem('moaplan.demo.state.v2')) localStorage.setItem('moaplan.demo.state.v2', JSON.stringify(data));
      if (!localStorage.getItem('moaplan.pro.v1')) {
        localStorage.setItem('moaplan.pro.v1', 'pro');
        localStorage.setItem('moaplan.pro.kind.v1', 'pass');
        localStorage.setItem('moaplan.pro.until.v1', new Date(Date.now() + 20 * 86400000).toISOString());
        localStorage.setItem('moaplan.pro.since.v1', new Date().toISOString());
      }
    } catch {
      /* ignore */
    }
  }, seed());
  const page = await context.newPage();
  const noise = /Failed to load resource|net::ERR|favicon|manifest|Clipboard|maps\.googleapis|RefererNotAllowed|Google Maps JavaScript API|open-meteo|er-api|photon|tile|geocode|nominatim|kakao/i;
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const text = msg.text().slice(0, 240);
    if (noise.test(text)) return;
    consoleErrors.push(`[${lang}] ${text}`);
  });
  page.on('pageerror', (err) => pageErrors.push(`[${step}] ${String(err.stack ?? err)}`));
  return { context, page };
}

async function main() {
  mkdirSync(path.join(ROOT, 'qa-results'), { recursive: true });
  const inUse = await fetch(`${BASE}/`).then(() => true).catch(() => false);
  const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: PORT, strictPort: true }, logLevel: 'warn' });
  const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });

  try {
    /* ── A EN 모드 UI 문구 ─────────────────────────────── */
    step = 'A';
    const en = await newContext(browser, 'en');
    let page = en.page;
    await page.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
    await wait(page, 2400);
    const homeEn = await body(page);
    rec('A EN', '홈: 영문 인사·탭', /What shall we gather today|Hi /.test(homeEn) && homeEn.includes('Plans'), homeEn.slice(0, 80));
    await page.locator('[data-testid="plan-card"], [data-testid="home-hero"]').first().click();
    await wait(page, 2200);
    await dismissTour(page);
    await clickTest(page, 'plan-tools');
    await wait(page, 700);
    const toolsEn = await body(page);
    rec('A EN', '도구 시트: 오프라인 팩 영문', toolsEn.includes('Offline pack') && !toolsEn.includes('오프라인 팩'), toolsEn.slice(toolsEn.indexOf('Offline'), toolsEn.indexOf('Offline') + 90));
    rec('A EN', '도구 시트: 일정 정보 수정 영문', toolsEn.includes('Edit plan details') && !toolsEn.includes('일정 정보 수정'), '');
    rec('A EN', '도구 시트: 바우처 영문', toolsEn.includes('All vouchers') && !toolsEn.includes('바우처 모아보기'), '');
    rec('A EN', '도구 시트: 삭제 항목 영문', toolsEn.includes('Delete plan') && !toolsEn.includes('일정 삭제'), '');
    await page.keyboard.press('Escape');
    await wait(page, 400);
    await clickTest(page, 'plan-share');
    await wait(page, 1200);
    const shareEn = await body(page);
    rec('A EN', '공유 시트: 제목·설명 영문', shareEn.includes('Share this plan') && !shareEn.includes('링크를 아는 사람은'), '');
    rec('A EN', '공유 시트: 복사·미리보기 영문', shareEn.includes('Copy') && shareEn.includes('Preview the shared page') && !shareEn.includes('공유 페이지 미리 보기'), '');
    rec('A EN', '공유 시트: 링크로 보이는 정보 영문', shareEn.includes('What the link shows') && !shareEn.includes('수락 전 미리보기'), '');
    await page.screenshot({ path: path.join(ROOT, 'v239_02_share_sheet_en.png') });
    // 요약 문구: 영문 UI에서 헤더가 영문인지(사용자 데이터는 한글)
    const summaryEn = await txt(page, 'summary-preview');
    rec('A EN', '카톡 요약 영문 헤더', summaryEn.includes('To pack') && !summaryEn.includes('준비물'), summaryEn.slice(0, 90));
    await page.keyboard.press('Escape');
    await wait(page, 400);
    // 장소 편집 시트
    await page.getByText('도톤보리', { exact: false }).first().click().catch(() => undefined);
    await wait(page, 900);
    const placeEn = await body(page);
    rec('A EN', '장소 시트: 제목·필드 영문', placeEn.includes('Edit place') && placeEn.includes('Place name') && !placeEn.includes('장소명'), '');
    rec('A EN', '장소 시트: 카테고리 영문', placeEn.includes('Restaurant') && placeEn.includes('Café') && !placeEn.includes('식당'), '');
    rec('A EN', '장소 시트: 주소·메모 영문', placeEn.includes('Address') && placeEn.includes('Note') && !placeEn.includes('(선택)'), '');
    rec('A EN', '장소 시트: 저장 버튼 영문', placeEn.includes('Save changes') && !placeEn.includes('수정 완료'), '');
    await page.screenshot({ path: path.join(ROOT, 'v239_03_place_edit_en.png') });
    await page.keyboard.press('Escape');
    await wait(page, 300);
    // 새 일정 시트
    await page.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
    await wait(page, 1400);
    await clickTest(page, 'home-new-plan');
    await wait(page, 900);
    const newEn = await body(page);
    rec('A EN', '새 일정: 제목·방식 영문', newEn.includes('Create a plan') && newEn.includes('How would you like to start') && !newEn.includes('어떤 방식으로'), '');
    rec('A EN', '새 일정: 직접/AI 영문', newEn.includes('Build it yourself') && newEn.includes('AI course in 10 sec') && !newEn.includes('직접 만들기'), '');
    await page.screenshot({ path: path.join(ROOT, 'v239_04_newplan_en.png') });
    await page.keyboard.press('Escape');
    await wait(page, 300);
    await page.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
    await wait(page, 1400);
    const meEn = await body(page);
    rec('A EN', '설정: 데모 안내 영문', meEn.includes('This is the demo build') && !meEn.includes('지금은 데모 버전이에요'), '');
    rec('A EN', '설정: 푸터 영문', meEn.includes('operated by Seongwoo Park') && !meEn.includes('운영 박성우'), '');
    rec('A EN', '설정: 언어 이름은 자기 언어로', meEn.includes('한국어') && meEn.includes('English'), '');
    await page.screenshot({ path: path.join(ROOT, 'v239_05_settings_en.png') });

    /* ── B 공유 마스킹·PNR·빈 제목 ────────────────────── */
    step = 'B';
    // B부터는 한글 UI 기준으로 본다(마스킹·링크 동작은 언어와 무관).
    const ko = await newContext(browser, 'ko');
    page = ko.page;
    await page.goto(`${BASE}/#/plan/plan_a`, { waitUntil: 'domcontentloaded' });
    await wait(page, 2400);
    await dismissTour(page);
    await clickTest(page, 'plan-share');
    await wait(page, 1400);
    const summary = await txt(page, 'summary-preview');
    rec('B 프라이버시', '요약에 숙소 비번 없음', !summary.includes('4829'), summary.slice(0, 120));
    rec('B 프라이버시', '요약에 계좌 없음', !/110-123-456789/.test(summary), '');
    rec('B 프라이버시', '요약에 도어락 없음', !summary.includes('0421'), '');
    rec('B 프라이버시', '요약에 PNR 없음', !summary.includes('PNR1234'), '');
    rec('B 프라이버시', '요약에 가림 표시', summary.includes('•••'), '');
    const link = await page.getByTestId('share-link-text').first().getAttribute('title');
    rec('B 프라이버시', '공유 링크에 스냅샷', Boolean(link && link.includes('?d=')), (link ?? '').slice(0, 50));
    const guestCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'en-US', timezoneId: 'Asia/Seoul' });
    const guest = await guestCtx.newPage();
    const guestErrors = [];
    guest.on('pageerror', (e) => guestErrors.push(String(e)));
    await guest.goto(link, { waitUntil: 'domcontentloaded' });
    await wait(guest, 2600);
    const guestText = await body(guest);
    rec('B 프라이버시', '받는 화면: 비번·계좌·도어락·PNR 없음', !/4829|110-123-456789|0421|PNR1234/.test(guestText), '');
    rec('B 프라이버시', '받는 화면: 비회원에게 메모 미노출', !guestText.includes('도어락') || guestText.includes('•••'), '메모는 참여자에게만 보이고, 링크 자체에는 가린 채 담긴다');
    rec('B 프라이버시', '받는 화면: 빈 제목 EN 대체 문구', guestText.includes('Shared plan'), guestText.slice(0, 80));
    rec('B 프라이버시', '받는 화면: 접속 오류 없음', guestErrors.length === 0, guestErrors.join(' | ').slice(0, 120));
    await guest.screenshot({ path: path.join(ROOT, 'v239_06_share_guest_masked.png') });
    await guestCtx.close();

    /* ── C 긴 링크 ──────────────────────────────────── */
    step = 'C';
    await page.goto(`${BASE}/#/plan/plan_a`, { waitUntil: 'domcontentloaded' });
    await wait(page, 2600);
    await clickTest(page, 'plan-share');
    await wait(page, 1600);
    const longLink = (await page.getByTestId('share-link-text').first().getAttribute('title')) ?? '';
    rec('C 링크', '긴 일정 링크 1800자 이하', longLink.length > 0 && longLink.length <= 1800, `${longLink.length}자`);
    rec('C 링크', '900자 초과 안내 노출', (await cnt(page, 'share-link-long-hint')) === 1, `link=${longLink.length}`);
    rec('C 링크', '링크 길이 안내 문구 표시', (await has(page, 'link is long')) || (await has(page, 'only part shows here')) || (await has(page, '장소가 많아 링크가 길어요')), '');
    const longGuestCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'en-US', timezoneId: 'Asia/Seoul' });
    const longGuest = await longGuestCtx.newPage();
    await longGuest.goto(longLink, { waitUntil: 'domcontentloaded' });
    await wait(longGuest, 2800);
    const longGuestText = await body(longGuest);
    rec('C 링크', '받는 화면: 잘림 안내', (await cnt(longGuest, 'share-link-truncated-banner')) === 1 || /not in this link|could not fit/.test(longGuestText), longGuestText.slice(0, 120));
    rec('C 링크', '받는 화면: 열림·크래시 없음', longGuestText.includes('도톤보리') || longGuestText.includes('오사카 맛집'), longGuestText.slice(0, 80));
    await longGuest.screenshot({ path: path.join(ROOT, 'v239_07_share_long.png') });
    await longGuestCtx.close();
    await page.keyboard.press('Escape');
    await wait(page, 400);

    /* ── D 오프라인 ─────────────────────────────────── */
    step = 'D';
    await page.goto(`${BASE}/#/`, { waitUntil: 'load' });
    await wait(page, 2800);
    const sw = await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.getRegistration();
      return { active: Boolean(reg?.active), state: reg?.active?.state };
    });
    rec('D 오프라인', '서비스워커 활성', sw.active && sw.state === 'activated', JSON.stringify(sw));
    await ko.context.setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded' }).catch(() => undefined);
    await wait(page, 2600);
    const offHome = await body(page);
    rec('D 오프라인', '오프라인 새로고침: 홈 렌더', (offHome.includes('MoaPlan') || offHome.includes('모아플랜')) && offHome.length > 100, offHome.slice(0, 80));
    rec('D 오프라인', '오프라인에도 일정 카드', (await cnt(page, 'plan-card')) + (await cnt(page, 'home-hero')) >= 1, '');
    await page.screenshot({ path: path.join(ROOT, 'v239_08_offline_home.png') });
    await ko.context.setOffline(false);
    await wait(page, 800);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await wait(page, 2400);
    rec('D 오프라인', '재연결 후 정상 로드', ((await has(page, 'MoaPlan')) || (await has(page, '모아플랜'))) && !(await has(page, '오프라인 상태예요')), '');

    /* ── E 시트 뒤로가기·저장 연타 ──────────────────── */
    step = 'E';
    const ek = await newContext(browser, 'ko');
    page = ek.page;
    await page.goto(`${BASE}/#/plan/plan_a`, { waitUntil: 'domcontentloaded' });
    await wait(page, 2400);
    await dismissTour(page);
    await clickTest(page, 'plan-share');
    await wait(page, 1000);
    rec('E 시트', '공유 시트 열림', (await has(page, 'Share this plan')) || (await has(page, '일정 공유')), '');
    await page.goBack();
    await wait(page, 900);
    const afterBack = await body(page);
    rec('E 시트', '뒤로가기: 일정 화면 유지', afterBack.includes('Day 1') || afterBack.includes('Timeline'), afterBack.slice(0, 80));
    rec('E 시트', '뒤로가기: 시트 닫힘', !(afterBack.includes('Share this plan') || afterBack.includes('일정 공유')), '');
    // 장소 추가 연타
    const beforeAdd = await page.locator('[data-testid="timeline-item"]').count().catch(() => 0);
    await clickTest(page, 'timeline-add-memo');
    await wait(page, 900);
    const memoSheet = await body(page);
    rec('E 시트', '메모 시트 열림', (await cnt(page, 'memo-text')) === 1, memoSheet.slice(0, 90));
    await page.getByTestId('memo-text').fill('연타 메모');
    await page.getByTestId('memo-save').dblclick().catch(() => undefined);
    await wait(page, 2000);
    await clickTest(page, 'plan-subtab-timeline');
    await wait(page, 900);
    const dupCount = await page.getByText('연타 메모', { exact: false }).count().catch(() => 0);
    rec('E 시트', '저장 연타에도 1건', dupCount === 1, `count=${dupCount} (before items ${beforeAdd})`);

    /* ── F 생활형 ──────────────────────────────────── */
    step = 'F';
    const fk = await newContext(browser, 'ko');
    page = fk.page;
    await page.goto(`${BASE}/#/plan/plan_day`, { waitUntil: 'domcontentloaded' });
    await wait(page, 2200);
    await dismissTour(page);
    await clickTest(page, 'plan-share');
    await wait(page, 1200);
    const daySummary = await txt(page, 'summary-preview');
    rec('F 생활', '당일치기 요약 당일 표기', (daySummary.includes('당일') || daySummary.includes('Day trip')) && daySummary.includes('Day 1'), daySummary.slice(0, 100));
    await page.keyboard.press('Escape');
    await wait(page, 400);
    await page.goto(`${BASE}/#/plan/plan_long`, { waitUntil: 'domcontentloaded' });
    await wait(page, 2400);
    await dismissTour(page);
    const dayTabs = await page.locator('[data-day]').count();
    rec('F 생활', '30일 Day 탭 30개', dayTabs === 30, `${dayTabs}개`);
    await clickTest(page, 'plan-share');
    await wait(page, 1400);
    if ((await cnt(page, 'summary-preview')) === 0) {
      await page.keyboard.press('Escape');
      await wait(page, 500);
      await clickTest(page, 'plan-share');
      await wait(page, 1400);
    }
    const longSummary = await txt(page, 'summary-preview');
    rec('F 생활', '30일 요약 Day 30', longSummary.includes('Day 30'), '');
    rec('F 생활', '30일 요약 29박 30일', longSummary.includes('29박 30일') || longSummary.includes('29 nights'), longSummary.slice(0, 80));
    await page.keyboard.press('Escape');
    await wait(page, 500);
    await page.goto(`${BASE}/#/plan/plan_a`, { waitUntil: 'domcontentloaded' });
    await wait(page, 2400);
    await dismissTour(page);
    await clickTest(page, 'plan-subtab-split');
    await wait(page, 1800);
    const splitText = await body(page);
    rec('F 생활', '8인 정산 화면 표시', /8인|친구8|8명/.test(splitText) || splitText.includes('친구8'), splitText.slice(0, 100));
    const balances = await page.locator('[data-testid="split-balance"]').allInnerTexts().catch(() => []);
    rec('F 생활', '정산 잔액 행 표시', balances.length >= 1 || /₩|원/.test(splitText), `rows=${balances.length}`);
    await page.screenshot({ path: path.join(ROOT, 'v239_09_split_group.png') });
    rec('F 생활', '정산 화면 NaN 없음', !splitText.includes('NaN'), '');

    /* ── 오류 ─────────────────────────────────────── */
    const realErrors = pageErrors.filter((t) => !/IntersectionObserver/.test(t));
    rec('errors', '치명적 페이지 오류 없음', realErrors.length === 0, realErrors.join(' | ').slice(0, 300));
    rec('errors', '예상 밖 콘솔 오류 없음', consoleErrors.length === 0, consoleErrors.join(' | ').slice(0, 300));

    await en.context.close();
    await ko.context.close();
    await ek.context.close();
    await fk.context.close();
  } catch (error) {
    rec('run', '검증 실행', false, String(error instanceof Error ? error.stack ?? error.message : error).slice(0, 600));
  } finally {
    const out = { version: 'v23.9', total: results.length, passed: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok).length, results, consoleErrors, pageErrors };
    writeFileSync(path.join(ROOT, 'qa-results', 'v239-ui.json'), JSON.stringify(out, null, 1));
    console.log(`\nUI ${out.total}건 · 통과 ${out.passed} · 실패 ${out.failed}`);
    await browser.close();
    if (server) await server.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
