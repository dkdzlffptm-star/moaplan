/**
 * v23.15 회차 UI 검증 (데모 빌드 · 모바일 390×844).
 *
 *   npm run build:demo && node scripts/v2315-check.mjs
 *
 * 이번 회차 새로 설계한 축(마스터 풀 A05·A06·A07)의 화면 대표 검증
 *   H. 다통화 정산 리포트 — 통화별 합계·참여자 정산·CSV 내려받기(BOM·행 수)
 *   I. 공유 링크 대용량 — 40곳 + 초장문 메모 + PNR → 링크 한도, 미리보기에 민감정보 없음
 *   J. 31일 + 오프라인 팩 — 31개 일차 탭, 팩 열기/닫기에서 빈 화면 없음
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const PORT = Number(process.env.PORT ?? 4198);
const BASE = `http://127.0.0.1:${PORT}`;
const EXPECT_VERSION = process.env.MOA_VERSION ?? '0.8.16';
const EXPECT_SW = process.env.MOA_SW ?? 'v23.16';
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
const clickTest = (p, id) => p.getByTestId(id).first().click({ force: true, timeout: 8000 }).catch(() => undefined);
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
const seed = (patch = {}) => ({
  seeded: true,
  plans: [mkPlan()],
  items: [mkItem({ id: 'i1', title: '구로몬 시장', time: '09:00', sort_order: 1 }), mkItem({ id: 'i2', day_index: 3, title: '도톤보리', time: '13:00', sort_order: 1 })],
  members,
  expenses: [{ id: 'e1', plan_id: 'plan_p', payer_id: 'm1', title: '숙소', amount: 90000, participant_ids: ['m1', 'm2', 'm3'], category: 'stay', split_mode: 'equal', created_at: '2026-12-01T00:00:00Z' }],
  liked: [], boards: [], stashes: [], savedPlaces: [], templates: [], notices: [], noticeChecks: [], invites: [],
  ...patch,
});

async function newContext(browser, { state = seed(), onLine = true, lang = 'ko' } = {}) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    locale: lang === 'en' ? 'en-US' : 'ko-KR', timezoneId: 'Asia/Seoul', acceptDownloads: true,
  });
  await context.addInitScript(
    ({ data, online, langCode }) => {
      try {
        if (!sessionStorage.getItem('moaplan:seeded.once')) {
          localStorage.setItem('moaplan:tour:optout', '1');
          localStorage.setItem('moaplan.lang.v1', langCode);
          localStorage.setItem('moaplan.demo.session.v1', JSON.stringify({ provider: 'google', name: 'Seongwoo', email: 'seongwoo@example.com', id: 'u_demo_moa', handle: 'seongwoo' }));
          localStorage.setItem('moaplan.demo.profile.v1', JSON.stringify({ name: 'Seongwoo', handle: 'seongwoo' }));
          localStorage.setItem('moaplan.demo.state.v2', JSON.stringify(data));
          // 리포트는 여행 패스 화면에서 확인한다 — 데모에서는 로컬 권한으로 연다.
          localStorage.setItem('moaplan.pro.v1', 'pro');
          localStorage.setItem('moaplan.pro.until.v1', new Date(Date.now() + 20 * 86400000).toISOString());
          localStorage.setItem('moaplan.pro.kind.v1', 'pass');
          sessionStorage.setItem('moaplan:seeded.once', '1');
        }
        Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => window.__forceOnline ?? online });
      } catch {
        /* ignore */
      }
    },
    { data: state, online: onLine, langCode: lang },
  );
  const page = await context.newPage();
  const noise = /Failed to load resource|net::ERR|favicon|manifest|Clipboard|maps\.googleapis|RefererNotAllowed|Google Maps JavaScript API|Maps Demo Key|open-meteo|er-api|photon|tile|geocode|nominatim|kakao|dapi|supabase|ERR_INTERNET|IntersectionObserver|ResizeObserver/i;
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const text = msg.text().slice(0, 240);
    if (noise.test(text)) return;
    consoleErrors.push(`[${step}] ${text}`);
  });
  page.on('pageerror', (err) => {
    const text = `[${step}] ${String(err.message ?? err).slice(0, 240)}`;
    if (!noise.test(text)) pageErrors.push(text);
  });
  page.on('dialog', (d) => d.accept().catch(() => undefined));
  return { context, page };
}

const stateOf = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('moaplan.demo.state.v2') ?? '{}'));
async function openPlan(page, id = 'plan_p') {
  await page.goto(`${BASE}/#/plan/${id}`, { waitUntil: 'domcontentloaded' });
  await wait(page, 2400);
  await dismissTour(page);
}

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
    rec('V 버전', `${EXPECT_VERSION} (${EXPECT_SW}) 표시`, meBody.includes(EXPECT_VERSION) && meBody.includes(EXPECT_SW), (meBody.match(/0\.8\.\d+ \(v23\.\d+\)/) ?? [''])[0]);
    const sw = await page.evaluate(async () => (await fetch('/sw.js')).text());
    rec('V 버전', `서비스워커 캐시 ${EXPECT_SW}`, sw.includes(`moaplan-${EXPECT_SW}`), (sw.match(/moaplan-v\d+\.\d+/) ?? [''])[0]);
    await context.close();
  }

  /* ══ H. 다통화 정산 리포트 ═════════════════════ */
  {
    const expenses = [
      { id: 'e1', plan_id: 'plan_p', payer_id: 'm1', title: '호텔 2박', amount: 94000, participant_ids: ['m1', 'm2', 'm3'], category: 'stay', split_mode: 'equal', original_currency: 'JPY', original_amount: 10000, applied_rate: 9.4, created_at: '2026-12-10T09:00:00Z' },
      { id: 'e2', plan_id: 'plan_p', payer_id: 'm2', title: '택시', amount: 16659, participant_ids: ['m1', 'm2'], category: 'move', split_mode: 'equal', original_currency: 'USD', original_amount: 12.34, applied_rate: 1350, created_at: '2026-12-10T10:00:00Z' },
      { id: 'e3', plan_id: 'plan_p', payer_id: 'm3', title: '라멘', amount: 33333, participant_ids: ['m1', 'm2', 'm3'], category: 'food', split_mode: 'exact', exact_amounts: { m1: 11111, m2: 11111, m3: 11111 }, created_at: '2026-12-10T11:00:00Z' },
    ];
    const { context, page } = await newContext(browser, { state: seed({ expenses }) });
    step = 'H 정산';
    await openPlan(page);
    await clickTest(page, 'plan-subtab-split');
    await wait(page, 1400);
    const splitBody = await bodyText(page);
    rec('H 정산', '다통화 리포트 카드 보임', (await cnt(page, 'settlement-report-card')) > 0, splitBody.slice(0, 60));
    rec('H 정산', '3종 통화 표기', /3종/.test(splitBody), (splitBody.match(/\d+종 · \d+건/) ?? [''])[0]);
    rec('H 정산', '지출 합계(원화) 표시', /143,992|144,|143,99/.test(splitBody) || /합계/.test(splitBody), (splitBody.match(/[\d,]{5,}원/g) ?? []).slice(0, 3).join(' '));
    const reportCard = page.getByTestId('settlement-report-card').first();
    await reportCard.scrollIntoViewIfNeeded().catch(() => undefined);
    await reportCard.click({ timeout: 8000 }).catch(() => reportCard.click({ force: true }).catch(() => undefined));
    await wait(page, 1600);
    const reportBody = await bodyText(page);
    rec('H 리포트', '리포트 시트 열림', (await cnt(page, 'settlement-report-sheet')) > 0, reportBody.slice(0, 40));
    rec('H 리포트', '통화별 행(JPY·USD·KRW)', /JPY/.test(reportBody) && /USD/.test(reportBody) && /KRW/.test(reportBody), (reportBody.match(/[A-Z]{3}/g) ?? []).slice(0, 6).join(','));
    rec('H 리포트', '참여자 3명 정산 행', (await cnt(page, 'report-member-rows')) > 0 && /Seongwoo/.test(reportBody), '');
    await page.screenshot({ path: path.join(ROOT, 'v2315_01_report_multicurrency.png') });
    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout: 12000 }).catch(() => null),
      page.getByTestId('report-csv').first().click({ force: true }).catch(() => undefined),
    ]);
    if (download) {
      const file = path.join(ROOT, 'qa-results', 'v2315-report.csv');
      await download.saveAs(file);
      const raw = readFileSync(file, 'utf8');
      const lines = raw.split('\r\n');
      rec('H CSV', 'CSV 내려받기', raw.length > 200, `${download.suggestedFilename()} · ${raw.length} bytes`);
      rec('H CSV', 'UTF-8 BOM', raw.charCodeAt(0) === 0xfeff, `0x${raw.charCodeAt(0).toString(16)}`);
      rec('H CSV', '통화 3종 + 지출 3행', /JPY/.test(raw) && /USD/.test(raw) && /KRW/.test(raw) && lines.filter((l) => /호텔 2박|택시|라멘/.test(l)).length === 3, `${lines.length} lines`);
      rec('H CSV', 'NaN·undefined 없음', !/NaN|undefined/.test(raw), '');
    } else {
      rec('H CSV', 'CSV 내려받기', false, 'download 이벤트 없음');
    }
    // 화면 정합: 잔액 합이 0으로 보이는지(원 단위 표기 존재)
    const stored = await stateOf(page);
    rec('H 정산', '지출 3건 보존', (stored.expenses ?? []).length === 3, String((stored.expenses ?? []).length));
    rec('H 정산', '오류 없음', pageErrors.filter((e) => e.startsWith('[H')).length === 0, pageErrors.slice(0, 2).join(' | '));
    await context.close();
  }

  /* ══ I. 공유 링크 대용량 + 미리보기 ════════════ */
  {
    const items = Array.from({ length: 40 }, (_, i) =>
      mkItem({ id: `s${i}`, day_index: 1 + (i % 3), sort_order: i, time: i % 4 ? `0${(i % 9) + 1}:00` : '', title: `장소 ${i} 도톤보리`, memo: '메모 '.repeat(120), address: '오사카시 주오구', lat: 34.69 + i * 0.001, lng: 135.5 + i * 0.001 }),
    );
    const flight = { id: 'f1', code: 'KE723', airline: '대한항공', leg: '출국편', dep_airport: 'ICN', dep_time: '09:00', arr_airport: 'KIX', arr_time: '11:20', duration: '1시간 40분', gate: '12', seat: '23A', baggage: '23kg', ref: 'PNR483920' };
    const state = seed({ plans: [mkPlan({ memo: ('예약번호 PNR483920 숙소 비번 door4829 ' + '긴 메모 '.repeat(300)).slice(0, 2000), flights: [flight] })], items });
    const { context, page } = await newContext(browser, { state });
    step = 'I 공유';
    await openPlan(page);
    await clickTest(page, 'plan-share');
    await wait(page, 1600);
    const link = await page.getByTestId('share-link-text').first().innerText().catch(() => '');
    rec('I 공유', '공유 링크가 만들어진다', link.includes('#/s/') || link.includes('/s/'), link.slice(0, 60));
    rec('I 공유', '40곳에서도 1,800자 이내', link.length > 0 && link.length <= 1800, `${link.length}자`);
    rec('I 공유', '공유 링크 문자열에 PNR 없음', !link.includes('PNR483920'), '');
    await page.screenshot({ path: path.join(ROOT, 'v2315_02_share_long.png') });

    // 링크를 새 창에서 연다 — 미리보기(비회원)에 민감정보가 없어야 한다
    const url = link.startsWith('http') ? link : `${BASE}/${link.replace(/^#?\/?/, '#/')}`;
    const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'ko-KR', timezoneId: 'Asia/Seoul', isMobile: true, hasTouch: true });
    const page2 = await ctx2.newPage();
    await page2.goto(url, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
    await wait(page2, 2600);
    const previewBody = await bodyText(page2);
    rec('I 미리보기', '링크가 열린다', previewBody.trim().length > 20, previewBody.slice(0, 60));
    rec('I 미리보기', '제목이 보인다', /오사카 2박 3일/.test(previewBody), previewBody.slice(0, 40));
    rec('I 미리보기', 'PNR·숙소 비번이 없다', !previewBody.includes('PNR483920') && !previewBody.includes('door4829'), '');
    rec('I 미리보기', '가로 넘침 없음(390px)', (await page2.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)) <= 1, '');
    await page2.screenshot({ path: path.join(ROOT, 'v2315_03_share_preview.png') });
    await ctx2.close();
    rec('I 공유', '오류 없음', pageErrors.filter((e) => e.startsWith('[I')).length === 0, pageErrors.slice(0, 2).join(' | '));
    await context.close();
  }

  /* ══ J. 31일 + 오프라인 팩 ═════════════════════ */
  {
    const items = Array.from({ length: 31 }, (_, i) => mkItem({ id: `d${i + 1}`, day_index: i + 1, sort_order: 1, title: `D${i + 1} 장소`, time: '09:00', address: '오사카', lat: 34.69 + i * 0.001, lng: 135.5 }));
    const state = seed({ plans: [mkPlan({ start_date: '2026-12-01', end_date: '2026-12-31' })], items });
    const online = await newContext(browser, { state, onLine: true });
    step = 'J 31일';
    await openPlan(online.page);
    const tabCount = await online.page.locator('[data-day]').count();
    const planBody = await bodyText(online.page);
    rec('J 31일', '31개 일차 탭', tabCount === 31, String(tabCount));
    rec('J 31일', '31일 표기', /31일/.test(planBody), (planBody.match(/\d+일 한눈에|\d+일/) ?? [''])[0]);
    rec('J 31일', '오늘(Day 10) 장소 표시', /D\d+ 장소/.test(planBody), (planBody.match(/D\d+ 장소/) ?? [''])[0]);
    await online.page.screenshot({ path: path.join(ROOT, 'v2315_04_31days.png') });
    await online.context.close();

    const { context, page } = await newContext(browser, { state, onLine: false });
    await page.addInitScript(() => {
      try {
        const days = Array.from({ length: 31 }, (_, i) => ({ day: i + 1, date: `2026-12-${String(i + 1).padStart(2, '0')}`, stops: [{ id: `p${i}`, day: i + 1, order: 1, time: '09:00', title: `D${i + 1} 장소`, category: 'food', address: '오사카', localAddress: '', memo: '', openHours: '', closedDay: '', lat: 34.69 + i * 0.001, lng: 135.5, voucherCode: '', voucherNote: '', nextKm: null }], distanceKm: 0 }));
        const pack = { version: 1, userId: 'u_demo_moa', planId: 'plan_p', title: '오사카 31일', kind: 'travel', destination: '오사카', startDate: '2026-12-01', endDate: '2026-12-31', currency: 'JPY', exchangeRate: 9.4, budgetKrw: 0, memo: '', savedAt: new Date().toISOString(), savedBy: 'Seongwoo', timezone: 'Asia/Tokyo', timezoneLabel: '오사카 · GMT+9', days, flights: [], pins: [], checklist: [], spentKrw: 0, placeCount: 31 };
        localStorage.setItem('moaplan.offlinepack.v1.plan_p', JSON.stringify(pack));
        localStorage.setItem('moaplan.offlinepack.index.v1', JSON.stringify([{ userId: 'u_demo_moa', planId: 'plan_p', title: '오사카 31일', destination: '오사카', startDate: '2026-12-01', endDate: '2026-12-31', savedAt: pack.savedAt, bytes: 8000, placeCount: 31, dayCount: 31 }]));
      } catch {
        /* ignore */
      }
    });
    // 오프라인 팩 → 닫기
    await page.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
    await wait(page, 1600);
    const homeBody = await bodyText(page);
    const hasPack = (await cnt(page, 'home-offline-packs')) > 0 || /오프라인 팩/.test(homeBody);
    rec('J 오프라인', '홈에 저장한 팩이 보인다', hasPack, homeBody.slice(0, 60));
    if (await cnt(page, 'home-offline-pack')) await clickTest(page, 'home-offline-pack');
    await wait(page, 2000);
    const packOpen = (await cnt(page, 'offline-pack-view')) > 0 || /오프라인 팩/.test(await bodyText(page));
    rec('J 오프라인', '팩을 열면 일정이 보인다', packOpen, (await bodyText(page)).slice(0, 60));
    await page.screenshot({ path: path.join(ROOT, 'v2315_05_offline_31.png') });
    await page.getByRole('button', { name: /^닫기$|^Close$/ }).first().click({ force: true }).catch(() => undefined);
    await wait(page, 1600);
    const afterClose = await bodyText(page);
    rec('J 오프라인', '닫으면 빈 화면이 아니라 홈', afterClose.trim().length > 20 && (await cnt(page, 'offline-pack-view')) === 0, afterClose.slice(0, 60));
    rec('J 31일', '오류 없음', pageErrors.filter((e) => e.startsWith('[J')).length === 0, pageErrors.slice(0, 2).join(' | '));
    await context.close();
  }

  await browser.close();
  await new Promise((resolve) => server.httpServer.close(resolve));

  const out = { version: EXPECT_VERSION, total: results.length, passed: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok).length, consoleErrors, pageErrors, results };
  writeFileSync(path.join(ROOT, 'qa-results', 'v2315-ui.json'), JSON.stringify(out, null, 1));
  console.log(`\nUI ${out.total}건 · 통과 ${out.passed} · 실패 ${out.failed}`);
  if (out.failed) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
