/**
 * v23.12 회차 UI 검증 (데모 빌드 · 모바일 390×844).
 *
 *   npm run build:demo
 *   node scripts/v2312-check.mjs
 *
 * 이번 회차 축
 *   E. 탐색(Explore) 영문 표시 — 내장 코스 제목·지역·태그·'1 night' 단수, 영문 검색
 *   C. 일정 복제/기간 축소 — 복제본 격리, merge(시간순 합치기)·delete, 투표 초기화
 *   S. 정산 — 지출 추가·송금 완료·금액 변경 후 재확인, 참여자 삭제 후에도 합계 유지
 *   P. 투표 — 투표·재투표·마감 후 차단, 선택지 1개 차단
 *   T. 공동 보관함 — 새 지역 칩 생성, 지역 필터
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const PORT = Number(process.env.PORT ?? 4185);
const BASE = `http://127.0.0.1:${PORT}`;
const results = [];
const consoleErrors = [];
const pageErrors = [];
const HANGUL = /[\u3131-\u318E\uAC00-\uD7A3]/;
let step = 'boot';

const rec = (chain, name, ok, detail = '') => {
  results.push({ chain, name, ok: Boolean(ok), detail: String(detail ?? '').slice(0, 500) });
  console.log(`${ok ? 'PASS' : 'FAIL'} · [${chain}] ${name}${detail ? ` — ${String(detail).slice(0, 200)}` : ''}`);
};
const wait = (p, ms) => p.waitForTimeout(ms);
const bodyText = async (p) => (await p.locator('body').innerText().catch(() => '')).replace(/[ \t]+/g, ' ');
const sheetText = async (p) =>
  (await p.locator('[role="dialog"]').last().evaluate((el) => el.textContent ?? '').catch(() => '')).replace(/[ \t]+/g, ' ');
const hangulBits = (text) => (text.match(/[\u3131-\u318E\uAC00-\uD7A3][^\n]{0,24}/g) ?? []).slice(0, 4).join(' | ');
const cnt = (p, id) => p.getByTestId(id).count();
const txt = async (p, id) => (await p.getByTestId(id).first().innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
const clickTest = (p, id) => p.getByTestId(id).first().click({ timeout: 8000 }).catch(() => undefined);
const clickText = (p, text) => p.getByText(text, { exact: false }).first().click({ timeout: 8000 }).catch(() => undefined);
const dismissTour = async (p) => {
  for (let i = 0; i < 3; i += 1) {
    if ((await cnt(p, 'tour-skip-x')) === 0 && (await cnt(p, 'tour-skip')) === 0) return;
    await p.getByTestId('tour-skip-x').first().click({ force: true }).catch(() => undefined);
    await p.getByTestId('tour-skip').first().click({ force: true }).catch(() => undefined);
    await wait(p, 250);
  }
};

const metaOsaka = { city: '오사카', cityEn: 'Osaka', country: '일본', countryEn: 'Japan', cc: 'JP', flag: '🇯🇵', lat: 34.6937, lng: 135.5023, tz: 'Asia/Tokyo', currency: 'JPY' };
const mkPlan = (patch = {}) => ({
  id: 'plan_a', owner_id: 'u_demo_moa', title: 'Osaka weekend', kind: 'travel', start_date: '2026-12-14', end_date: '2026-12-16',
  destination: '일본 오사카', memo: '', emoji: '🍜', share_slug: 'slug-a', is_public: true,
  travel_mode: true, currency: 'JPY', exchange_rate: 9.4, checklist: [], budget_krw: 500000, flights: [],
  pinned_info: [], polls: [], photos: [], live_status: {}, share_guests: [], split_settled: {}, is_public_template: false, clones_count: 0,
  created_at: '2026-12-01T00:00:00Z', updated_at: '2026-12-01T00:00:00Z', destination_meta: metaOsaka, ...patch,
});
const mkItem = (patch = {}) => ({
  id: 'i1', plan_id: 'plan_a', day_index: 1, sort_order: 1, time: '10:00', title: 'Dotonbori walk', category: 'sight',
  memo: 'Riverside photos', address: '1-1 Dotonbori, Osaka', cost: 0, is_custom_place: false, likes: 0,
  lat: 34.6687, lng: 135.5013, open_hours: '', closed_day: '', voucher: null, memo_pin: false, flight_id: null, flight_leg: null, ...patch,
});

const ballot = (voter, ids) => ({ voter, voter_id: `u_${voter}`, option_ids: ids, voted_at: '2026-12-01T00:00:00Z' });
const pollOpen = {
  id: 'poll1', question: 'Osaka dinner?', multi: true, closed: false, created_at: '2026-12-01T00:00:00Z',
  options: [
    { id: 'po1', name: 'Ramen', category: 'food', votes: 2, cost: 0 },
    { id: 'po2', name: 'Okonomiyaki', category: 'food', votes: 1, cost: 0 },
    { id: 'po3', name: 'Kushikatsu', category: 'food', votes: 0, cost: 0 },
  ],
  ballots: [ballot('Jiwon', ['po1']), ballot('Minho', ['po1']), ballot('Seongwoo', ['po2'])],
};
const pollClosed = {
  id: 'poll2', question: 'Museum or castle?', multi: false, closed: true, created_at: '2026-12-01T00:00:00Z',
  options: [
    { id: 'po4', name: 'Museum', category: 'sight', votes: 2, cost: 0 },
    { id: 'po5', name: 'Castle', category: 'sight', votes: 1, cost: 0 },
  ],
  ballots: [ballot('Jiwon', ['po4']), ballot('Minho', ['po4']), ballot('Seongwoo', ['po5'])],
};

function seed() {
  const membersA = [
    { id: 'm1', plan_id: 'plan_a', user_id: 'u_demo_moa', name: 'Seongwoo', is_me: true, is_owner: true, role: 'owner', live_status: '준비중', live_updated_at: null, group_tag: '' },
    { id: 'm2', plan_id: 'plan_a', user_id: 'u_jiwon', name: 'Jiwon', is_me: false, is_owner: false, role: 'member', live_status: '준비중', live_updated_at: null, group_tag: '' },
    { id: 'm3', plan_id: 'plan_a', user_id: 'u_minho', name: 'Minho', is_me: false, is_owner: false, role: 'member', live_status: '준비중', live_updated_at: null, group_tag: '' },
  ];
  const items = [
    mkItem({ id: 'i1', title: 'Dotonbori walk', time: '10:00' }),
    mkItem({ id: 'i2', title: 'Kuromon market', time: '12:30', sort_order: 2, category: 'food', cost: 20000 }),
    mkItem({ id: 'i3', title: 'Osaka Castle', time: '09:30', day_index: 2, sort_order: 1 }),
  ];
  // 기간 축소(merge/delete) 검증용 4일 일정 — Day 3·Day 4 에 시간이 흩어진 장소.
  const shrinkItems = [
    mkItem({ id: 's1', plan_id: 'plan_shrink', day_index: 2, sort_order: 1, time: '18:00', title: 'Day2 dinner' }),
    mkItem({ id: 's2', plan_id: 'plan_shrink', day_index: 3, sort_order: 1, time: '22:00', title: 'Day3 late bar' }),
    mkItem({ id: 's3', plan_id: 'plan_shrink', day_index: 3, sort_order: 2, time: '09:00', title: 'Day3 breakfast' }),
    mkItem({ id: 's4', plan_id: 'plan_shrink', day_index: 4, sort_order: 1, time: '11:00', title: 'Day4 shopping' }),
    mkItem({ id: 's5', plan_id: 'plan_shrink', day_index: 4, sort_order: 2, time: '14:00', title: 'Day4 cafe' }),
    mkItem({ id: 'd1', plan_id: 'plan_del', day_index: 2, sort_order: 1, time: '10:00', title: 'Keep day2' }),
    mkItem({ id: 'd2', plan_id: 'plan_del', day_index: 3, sort_order: 1, time: '10:00', title: 'Drop day3' }),
    mkItem({ id: 'd3', plan_id: 'plan_del', day_index: 3, sort_order: 2, time: '15:00', title: 'Drop day3 cafe' }),
  ];
  return {
    seeded: true,
    plans: [
      mkPlan({ polls: [pollOpen, pollClosed], checklist: [{ id: 'ck1', text: 'Passport', done: true }, { id: 'ck2', text: 'Charger', done: false }] }),
      mkPlan({ id: 'plan_shrink', title: 'Shrink test', start_date: '2027-02-01', end_date: '2027-02-04', share_slug: 'slug-shrink', budget_krw: 0 }),
      mkPlan({ id: 'plan_del', title: 'Delete test', start_date: '2027-03-01', end_date: '2027-03-03', share_slug: 'slug-del', budget_krw: 0 }),
      // 정산·투표를 건드리지 않는 조용한 일정(복제 원본 비교용)
      mkPlan({ id: 'plan_quiet', title: 'Quiet copy source', share_slug: 'slug-quiet', budget_krw: 0 }),
    ],
    items: [...items, ...shrinkItems, mkItem({ id: 'q1', plan_id: 'plan_quiet', title: 'Original place', time: '11:00' })],
    members: membersA,
    expenses: [
      { id: 'e1', plan_id: 'plan_a', payer_id: 'm1', title: 'Hotel', amount: 300000, participant_ids: ['m1', 'm2', 'm3'], category: 'stay', split_mode: 'equal', created_at: '2026-12-01T00:00:00Z' },
      { id: 'e2', plan_id: 'plan_a', payer_id: 'm2', title: 'Lunch', amount: 60000, participant_ids: ['m1', 'm2', 'm3'], category: 'food', split_mode: 'equal', created_at: '2026-12-01T00:00:00Z' },
    ],
    membersByPlan: { plan_shrink: [], plan_del: [], plan_quiet: [] },
    liked: [],
    boards: [{ id: 'b1', owner_id: 'u_demo_moa', name: '오사카 맛집', members: ['Seongwoo'], is_shared: false, invite_slug: 'sh-slug', created_at: '2026-12-01T00:00:00Z' }],
    stashes: [
      { id: 'st1', board_id: 'b1', added_by: '나', region: '오사카', name: '도톤보리', category: 'sight', source: '장소 검색', memo: '', cost: 0, likes: 0, lat: 34.6687, lng: 135.5013, created_at: '2026-12-01T00:00:00Z' },
      { id: 'st2', board_id: 'b1', added_by: '나', region: '서울 성동구', name: '어니언 성수', category: 'cafe', source: '장소 검색', memo: '', cost: 0, likes: 0, lat: 37.5445, lng: 127.0557, created_at: '2026-12-01T00:00:00Z' },
    ],
    savedPlaces: [],
    templates: [],
    notices: [],
    noticeChecks: [],
    invites: [],
  };
}

async function newContext(browser, { lang = 'ko' } = {}) {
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
    ({ data, langCode }) => {
      try {
        localStorage.setItem('moaplan:tour:optout', '1');
        localStorage.setItem('moaplan.lang.v1', langCode);
        if (!localStorage.getItem('moaplan.demo.session.v1')) {
          localStorage.setItem('moaplan.demo.session.v1', JSON.stringify({ provider: 'google', name: 'Seongwoo', email: 'seongwoo@example.com', id: 'u_demo_moa', handle: 'seongwoo' }));
        }
        if (!localStorage.getItem('moaplan.demo.state.v2')) localStorage.setItem('moaplan.demo.state.v2', JSON.stringify(data));
      } catch {
        /* ignore */
      }
    },
    { data: seed(), langCode: lang },
  );
  const page = await context.newPage();
  const noise = /Failed to load resource|net::ERR|favicon|manifest|Clipboard|maps\.googleapis|RefererNotAllowed|Google Maps JavaScript API|open-meteo|er-api|photon|tile|geocode|nominatim|kakao|dapi|supabase|ERR_INTERNET/i;
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const text = msg.text().slice(0, 240);
    if (noise.test(text)) return;
    consoleErrors.push(`[${lang}] ${text}`);
  });
  page.on('pageerror', (err) => pageErrors.push(`[${step}] ${String(err.stack ?? err)}`));
  return { context, page };
}


const demoState = (page) =>
  page.evaluate(() => {
    try {
      return JSON.parse(localStorage.getItem('moaplan.demo.state.v2') || '{}');
    } catch {
      return {};
    }
  });

async function openPlan(page, id) {
  await page.goto(`${BASE}/#/plan/${id}`, { waitUntil: 'domcontentloaded' });
  await wait(page, 2400);
  await dismissTour(page);
}

async function main() {
  mkdirSync(path.join(ROOT, 'qa-results'), { recursive: true });
  const inUse = await fetch(`${BASE}/`).then(() => true).catch(() => false);
  const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: PORT, strictPort: true }, logLevel: 'warn' });
  const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });

  try {
    /* ══ E. 탐색(Explore) 영문 표시 ═════════════════════════ */
    step = 'E';
    const en = await newContext(browser, { lang: 'en' });
    const page = en.page;
    await page.goto(`${BASE}/#/explore`, { waitUntil: 'domcontentloaded' });
    await wait(page, 2800);
    await dismissTour(page);

    const cards = page.getByTestId('explore-result');
    const cardCount = await cards.count();
    rec('E1 탐색 영문', '내장 코스 카드가 보임', cardCount >= 10, String(cardCount));
    const firstTitle = (await cards.first().locator('h2').innerText().catch(() => '')).trim();
    rec('E1 탐색 영문', '카드 제목이 영문', firstTitle.length > 0 && !HANGUL.test(firstTitle), firstTitle);
    const exploreBody = await bodyText(page);
    rec('E1 탐색 영문', '카드 본문에 영문 지역(Busan/Osaka/Seongsu) 노출', /Busan|Osaka|Seongsu|Tokyo/.test(exploreBody), hangulBits(exploreBody));
    rec('E1 탐색 영문', '태그가 영문으로 노출', /#Busan 2 days|#Osaka|#indoor date/.test(exploreBody), '');
    rec('E1 탐색 영문', '코스 장소명도 영문', /Truffle pasta|Haeundae Blue Line Park|Kuromon Market food tour/.test(exploreBody) && !/돼지국밥|트러플 파스타/.test(exploreBody), (exploreBody.match(/[A-Z][a-z]+ [A-Za-z ]{4,30}/) ?? [''])[0]);
    rec('E1 탐색 영문', "'1 nights' 복수형 오류 없음", !/1 nights/.test(exploreBody), (exploreBody.match(/\d+ night[^\n]{0,10}/) ?? [])[0] ?? '');
    rec('E1 탐색 영문', "'1 night · 2 days' 단수 표기", /1 night · 2 days/.test(exploreBody), '');
    const busanBefore = await cards.count();
    await page.getByTestId('explore-search').fill('Busan');
    await wait(page, 700);
    const busanAfter = await cards.count();
    const busanTitle = (await cards.first().locator('h2').innerText().catch(() => '')).trim();
    rec('E1 탐색 영문', "영문 검색 'Busan' 이 부산 코스를 찾음", busanAfter > 0 && busanAfter < busanBefore && /Busan/.test(busanTitle), `${busanBefore}→${busanAfter} ${busanTitle}`);
    await page.getByTestId('explore-search').fill('cafe tour');
    await wait(page, 600);
    const tagSearch = await cards.count();
    rec('E1 탐색 영문', "영문 태그 검색 'cafe tour' 동작", tagSearch > 0, String(tagSearch));
    await page.getByTestId('explore-search').fill('');
    await wait(page, 500);
    await page.screenshot({ path: path.join(ROOT, 'v2312_01_explore_en.png') });

    // 한국어 화면 회귀 — 저장값 그대로
    const ko = await newContext(browser, { lang: 'ko' });
    const koPage = ko.page;
    await koPage.goto(`${BASE}/#/explore`, { waitUntil: 'domcontentloaded' });
    await wait(koPage, 2600);
    await dismissTour(koPage);
    const koBody = await bodyText(koPage);
    rec('E2 탐색 한국어', 'KO 카드 제목은 저장값 그대로', /부산 해운대|오사카 미식|성수동/.test(koBody), '');
    rec('E2 탐색 한국어', 'KO 1박 2일 표기 유지', /1박 2일/.test(koBody), '');
    await koPage.screenshot({ path: path.join(ROOT, 'v2312_02_explore_ko.png') });

    /* ══ C. 일정 복제 / 기간 축소 ═════════════════════════ */
    step = 'C1 복제';
    await openPlan(page, 'plan_quiet');
    await clickTest(page, 'plan-tools');
    await wait(page, 700);
    rec('C1 복제', '도구 메뉴에 복제 항목', (await cnt(page, 'more-clone-plan')) > 0, '');
    await clickTest(page, 'more-clone-plan');
    await wait(page, 2600);
    const copyUrl = page.url();
    const copiedPlanId = copyUrl.split('/plan/')[1] ?? '';
    rec('C1 복제', '복제본으로 이동', copiedPlanId.length > 0 && copiedPlanId !== 'plan_quiet', copyUrl);
    const copyBody = await bodyText(page);
    // v23.13 부터 꼬리표도 화면 언어를 따른다 — 이 화면은 English 컨텍스트라 '(copy)'.
    rec('C1 복제', '복제본 제목', /Quiet copy source \((복사|copy)\)/.test(copyBody), (copyBody.match(/Quiet copy source[^\n]{0,14}/) ?? [])[0] ?? '');
    rec('C1 복제', '복제본에 원본 장소 포함', /Original place/.test(copyBody), '');
    const copyShareSlug = await page.evaluate((pid) => {
      try {
        const state = JSON.parse(localStorage.getItem('moaplan.demo.state.v2') || '{}');
        return (state.plans || []).find((p) => p.id === pid)?.share_slug ?? '';
      } catch {
        return '';
      }
    }, copiedPlanId);
    rec('C1 복제', '복제본 공유 슬러그가 원본과 다름', Boolean(copyShareSlug) && copyShareSlug !== 'slug-quiet', copyShareSlug);

    // 복제본 수정 → 원본 격리
    const copyCard = page.locator('[data-testid="item-edit"]').first();
    if ((await copyCard.count()) > 0) {
      await copyCard.click({ force: true }).catch(() => undefined);
      await wait(page, 900);
      const titleInput = page.locator('#place-title').first();
      if ((await titleInput.count()) > 0) {
        await titleInput.fill('Copied place renamed');
        await clickTest(page, 'place-save');
        await wait(page, 1600);
      }
    }
    const copyBody2 = await bodyText(page);
    rec('C1 복제', '복제본 장소 수정 반영', /Copied place renamed/.test(copyBody2), (copyBody2.match(/Copied place renamed|Original place/g) ?? []).join(','));
    await openPlan(page, 'plan_quiet');
    const originalBody = await bodyText(page);
    rec('C1 복제', '원본은 그대로(복제본 수정 격리)', /Original place/.test(originalBody) && !/Copied place renamed/.test(originalBody), '');

    step = 'C2 기간 축소 merge';
    await openPlan(page, 'plan_shrink');
    await clickTest(page, 'plan-tools');
    await wait(page, 700);
    await page.getByRole('button', { name: /일정 정보 수정|Edit plan details/ }).first().click({ force: true }).catch(() => undefined);
    await wait(page, 900);
    await page.locator('#edit-end').fill('2027-02-03');
    await wait(page, 300);
    await page.getByRole('dialog').last().getByRole('button', { name: /^저장$|^Save$/ }).click({ force: true }).catch(() => undefined);
    await wait(page, 1400);
    const shrinkText = await sheetText(page);
    rec('C2 기간 축소', '사라지는 장소 안내 모달', /사라질 수 있어요|would be lost/.test(shrinkText), shrinkText.slice(0, 120));
    rec('C2 기간 축소', '합치기 버튼 있음', (await cnt(page, 'shrink-merge')) > 0, '');
    await clickTest(page, 'shrink-merge');
    await wait(page, 2200);
    const mergedState = await demoState(page);
    const mergedPlan = (mergedState.plans || []).find((p) => p.id === 'plan_shrink') || {};
    const day3 = (mergedState.items || [])
      .filter((i) => i.plan_id === 'plan_shrink' && i.day_index === 3)
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((i) => `${i.time}:${i.title}`);
    rec('C2 기간 축소', 'Day 4 장소가 Day 3 로 합쳐짐', day3.some((row) => /Day4 shopping/.test(row)) && day3.some((row) => /Day4 cafe/.test(row)), day3.join(' | '));
    rec('C2 기간 축소', '합친 뒤 시간순 정렬(09:00→11:00→14:00→22:00)', day3.join('>') === '09:00:Day3 breakfast>11:00:Day4 shopping>14:00:Day4 cafe>22:00:Day3 late bar', day3.join('>'));
    rec('C2 기간 축소', '기간이 3일로 줄어듦', mergedPlan.end_date === '2027-02-03', `${mergedPlan.start_date}~${mergedPlan.end_date}`);
    await page.screenshot({ path: path.join(ROOT, 'v2312_03_merge_day.png') });

    step = 'C3 기간 축소 delete';
    await openPlan(page, 'plan_del');
    await clickTest(page, 'plan-tools');
    await wait(page, 700);
    await page.getByRole('button', { name: /일정 정보 수정|Edit plan details/ }).first().click({ force: true }).catch(() => undefined);
    await wait(page, 900);
    await page.locator('#edit-end').fill('2027-03-02');
    await wait(page, 300);
    await page.getByRole('dialog').last().getByRole('button', { name: /^저장$|^Save$/ }).click({ force: true }).catch(() => undefined);
    await wait(page, 1200);
    rec('C3 기간 축소', '삭제 선택지 있음', (await cnt(page, 'shrink-delete')) > 0, '');
    await clickTest(page, 'shrink-delete');
    await wait(page, 2200);
    const deletedState = await demoState(page);
    const keptIds = (deletedState.items || []).filter((i) => i.plan_id === 'plan_del').map((i) => i.id).sort();
    rec('C3 기간 축소', 'Day 3 장소가 삭제되고 Day 1~2 는 유지', keptIds.join(',') === 'd1', keptIds.join(','));
    const delPlan = (deletedState.plans || []).find((p) => p.id === 'plan_del') || {};
    rec('C3 기간 축소', '기간이 2일로 줄어듦', delPlan.end_date === '2027-03-02', `${delPlan.start_date}~${delPlan.end_date}`);

    /* ══ S. 정산 ═════════════════════════ */
    step = 'S1 정산';
    await openPlan(page, 'plan_a');
    await clickTest(page, 'plan-subtab-split');
    await wait(page, 1600);
    const splitBody = await bodyText(page);
    rec('S1 정산', '지출 합계 노출(360,000원)', /360,000/.test(splitBody), (splitBody.match(/[\d,]{5,}원/g) ?? []).slice(0, 3).join(' '));
    // 지출 추가 — 같은 짝의 금액을 바꾸는 지출을 넣고 '송금 완료'가 어떻게 되는지 본다.
    const addBtn = page.getByRole('button', { name: /지출 추가|Add expense/ }).first();
    await addBtn.click({ force: true }).catch(() => undefined);
    await wait(page, 900);
    await page.getByTestId('exp-currency-KRW').first().click({ force: true }).catch(() => undefined);
    await wait(page, 300);
    await page.locator('#exp-title').fill('Extra dinner').catch(() => undefined);
    await page.locator('#exp-amount').fill('30000').catch(() => undefined);
    await wait(page, 300);
    const saveExp = page.getByRole('button', { name: /저장하고 정산하기|Save and split/ }).first();
    await saveExp.click({ force: true }).catch(() => undefined);
    await wait(page, 1800);
    const afterExp = await bodyText(page);
    rec('S1 정산', '새 지출 반영(390,000원)', /390,000/.test(afterExp), (afterExp.match(/[\d,]{5,}원/g) ?? []).slice(0, 3).join(' '));
    const doneBtn = page.getByTestId('split-transfer-done').first();
    rec('S1 정산', '송금 상태 버튼 있음', (await doneBtn.count()) > 0, '');
    const beforeMark = await doneBtn.innerText().catch(() => '');
    await doneBtn.click({ force: true }).catch(() => undefined);
    await wait(page, 1200);
    const marked = await page.getByTestId('split-transfer-done').first().innerText().catch(() => '');
    rec('S1 정산', '송금 완료로 바뀜', /송금 완료|Sent/.test(marked), `${beforeMark}→${marked}`);
    // 금액이 바뀌는 지출을追加 — 송금 완료 표시가 그 금액에 유효한지.
    await addBtn.click({ force: true }).catch(() => undefined);
    await wait(page, 900);
    await page.getByTestId('exp-currency-KRW').first().click({ force: true }).catch(() => undefined);
    await wait(page, 300);
    await page.locator('#exp-title').fill('Big dinner').catch(() => undefined);
    await page.locator('#exp-amount').fill('90000').catch(() => undefined);
    await wait(page, 300);
    await saveExp.click({ force: true }).catch(() => undefined);
    await wait(page, 1800);
    const afterChange = await page.getByTestId('split-transfer-done').first().innerText().catch(() => '');
    const changeBody = await bodyText(page);
    rec('S1 정산', '금액이 바뀌면 송금 완료가 자동 해제', /송금 전|Not sent|다시 확인|Check again/.test(afterChange) || /다시 확인|금액이 바뀌|Amount changed/.test(changeBody), `${afterChange} · ${(changeBody.match(/다시 확인[^\n]{0,20}|금액이 바뀌[^\n]{0,20}|Amount changed[^\n]{0,20}/) ?? [''])[0]}`);
    await page.screenshot({ path: path.join(ROOT, 'v2312_04_split.png') });

    step = 'S2 참여자 삭제';
    const memberChip = page.getByTestId('split-member-chip').last();
    await memberChip.click({ force: true }).catch(() => undefined);
    await wait(page, 800);
    const removeBtn = page.getByTestId('split-member-remove').first();
    rec('S2 참여자 삭제', '참여자 삭제 버튼 있음', (await removeBtn.count()) > 0, '');
    await removeBtn.click({ force: true }).catch(() => undefined);
    await wait(page, 1500);
    const afterRemove = await bodyText(page);
    rec('S2 참여자 삭제', '삭제 후에도 화면 유지(크래시 없음)', afterRemove.length > 40 && /정산|Split|참여자/.test(afterRemove), afterRemove.slice(0, 80));
    rec('S2 참여자 삭제', '삭제 후에도 합계 표시(480,000원)', /480,000/.test(afterRemove), (afterRemove.match(/[\d,]{5,}원/g) ?? []).slice(0, 3).join(' '));

    /* ══ P. 투표 ═════════════════════════ */
    step = 'P1 투표';
    await openPlan(page, 'plan_a');
    await clickTest(page, 'plan-subtab-timeline');
    await wait(page, 1200);
    const pollCard = page.getByTestId('poll-card').first();
    rec('P1 투표', '투표 카드 노출', (await pollCard.count()) > 0, '');
    const voterSelect = page.getByTestId('poll-voter-select').first();
    if ((await voterSelect.count()) > 0) {
      await voterSelect.click({ force: true }).catch(() => undefined);
      await wait(page, 500);
    }
    const optionButton = pollCard.locator('button').filter({ hasText: 'Kushikatsu' }).first();
    if ((await optionButton.count()) > 0) {
      await optionButton.click({ force: true }).catch(() => undefined);
      await wait(page, 400);
      const submitVote = page.getByTestId('poll-vote-submit').first();
      if ((await submitVote.count()) > 0) {
        await submitVote.click({ force: true }).catch(() => undefined);
        await wait(page, 1500);
      }
    }
    const votedBody = await bodyText(page);
    rec('P1 투표', '투표 후 득표 반영(Kushikatsu 1표)', /Kushikatsu[\s\S]{0,60}1표|Kushikatsu[\s\S]{0,40}1 vote/.test(votedBody), (votedBody.match(/Kushikatsu[^\n]{0,40}/) ?? [])[0] ?? '');
    const revote = page.getByTestId('poll-revote').first();
    rec('P1 투표', '재투표 버튼 노출', (await revote.count()) > 0, '');
    // 마감된 투표 — 선택 버튼이 비활성
    const closedCard = page.getByTestId('poll-card').nth(1);
    const closedDisabled = await closedCard.locator('button[disabled]').count().catch(() => 0);
    rec('P1 투표', '마감 투표는 선택 버튼 비활성', closedDisabled > 0, String(closedDisabled));
    // 새 투표: 선택지 1개 → 저장 차단
    await clickTest(page, 'poll-create');
    await wait(page, 800);
    await page.locator('#poll-question').fill('Only one option?').catch(() => undefined);
    const optInputs = page.getByRole('dialog').last().locator('input').filter({ hasNot: page.locator('[type="time"]') });
    const optCount = await optInputs.count();
    if (optCount > 0) {
      await optInputs.nth(optCount - 1).fill('Single choice').catch(() => undefined);
    }
    await clickTest(page, 'poll-save');
    await wait(page, 900);
    const afterBadPoll = await bodyText(page);
    rec('P1 투표', '선택지 1개면 저장 차단 안내', /2개 이상|at least two/.test(afterBadPoll), (afterBadPoll.match(/선택지를 2개 이상[^\n]{0,20}|at least two[^\n]{0,20}/) ?? [''])[0]);
    await page.screenshot({ path: path.join(ROOT, 'v2312_05_poll.png') });

    /* ══ A. AI 일정 채우기 (데모 = 앱 내 생성기) ═════════ */
    step = 'A1 AI 채우기';
    await openPlan(page, 'plan_quiet');
    await page.locator('[data-day="3"]').first().click({ force: true }).catch(() => undefined);
    await wait(page, 900);
    rec('A1 AI 채우기', '빈 날에 AI 채우기 버튼', (await cnt(page, 'empty-ai-fill')) > 0, '');
    await clickTest(page, 'empty-ai-fill');
    await wait(page, 900);
    const aiDialog = page.getByRole('dialog').last();
    await aiDialog.locator('textarea').first().fill('Osaka 2 nights with a rainy-day indoor cafe and local food').catch(() => undefined);
    await wait(page, 400);
    const genBtn = aiDialog.getByRole('button', { name: /Make an AI course|AI 10초 코스 만들기/ }).first();
    await genBtn.click({ force: true }).catch(() => undefined);
    await wait(page, 3600);
    const aiRows = await page.getByTestId('ai-item-row').count();
    rec('A1 AI 채우기', '생성 결과 미리보기', aiRows > 0, String(aiRows));
    await clickTest(page, 'ai-apply');
    await wait(page, 2600);
    const aiState = await demoState(page);
    const quietItems = (aiState.items || []).filter((i) => i.plan_id === 'plan_quiet');
    rec('A1 AI 채우기', '장소가 일정에 담김', quietItems.length > 1, String(quietItems.length));
    rec('A1 AI 채우기', '기존 장소는 그대로', quietItems.some((i) => i.title === 'Original place'), quietItems.map((i) => i.title).slice(0, 4).join(' | '));
    rec('A1 AI 채우기', '새 장소는 Day 3 에 담김', quietItems.some((i) => i.day_index === 3), quietItems.map((i) => `D${i.day_index}`).join(','));
    await page.screenshot({ path: path.join(ROOT, 'v2312_07_ai_fill.png') });

    /* ══ T. 공동 보관함 ═════════════════════════ */
    step = 'T1 보관함';
    // EN 보관함 지역 칩(지난 회차 회귀)
    await page.goto(`${BASE}/#/stash`, { waitUntil: 'domcontentloaded' });
    await wait(page, 2400);
    await dismissTour(page);
    const enStash = await bodyText(page);
    rec('T1 보관함', 'EN 지역 칩 Osaka·Seoul Seongdong-gu', /Osaka/.test(enStash) && /Seoul Seongdong-gu/.test(enStash), hangulBits(enStash));

    // KO 보관함 — 새 지역을 넣으면 칩이 바로 생기고 필터가 동작하는지
    await koPage.goto(`${BASE}/#/stash`, { waitUntil: 'domcontentloaded' });
    await wait(koPage, 2400);
    await dismissTour(koPage);
    const stashBody = await bodyText(koPage);
    rec('T2 보관함', '지역 칩 노출(오사카·서울 성동구)', /오사카/.test(stashBody) && /서울 성동구/.test(stashBody), hangulBits(stashBody));
    await clickTest(koPage, 'stash-add-open');
    await wait(koPage, 900);
    await clickTest(koPage, 'stash-add-details-toggle');
    await wait(koPage, 500);
    await koPage.getByTestId('stash-add-name').fill('츠키지 장외시장').catch(() => undefined);
    await koPage.getByTestId('stash-add-region').fill('긴자').catch(() => undefined);
    await wait(koPage, 300);
    await clickTest(koPage, 'stash-add-save');
    await wait(koPage, 2000);
    const afterAdd = await bodyText(koPage);
    rec('T2 보관함', '새 장소가 보관함에 담김', /츠키지 장외시장/.test(afterAdd), (afterAdd.match(/츠키지[^\n]{0,10}/) ?? [''])[0]);
    const ginzaChip = koPage.locator('header button').filter({ hasText: /^긴자$/ }).first();
    rec('T2 보관함', '새 지역 긴자 칩이 생김', (await ginzaChip.count()) > 0, '');
    await ginzaChip.click({ force: true }).catch(() => undefined);
    await wait(koPage, 800);
    const filteredStash = await bodyText(koPage);
    rec('T2 보관함', '긴자 칩이 다른 지역 장소를 숨김', /츠키지/.test(filteredStash) && !/도톤보리/.test(filteredStash), hangulBits(filteredStash));
    await koPage.screenshot({ path: path.join(ROOT, 'v2312_06_stash.png') });

    const realErrors = pageErrors.filter((t) => !/IntersectionObserver/.test(t));
    rec('errors', '치명적 페이지 오류 없음', realErrors.length === 0, realErrors.join(' | ').slice(0, 300));
    rec('errors', '예상 밖 콘솔 오류 없음', consoleErrors.length === 0, consoleErrors.join(' | ').slice(0, 300));
  } catch (error) {
    rec('run', 'UI 검증 예외', false, String(error).slice(0, 500));
    console.error(error);
  } finally {
    await browser.close();
    if (server) await server.close().catch(() => undefined);
  }

  const out = {
    version: 'v23.12',
    base: BASE,
    total: results.length,
    passed: results.filter((r) => r.ok).length,
    failed: results.filter((r) => !r.ok).length,
    consoleErrors,
    pageErrors,
    byChain: [...new Set(results.map((r) => r.chain))].map((chain) => {
      const rows = results.filter((r) => r.chain === chain);
      return { chain, total: rows.length, passed: rows.filter((r) => r.ok).length };
    }),
    results,
  };
  writeFileSync(path.join(ROOT, 'qa-results', 'v2312-ui.json'), JSON.stringify(out, null, 1));
  console.log(`\nUI ${out.total}건 · 통과 ${out.passed} · 실패 ${out.failed}`);
  if (out.failed) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
