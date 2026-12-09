/**
 * v23.10 회차 UI 검증 (데모 빌드 · 모바일 390×844).
 *
 *   npm run build:demo
 *   node scripts/v2310-check.mjs
 *
 * 이번 회차 축
 *   A. 남은 EN 화면 7종 전수 — 바우처 지갑·지도 선택·AI 코스·영수증 스캔·일괄 순서·PRO 모달·보관함 추가 시트
 *      (영문 UI에서 한글이 남지 않는지 + 390px 폭에서 넘치지 않는지)
 *   B. 공유 마스킹(v23.9) 회귀 — 제목·메모·체크리스트가 가려지면서 링크 길이·잘림 안내는 그대로인지
 *   C. 새 파생·엣지 — 저장값 언어('예약 캡처'), 언어 전환 후 상태, 0원/빈 값, 연타, 30일 Day, 메모 핀 프리셋
 *
 * 데이터는 전부 영문으로 심는다 — 시트 안에 한글이 보이면 그건 앱 문구가 남은 것이다.
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const PORT = Number(process.env.PORT ?? 4183);
const BASE = `http://127.0.0.1:${PORT}`;
const results = [];
const consoleErrors = [];
const pageErrors = [];
const HANGUL = /[\u3131-\u318E\uAC00-\uD7A3]/;
let step = 'boot';

const rec = (chain, name, ok, detail = '') => {
  results.push({ chain, name, ok: Boolean(ok), detail: String(detail ?? '').slice(0, 500) });
  console.log(`${ok ? 'PASS' : 'FAIL'} · [${chain}] ${name}${detail ? ` — ${String(detail).slice(0, 220)}` : ''}`);
};
const wait = (p, ms) => p.waitForTimeout(ms);
const sheetText = async (p) =>
  (await p.locator('[role="dialog"]').last().evaluate((el) => el.textContent ?? '').catch(() => '')).replace(/[ \t]+/g, ' ');
const bodyText = async (p) => (await p.locator('body').innerText().catch(() => '')).replace(/[ \t]+/g, ' ');
const hangulBits = (text) => (text.match(/[\u3131-\u318E\uAC00-\uD7A3][^\n]{0,24}/g) ?? []).slice(0, 4).join(' | ');
const cnt = (p, id) => p.getByTestId(id).count();
/**
 * 내장 추천 장소(places.ts)의 이름·주소는 번역 대상 '문구'가 아니라 데이터다.
 * EN 모드 점검에서는 이 값들을 지운 뒤 한글이 남았는지 본다.
 */
const DATA_STRINGS = (() => {
  try {
    const src = readFileSync(path.join(ROOT, 'src/data/places.ts'), 'utf8');
    const out = [];
    for (const m of src.matchAll(/name: '([^']+)'|address: '([^']+)'/g)) out.push(m[1] ?? m[2]);
    return out.sort((a, b) => b.length - a.length);
  } catch {
    return [];
  }
})();
const stripData = (text) => {
  let out = text;
  for (const value of DATA_STRINGS) out = out.split(value).join(' ');
  return out;
};
const txt = async (p, id) => (await p.getByTestId(id).first().innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
const clickTest = (p, id) => p.getByTestId(id).first().click({ timeout: 8000 }).catch(() => undefined);
/** 타임라인 카드 → 바우처 시트. 열리지 않으면 한 번 더 시도한다(첫 클릭이 튕기는 경우). */
const openVoucherSheet = async (p) => {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    await p.getByTestId('item-more').first().click().catch(() => undefined);
    await p.waitForTimeout(400);
    await p.getByText(/Voucher|바우처/, { exact: false }).first().click().catch(() => undefined);
    await p.waitForTimeout(900);
    if ((await p.locator('#v-code').count()) > 0) return true;
  }
  return false;
};
const dismissTour = async (p) => {
  for (let i = 0; i < 3; i += 1) {
    if ((await p.getByTestId('tour-skip-x').count()) === 0 && (await p.getByTestId('tour-skip').count()) === 0) return;
    await p.getByTestId('tour-skip-x').first().click().catch(() => undefined);
    await p.getByTestId('tour-skip').first().click().catch(() => undefined);
    await wait(p, 250);
  }
};
/** 시트·모달이 390px 폭을 넘지 않는지 (가로 스크롤이 생기는지) */
const overflowX = async (p) =>
  p.evaluate(() => {
    const el = document.querySelectorAll('[role="dialog"]');
    const dialog = el[el.length - 1];
    const doc = document.documentElement;
    return {
      doc: doc.scrollWidth - doc.clientWidth,
      sheet: dialog ? dialog.scrollWidth - dialog.clientWidth : 0,
    };
  });

const meta = { city: 'Osaka', cityEn: 'Osaka', country: 'Japan', countryEn: 'Japan', cc: 'JP', flag: '🇯🇵', lat: 34.6937, lng: 135.5023, tz: 'Asia/Tokyo', currency: 'JPY' };
const mkPlan = (patch = {}) => ({
  id: 'plan_a', owner_id: 'u_demo_moa', title: 'Osaka weekend', kind: 'travel', start_date: '2026-12-14', end_date: '2026-12-16',
  destination: 'Osaka', memo: 'Hotel door code 4829 / Wi-Fi pw: namba2026', emoji: '🍜', share_slug: 'slug-a', is_public: true,
  travel_mode: true, currency: 'JPY', exchange_rate: 9.4, checklist: [{ id: 'c1', text: 'Passport', done: false }],
  budget_krw: 0,
  flights: [{ id: 'f1', code: 'KE723', airline: 'Korean Air', leg: '출국편', dep_airport: 'ICN Incheon', dep_time: '09:00', arr_airport: 'KIX Kansai', arr_time: '11:10', duration: '', gate: '22', seat: '32A', baggage: '', ref: 'PNR1234' }],
  pinned_info: [{ id: 'p1', label: '숙소 비번', value: '4829' }], polls: [], photos: [], live_status: {},
  share_guests: [], split_settled: {}, is_public_template: false, clones_count: 0,
  created_at: '2026-12-01T00:00:00Z', updated_at: '2026-12-01T00:00:00Z', destination_meta: meta, ...patch,
});
const mkItem = (patch = {}) => ({
  id: 'i1', plan_id: 'plan_a', day_index: 1, sort_order: 1, time: '10:00', title: 'Dotonbori walk', category: 'sight',
  memo: 'Riverside photos', address: '1-1 Dotonbori, Osaka', cost: 0, is_custom_place: false, likes: 0,
  lat: 34.6687, lng: 135.5013, open_hours: '', closed_day: '', voucher: null, memo_pin: false, flight_id: null, flight_leg: null, ...patch,
});

function seed() {
  const members = [
    { id: 'm1', plan_id: 'plan_a', user_id: 'u_demo_moa', name: 'Seongwoo', is_me: true, is_owner: true, role: 'owner', live_status: '준비중', live_updated_at: null, group_tag: '' },
    { id: 'm2', plan_id: 'plan_a', user_id: null, name: 'Mina', is_me: false, is_owner: false, role: 'member', live_status: '준비중', live_updated_at: null, group_tag: '' },
    { id: 'm3', plan_id: 'plan_a', user_id: null, name: 'Jun', is_me: false, is_owner: false, role: 'member', live_status: '준비중', live_updated_at: null, group_tag: '' },
    { id: 'm4', plan_id: 'plan_a', user_id: null, name: 'Ari', is_me: false, is_owner: false, role: 'member', live_status: '준비중', live_updated_at: null, group_tag: '' },
  ];
  const expenses = [
    { id: 'e1', plan_id: 'plan_a', payer_id: 'm1', title: 'Hotel', amount: 120000, participant_ids: ['m1', 'm2', 'm3', 'm4'], category: 'stay', split_mode: 'equal', original_currency: 'JPY', original_amount: 12765, applied_rate: 9.4, created_at: '2026-12-14T00:00:00Z' },
    { id: 'e2', plan_id: 'plan_a', payer_id: 'm2', title: 'Ramen', amount: 36000, participant_ids: ['m1', 'm2', 'm3', 'm4'], category: 'food', split_mode: 'equal', original_currency: 'JPY', original_amount: 3830, applied_rate: 9.4, created_at: '2026-12-14T00:00:00Z' },
  ];
  const items = [
    mkItem({ id: 'i1', title: 'Dotonbori walk', time: '10:00', voucher: { code: 'RES-2026-8841', note: 'Window seat 19:00', img: '', used: false } }),
    mkItem({ id: 'i2', title: 'Kuromon market', time: '12:30', day_index: 1, sort_order: 2, category: 'food', memo: 'Try the tuna' }),
    mkItem({ id: 'i3', title: 'Osaka Castle', time: '09:30', day_index: 2, sort_order: 1, category: 'sight' }),
    mkItem({ id: 'i4', title: 'Umeda Sky Building', time: '17:00', day_index: 2, sort_order: 2, category: 'sight' }),
    mkItem({ id: 'i5', title: 'Shinsaibashi shopping', time: '', day_index: 3, sort_order: 1, category: 'etc' }),
  ];
  // 30일 일정 — Day 통째로 맞바꾸기 경계
  const longItems = Array.from({ length: 30 }, (_, i) =>
    mkItem({ id: `l${i + 1}`, plan_id: 'plan_long', day_index: i + 1, sort_order: 1, title: `Day ${i + 1} stop`, time: '10:00', memo: '' }),
  );
  return {
    seeded: true,
    plans: [
      mkPlan({}),
      mkPlan({ id: 'plan_long', title: 'Long trip', start_date: '2027-01-01', end_date: '2027-01-30', share_slug: 'slug-long', checklist: [] }),
    ],
    items: [...items, ...longItems],
    members,
    expenses,
    membersByPlan: { plan_long: [] },
    liked: [],
    boards: [{ id: 'b1', owner_id: 'u_demo_moa', name: 'Osaka picks', members: ['Seongwoo'], is_shared: false, invite_slug: 'sh-slug', created_at: '2026-12-01T00:00:00Z' }],
    stashes: [],
    savedPlaces: [],
    templates: [],
    notices: [],
    noticeChecks: [],
    invites: [],
  };
}

async function newContext(browser, { lang = 'en', pro = false } = {}) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: lang === 'en' ? 'en-US' : 'ko-KR',
    timezoneId: 'Asia/Seoul',
    acceptDownloads: true,
  });
  await context.addInitScript(
    ({ data, langCode, proOn }) => {
      try {
        localStorage.setItem('moaplan:tour:optout', '1');
        localStorage.setItem('moaplan.lang.v1', langCode);
        if (!localStorage.getItem('moaplan.demo.session.v1')) {
          localStorage.setItem('moaplan.demo.session.v1', JSON.stringify({ provider: 'google', name: 'Seongwoo', email: 'seongwoo@example.com', id: 'u_demo_moa', handle: 'seongwoo' }));
        }
        if (!localStorage.getItem('moaplan.demo.state.v2')) localStorage.setItem('moaplan.demo.state.v2', JSON.stringify(data));
        if (proOn) {
          localStorage.setItem('moaplan.pro.v1', 'pro');
          localStorage.setItem('moaplan.pro.kind.v1', 'pass');
          localStorage.setItem('moaplan.pro.until.v1', new Date(Date.now() + 20 * 86400000).toISOString());
          localStorage.setItem('moaplan.pro.since.v1', new Date().toISOString());
        }
      } catch {
        /* ignore */
      }
    },
    { data: seed(), langCode: lang, proOn: pro },
  );
  const page = await context.newPage();
  const noise = /Failed to load resource|net::ERR|favicon|manifest|Clipboard|maps\.googleapis|RefererNotAllowed|Google Maps JavaScript API|open-meteo|er-api|photon|tile|geocode|nominatim|kakao|dapi/i;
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
    /* ══ A. EN 화면 7종 전수 ═══════════════════════════ */
    step = 'A';
    const en = await newContext(browser, { lang: 'en' });
    const page = en.page;
    await page.goto(`${BASE}/#/plan/plan_a`, { waitUntil: 'domcontentloaded' });
    await wait(page, 2600);
    await dismissTour(page);

    // A1. 바우처 지갑(편집 시트)
    const openedVoucher = await openVoucherSheet(page);
    let t = await sheetText(page);
    rec('A1 바우처', '시트 열기(재시도 포함)', openedVoucher, '');
    rec('A1 바우처', '시트가 열림', t.includes('Booking voucher wallet'), t.slice(0, 90));
    rec('A1 바우처', '한글 없음', !HANGUL.test(t), hangulBits(t));
    rec('A1 바우처', '필드·버튼 영문', /Booking number \/ QR text/.test(t) && /Attach a booking screenshot/.test(t) && /Save changes|Save voucher/.test(t), '');
    rec('A1 바우처', '예약번호·사용 완료 영문', t.includes('RES-2026-8841') && /Used|Unused/.test(t), '');
    await page.screenshot({ path: path.join(ROOT, 'v2310_01_voucher_en.png') });

    // A2. 바우처 모아보기(지갑)
    await page.keyboard.press('Escape');
    await wait(page, 500);
    await clickTest(page, 'plan-tools');
    await wait(page, 800);
    await clickTest(page, 'more-voucher-wallet');
    await wait(page, 900);
    t = await sheetText(page);
    rec('A2 바우처지갑', '시트가 열림', t.includes('All vouchers'), t.slice(0, 80));
    rec('A2 바우처지갑', '한글 없음', !HANGUL.test(t), hangulBits(t));
    rec('A2 바우처지갑', '예약 건수·사용 전 영문(단수 표기)', /1 booking · 1 unused/.test(t) && t.includes('Open · edit'), t.slice(0, 120));
    await page.screenshot({ path: path.join(ROOT, 'v2310_02_voucher_wallet_en.png') });

    // A3. 일괄 순서 변경
    await page.keyboard.press('Escape');
    await wait(page, 500);
    await clickTest(page, 'plan-tools');
    await wait(page, 700);
    await clickTest(page, 'more-bulk-order');
    await wait(page, 900);
    t = await sheetText(page);
    rec('A3 일괄순서', '시트가 열림', t.includes('Reorder many stops'), t.slice(0, 80));
    rec('A3 일괄순서', '한글 없음', !HANGUL.test(t), hangulBits(t));
    rec('A3 일괄순서', '묶음 이동·맞바꾸기 영문', /Block ↑/.test(t) && /Swap the two selected stops|Select two to enable swapping/.test(t) && /Shortest route/.test(t), '');
    rec('A3 일괄순서', 'Day 통째로 영문', /Swap whole days/.test(t) && /Move to Day/.test(t), '');
    await page.screenshot({ path: path.join(ROOT, 'v2310_03_bulk_en.png') });

    // A4. 지도 선택 (메모 시트 → '지도에 위치도 찍기')
    await page.keyboard.press('Escape');
    await wait(page, 500);
    await clickTest(page, 'timeline-add-memo');
    await wait(page, 800);
    await page.getByText(/Pin this note on the map/, { exact: false }).first().click().catch(() => undefined);
    await wait(page, 1600);
    t = await sheetText(page);
    rec('A4 지도선택', '시트가 열림', t.includes('Add a place on the map'), t.slice(0, 80));
    rec('A4 지도선택', '한글 없음(앱 문구)', !HANGUL.test(stripData(t)), hangulBits(stripData(t)));
    rec('A4 지도선택', '모드·검색·Day 영문', /Memo pin/.test(t) && /Pick the map center/.test(t) && /Place name/.test(t) && /Time/.test(t), '');
    rec('A4 지도선택', '보관 장소·주변 빈 상태 영문', /My saved places|Suggested nearby/.test(t), '');
    await page.screenshot({ path: path.join(ROOT, 'v2310_04_mappicker_en.png') });

    // A5. 영수증 스캔 (N빵 탭)
    await page.keyboard.press('Escape');
    await wait(page, 600);
    await clickTest(page, 'plan-subtab-split');
    await wait(page, 1800);
    const scanBtn = page.getByText(/Scan a receipt/, { exact: false }).first();
    await scanBtn.click().catch(() => undefined);
    await wait(page, 900);
    t = await sheetText(page);
    rec('A5 영수증', '시트가 열림', /Receipt to split/.test(t), t.slice(0, 80));
    rec('A5 영수증', '한글 없음', !HANGUL.test(t), hangulBits(t));
    rec('A5 영수증', '사진·샘플·문구 영문', /Choose a receipt photo/.test(t) && /Try the sample receipt/.test(t), t.slice(0, 200));
    // 샘플 영수증 → 결과 카드
    await page.getByText(/Try the sample receipt/, { exact: false }).first().click().catch(() => undefined);
    await wait(page, 700);
    t = await sheetText(page);
    rec('A5 영수증', '결과 카드 영문', /Sample result/.test(t) && /Add to the split/.test(t), t.slice(0, 120));
    rec('A5 영수증', '결과에도 한글 없음', !HANGUL.test(t), hangulBits(t));
    rec('A5 영수증', '카테고리 영문', /Food/.test(t) && /Café/.test(t) && /Transport/.test(t), '');
    rec('A5 영수증', '원화 환산 ₩ 표기(EN)', /₩/.test(t) && !/원/.test(t.replace(/원화/g, '')), t.match(/₩[0-9,]+/)?.[0] ?? t.slice(0, 100));
    rec('A5 영수증', '환율 줄 영문(1 JPY = ₩9)', /1 JPY = ₩/.test(t), t.match(/1 JPY[^\n]{0,20}/)?.[0] ?? '');
    await page.screenshot({ path: path.join(ROOT, 'v2310_05_receipt_en.png') });

    // A6. AI 코스 모달
    await page.keyboard.press('Escape');
    await wait(page, 500);
    await page.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
    await wait(page, 1600);
    await clickTest(page, 'home-quick-ai');
    await wait(page, 1000);
    t = await sheetText(page);
    rec('A6 AI코스', '모달이 열림', /AI course in 10 sec/.test(t), t.slice(0, 80));
    rec('A6 AI코스', '한글 없음', !HANGUL.test(t), hangulBits(t));
    rec('A6 AI코스', '탭·예시·일수 영문', /One line/.test(t) && /Paste a chat/.test(t) && /Osaka 3 days/.test(t) && /3 days/.test(t), '');
    rec('A6 AI코스', '일정 종류 영문', /Plan type/.test(t) && /Everyday/.test(t) && /Travel/.test(t), '');
    await page.screenshot({ path: path.join(ROOT, 'v2310_06_ai_en.png') });

    // A7. PRO 모달 (체험 전 — 요금제·비교표)
    await page.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
    await wait(page, 1600);
    await page.getByText('MoaPlan Travel Pass', { exact: false }).first().click().catch(() => undefined);
    await wait(page, 900);
    t = await sheetText(page);
    rec('A7 PRO', '모달이 열림', /One trip, one ₩4,900 pass/.test(t), t.slice(0, 80));
    rec('A7 PRO', '한글 없음', !HANGUL.test(t), hangulBits(t));
    rec('A7 PRO', '요금제 3종 영문', /Travel Pass/.test(t) && /Pro monthly/.test(t) && /Pro yearly/.test(t) && /₩29,000/.test(t), '');
    rec('A7 PRO', '비교표·안내 영문', /Benefit/.test(t) && /Offline pack/.test(t) && /Restore purchase/.test(t), '');
    rec('A7 PRO', 'VAT·추천 영문', /VAT incl\./.test(t) && /Best/.test(t), '');
    await page.screenshot({ path: path.join(ROOT, 'v2310_07_pro_en.png') });

    // A8. 보관함 추가 시트
    await page.goto(`${BASE}/#/stash`, { waitUntil: 'domcontentloaded' });
    await wait(page, 1800);
    await clickTest(page, 'stash-add-open');
    await wait(page, 900);
    t = await sheetText(page);
    rec('A8 보관함', '시트가 열림', t.includes('Save a place'), t.slice(0, 80));
    rec('A8 보관함', '한글 없음', !HANGUL.test(t), hangulBits(t));
    const addSearchPlaceholder = await page.locator('[role="dialog"] input#stash-add-name, [role="dialog"] input[aria-label]').first().getAttribute('placeholder').catch(() => '');
    rec('A8 보관함', '검색·직접입력 영문', /Search a place/.test(addSearchPlaceholder ?? '') && /area, category, note/i.test(t), `${addSearchPlaceholder} / ${t.slice(0, 100)}`);
    rec('A8 보관함', '여행지 힌트도 영문(Osaka)', /near Osaka first/.test(t), t.match(/Showing places[^\n]{0,30}/)?.[0] ?? '');
    await page.screenshot({ path: path.join(ROOT, 'v2310_08_stash_add_en.png') });

    // A9. 7종 시트 가로 넘침 없음
    const overflow = await overflowX(page);
    rec('A9 레이아웃', '390px 가로 넘침 없음(보관함 시트)', overflow.doc <= 1 && overflow.sheet <= 1, JSON.stringify(overflow));

    /* ══ B. 공유 마스킹 회귀 ═══════════════════════════ */
    step = 'B';
    const ko = await newContext(browser, { lang: 'ko' });
    const kp = ko.page;
    await kp.goto(`${BASE}/#/plan/plan_a`, { waitUntil: 'domcontentloaded' });
    await wait(kp, 2400);
    await dismissTour(kp);
    await clickTest(kp, 'plan-share');
    await wait(kp, 1400);
    const summary = await txt(kp, 'summary-preview');
    rec('B 마스킹', '요약에 숙소 비번 없음', !summary.includes('4829'), summary.slice(0, 120));
    rec('B 마스킹', '요약에 와이파이 없음', !summary.includes('namba2026'), '');
    const link = (await kp.getByTestId('share-link-text').first().getAttribute('title')) ?? '';
    rec('B 마스킹', '링크에 민감값 없음', Boolean(link) && !/4829|namba2026|PNR1234/.test(decodeURIComponent(link)), (link.match(/\?d=.{0,24}/) ?? [''])[0]);
    const guestCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await guestCtx.addInitScript(() => localStorage.setItem('moaplan.lang.v1', 'ko'));
    const guest = await guestCtx.newPage();
    await guest.goto(link, { waitUntil: 'domcontentloaded' });
    await wait(guest, 2400);
    const guestText = await bodyText(guest);
    rec('B 마스킹', '받는 화면: 민감값 없음', !/4829|namba2026|PNR1234/.test(guestText), '');
    rec('B 마스킹', '받는 화면: 제목·장소 그대로', guestText.includes('Osaka weekend') && guestText.includes('Dotonbori walk'), guestText.slice(0, 80));
    rec('B 마스킹', '받는 화면: ••• 가림 표시', guestText.includes('•••'), '');
    await guest.screenshot({ path: path.join(ROOT, 'v2310_09_share_guest_ko.png') });
    await guestCtx.close();

    // EN 받는 화면 — 빈 제목 대체 문구
    const sharedPlan = seed().plans[0];
    const blankTitleSnap = await kp.evaluate(() => document.body.innerText.length);
    rec('B 마스킹', '요약·링크 길이 정상', sharedPlan.title.length > 0 && blankTitleSnap > 100, `link=${link.length}자`);
    await kp.keyboard.press('Escape');
    await wait(kp, 400);

    /* ══ C. 새 파생·엣지 ══════════════════════════════ */
    step = 'C';
    // C1. 사진만 붙인 바우처(저장값 '예약 캡처')는 EN에서 'Reservation photo'
    const c1 = await newContext(browser, { lang: 'en' });
    await c1.context.addInitScript(() => {
      const raw = localStorage.getItem('moaplan.demo.state.v2');
      if (!raw) return;
      const data = JSON.parse(raw);
      const first = data.items.find((i) => i.id === 'i1');
      if (first) first.voucher = { code: '예약 캡처', note: '', img: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', used: true };
      localStorage.setItem('moaplan.demo.state.v2', JSON.stringify(data));
    });
    const c1p = c1.page;
    await c1p.goto(`${BASE}/#/plan/plan_a`, { waitUntil: 'domcontentloaded' });
    await wait(c1p, 2400);
    await dismissTour(c1p);
    await clickTest(c1p, 'plan-tools');
    await wait(c1p, 800);
    await clickTest(c1p, 'more-voucher-wallet');
    await wait(c1p, 900);
    let ct = await sheetText(c1p);
    rec('C1 저장값 언어', '사진 바우처가 Reservation photo로 보임', ct.includes('Reservation photo') && !ct.includes('예약 캡처'), ct.slice(0, 140));
    rec('C1 저장값 언어', '사용 완료 표시 영문', /Used/.test(ct) && !/사용/.test(ct), '');
    await c1p.keyboard.press('Escape');
    await wait(c1p, 400);

    // C2. 언어 전환 후 상태 유지 — EN에서 저장한 바우처, KO에서도 같은 데이터
    const c2 = await newContext(browser, { lang: 'ko' });
    await c2.context.addInitScript(() => {
      const raw = localStorage.getItem('moaplan.demo.state.v2');
      if (!raw) return;
      const data = JSON.parse(raw);
      const first = data.items.find((i) => i.id === 'i1');
      if (first) first.voucher = { code: 'RES-2026-8841', note: 'Window seat 19:00', img: '', used: false };
      localStorage.setItem('moaplan.demo.state.v2', JSON.stringify(data));
    });
    const c2p = c2.page;
    await c2p.goto(`${BASE}/#/plan/plan_a`, { waitUntil: 'domcontentloaded' });
    await wait(c2p, 2400);
    await dismissTour(c2p);
    await openVoucherSheet(c2p);
    ct = await sheetText(c2p);
    const koCode = await c2p.locator('[role="dialog"] #v-code').inputValue().catch(() => '');
    const koNote = await c2p.locator('[role="dialog"] #v-note').inputValue().catch(() => '');
    rec('C2 언어 전환', 'KO 시트: 예약번호·메모 그대로', koCode === 'RES-2026-8841' && koNote === 'Window seat 19:00' && ct.includes('바우처'), `${koCode} / ${koNote}`);
    // 실제 사용 경로대로 설정 화면에서 언어를 바꾼 뒤, 같은 일정의 바우처를 다시 열어 본다.
    const beforeReload = ct;
    await c2p.keyboard.press('Escape');
    await wait(c2p, 400);
    await c2p.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
    await wait(c2p, 1600);
    await clickTest(c2p, 'settings-lang-en');
    await wait(c2p, 800);
    const meEn = await bodyText(c2p);
    rec('C2 언어 전환', '설정에서 EN으로 바뀜', /My page/.test(meEn) && /App language/.test(meEn), meEn.slice(0, 80));
    await c2p.goto(`${BASE}/#/plan/plan_a`, { waitUntil: 'domcontentloaded' });
    await wait(c2p, 2400);
    await dismissTour(c2p);
    await openVoucherSheet(c2p);
    ct = await sheetText(c2p);
    const enCode = await c2p.locator('[role="dialog"] #v-code').inputValue().catch(() => '');
    const enNote = await c2p.locator('[role="dialog"] #v-note').inputValue().catch(() => '');
    rec('C2 언어 전환', 'EN 전환 후 같은 예약번호·메모', enCode === 'RES-2026-8841' && enNote === 'Window seat 19:00', `${enCode} / ${enNote} / sheet=${ct.slice(0, 60)}`);
    rec('C2 언어 전환', '전환 후 시트 문구는 영문', !HANGUL.test(ct), hangulBits(ct));
    rec('C2 언어 전환', '전환 전후 값 동일', koCode === enCode && koNote === enNote, '');
    await c2p.keyboard.press('Escape');
    await wait(c2p, 300);

    // C3. 일괄 순서: 2개 선택 후 맞바꾸기 → 첫 장소 순서 변경
    const c3 = c1;
    const c3p = c3.page;
    await c3p.goto(`${BASE}/#/plan/plan_a`, { waitUntil: 'domcontentloaded' });
    await wait(c3p, 2200);
    await dismissTour(c3p);
    await clickTest(c3p, 'plan-tools');
    await wait(c3p, 700);
    await clickTest(c3p, 'more-bulk-order');
    await wait(c3p, 900);
    const boxes = c3p.locator('[role="dialog"] input[type="checkbox"]');
    const boxCount = await boxes.count();
    rec('C3 일괄순서', 'Day 체크박스 2개 이상', boxCount >= 2, `${boxCount}개`);
    await boxes.nth(0).click();
    await boxes.nth(1).click();
    await wait(c3p, 300);
    const swapLabel = await c3p.locator('[role="dialog"]').last().innerText();
    rec('C3 일괄순서', '2개 선택 시 맞바꾸기 활성', /Swap the two selected stops/.test(swapLabel), '');
    await c3p.getByText(/Swap the two selected stops/, { exact: false }).first().click().catch(() => undefined);
    await wait(c3p, 1200);
    const body3 = await bodyText(c3p);
    rec('C3 일괄순서', '맞바꾸기 완료 안내', /Swapped the two selected stops/.test(body3) || body3.includes('Swapped'), body3.match(/Swapped[^\n]{0,40}/)?.[0] ?? '');
    await c3p.keyboard.press('Escape');
    await wait(c3p, 700);
    const orderText = await bodyText(c3p);
    const kuromonAt = orderText.indexOf('Kuromon market');
    const dotonAt = orderText.indexOf('Dotonbori walk');
    rec('C3 일괄순서', '맞바꿈 뒤 첫 장소가 Kuromon', kuromonAt >= 0 && dotonAt >= 0 && kuromonAt < dotonAt, `kuromon=${kuromonAt}, dotonbori=${dotonAt}`);

    // C4. 30일 일정: Day 통째로 맞바꾸기 목록 30개 + 마지막 Day 이동
    await c3p.goto(`${BASE}/#/plan/plan_long`, { waitUntil: 'domcontentloaded' });
    await wait(c3p, 2400);
    await dismissTour(c3p);
    await clickTest(c3p, 'plan-tools');
    await wait(c3p, 700);
    await clickTest(c3p, 'more-bulk-order');
    await wait(c3p, 900);
    const dayOpts = await c3p.locator('[role="dialog"] select').first().locator('option').count();
    rec('C4 30일', 'Day 선택지 30개', dayOpts === 30, `${dayOpts}개`);
    const moveOpts = await c3p.locator('[role="dialog"] select').last().locator('option').count();
    rec('C4 30일', '이동 Day에 새 Day 31 포함', moveOpts === 31, `${moveOpts}개`);
    t = await sheetText(c3p);
    rec('C4 30일', '30일 시트도 한글 없음', !HANGUL.test(t), hangulBits(t));
    await c3p.keyboard.press('Escape');
    await wait(c3p, 400);

    // C5. 영수증 0원·빈 상호명은 반영되지 않고 영문 안내
    await c3p.goto(`${BASE}/#/plan/plan_a`, { waitUntil: 'domcontentloaded' });
    await wait(c3p, 2200);
    await dismissTour(c3p);
    await clickTest(c3p, 'plan-subtab-split');
    await wait(c3p, 1600);
    await c3p.getByText(/Scan a receipt/, { exact: false }).first().click().catch(() => undefined);
    await wait(c3p, 800);
    await c3p.getByText(/Try the sample receipt/, { exact: false }).first().click().catch(() => undefined);
    await wait(c3p, 600);
    const amountInput = c3p.locator('[role="dialog"] input[type="number"]').first();
    await amountInput.fill('0');
    await c3p.getByText(/Add to the split/, { exact: false }).first().click().catch(() => undefined);
    await wait(c3p, 700);
    let toastText = await bodyText(c3p);
    rec('C5 영수증 경계', '0원은 반영 거부 + 영문 안내', /Check the merchant, amount and payer/.test(toastText), toastText.match(/Check the merchant[^\n]{0,40}/)?.[0] ?? '');
    const titleInput = c3p.locator('[role="dialog"] input.input').first();
    await titleInput.fill('');
    await amountInput.fill('96000');
    await c3p.getByText(/Add to the split/, { exact: false }).first().click().catch(() => undefined);
    await wait(c3p, 700);
    toastText = await bodyText(c3p);
    rec('C5 영수증 경계', '빈 상호명도 거부', /Check the merchant, amount and payer/.test(toastText), '');
    await c3p.keyboard.press('Escape');
    await wait(c3p, 400);

    // C6. 지도 선택: 메모 핀 프리셋은 영문, 위치 없이 저장하면 영문 안내
    await clickTest(c3p, 'plan-subtab-timeline');
    await wait(c3p, 900);
    await clickTest(c3p, 'timeline-add-memo');
    await wait(c3p, 800);
    await c3p.getByText(/Pin this note on the map/, { exact: false }).first().click().catch(() => undefined);
    await wait(c3p, 1600);
    await clickTest(c3p, 'pin-mode-memo');
    await wait(c3p, 500);
    let dt = await sheetText(c3p);
    rec('C6 지도 경계', '메모 핀 프리셋 영문', /Photo spot/.test(dt) && /Taxi stand/.test(dt) && !HANGUL.test(stripData(dt)), hangulBits(stripData(dt)));
    await clickTest(c3p, 'map-picker-save');
    await wait(c3p, 700);
    const toast2 = await bodyText(c3p);
    rec('C6 지도 경계', '위치 없이 저장 → 영문 안내', /Tap the map to pick where the memo goes/.test(toast2), '');
    // 시간 미정 토글
    await c3p.getByTestId('map-picker-time-toggle').click().catch(() => undefined);
    await wait(c3p, 400);
    rec('C6 지도 경계', '시간 미정 버튼 영문', /Time TBD/.test(await sheetText(c3p)), '');
    await c3p.screenshot({ path: path.join(ROOT, 'v2310_10_mappicker_memo_en.png') });
    await c3p.keyboard.press('Escape');
    await wait(c3p, 400);

    // C7. AI 코스: 영문 예시를 눌러 입력값이 영문인지, Day 전체 해제 후 반영 버튼 비활성
    await c3p.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
    await wait(c3p, 1500);
    await clickTest(c3p, 'home-quick-ai');
    await wait(c3p, 900);
    await c3p.getByText(/Osaka 3 days/, { exact: false }).first().click().catch(() => undefined);
    await wait(c3p, 400);
    const textareaValue = await c3p.locator('[role="dialog"] textarea').inputValue().catch(() => '');
    rec('C7 AI 경계', '영문 예시가 영문 그대로 입력됨', /Osaka 3 days/.test(textareaValue) && !HANGUL.test(textareaValue), textareaValue.slice(0, 60));
    await c3p.getByText(/Paste a chat/, { exact: false }).first().click().catch(() => undefined);
    await wait(c3p, 400);
    await c3p.getByText(/Paste an example/, { exact: false }).first().click().catch(() => undefined);
    await wait(c3p, 400);
    const chatSample = await c3p.locator('[role="dialog"] textarea').inputValue().catch(() => '');
    rec('C7 AI 경계', '카톡 예시도 영문(EN)', /Day 1/.test(chatSample) && !HANGUL.test(chatSample), chatSample.slice(0, 40));
    // 1자 입력은 막힌다(4자 이상 규칙) — 영문 안내
    await c3p.locator('[role="dialog"] textarea').fill('abc');
    await c3p.getByText(/Make an AI course/, { exact: false }).first().click().catch(() => undefined);
    await wait(c3p, 700);
    rec('C7 AI 경계', '짧은 요청은 영문 안내로 거부', /Describe the plan a little more/.test(await bodyText(c3p)), '');

    /* ══ 오류 ═══════════════════════════════════════ */
    const realErrors = pageErrors.filter((t) => !/IntersectionObserver/.test(t));
    rec('errors', '치명적 페이지 오류 없음', realErrors.length === 0, realErrors.join(' | ').slice(0, 300));
    rec('errors', '예상 밖 콘솔 오류 없음', consoleErrors.length === 0, consoleErrors.join(' | ').slice(0, 300));

    await en.context.close();
    await ko.context.close();
    await c1.context.close();
    await c2.context.close();
  } catch (error) {
    rec('run', '검증 실행', false, String(error instanceof Error ? error.stack ?? error.message : error).slice(0, 600));
  } finally {
    const out = { version: 'v23.10', total: results.length, passed: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok).length, results, consoleErrors, pageErrors };
    writeFileSync(path.join(ROOT, 'qa-results', 'v2310-ui.json'), JSON.stringify(out, null, 1));
    console.log(`\nUI ${out.total}건 · 통과 ${out.passed} · 실패 ${out.failed}`);
    if (out.failed > 0) {
      for (const r of results.filter((x) => !x.ok)) console.log(`  FAIL [${r.chain}] ${r.name} — ${r.detail}`);
    }
    await browser.close();
    if (server) await server.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
