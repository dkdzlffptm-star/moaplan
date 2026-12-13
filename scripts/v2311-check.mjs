/**
 * v23.11 회차 UI 검증 (데모 빌드 · 모바일 390×844).
 *
 *   npm run build:demo
 *   node scripts/v2311-check.mjs
 *
 * 이번 회차 축
 *   B. 데이터 계층 영문 표시 — 일정 목적지(meta 있음/없음/국내/전 세계 도시), 홈 카드, 공유 화면, 보관함 지역 칩,
 *      지도 선택 '주변 추천'·장소 검색 결과, 플랜 B 시트(문구+생성 문구)
 *   C. 기초 CRUD + 경계값 — 일정 생성·장소 추가·시간 수정·삭제(실행 취소), 빈 목적지, 30일 일정 마지막 날
 *   D. 옛 공유 링크(?d=) — 마스킹 이전 스냅샷(평문 비밀번호, 목적지 meta 없음)도 열리고 가려지는지
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const PORT = Number(process.env.PORT ?? 4184);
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
const sheetText = async (p) =>
  (await p.locator('[role="dialog"]').last().evaluate((el) => el.textContent ?? '').catch(() => '')).replace(/[ \t]+/g, ' ');
const bodyText = async (p) => (await p.locator('body').innerText().catch(() => '')).replace(/[ \t]+/g, ' ');
const hangulBits = (text) => (text.match(/[\u3131-\u318E\uAC00-\uD7A3][^\n]{0,24}/g) ?? []).slice(0, 4).join(' | ');
const cnt = (p, id) => p.getByTestId(id).count();
const txt = async (p, id) => (await p.getByTestId(id).first().innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
const clickTest = (p, id) => p.getByTestId(id).first().click({ timeout: 8000 }).catch(() => undefined);
/** 타임라인 카드 버튼은 하단 고정 바에 가려질 수 있어 스크롤 후 강제 클릭한다. */
const clickCard = async (p, id) => {
  const el = p.getByTestId(id).first();
  if ((await el.count()) === 0) return false;
  await el.scrollIntoViewIfNeeded().catch(() => undefined);
  await el.click({ force: true, timeout: 8000 }).catch(() => undefined);
  return true;
};
/** 장소가 없는 날의 '첫 장소 추가' — 테스트 id 없이 문구로 찾는다. */
const clickAddFirst = async (p) => {
  const btn = p.getByRole('button', { name: /Add the first place|첫 장소 추가/ }).first();
  if ((await btn.count()) === 0) return false;
  await btn.click({ force: true, timeout: 8000 }).catch(() => undefined);
  return true;
};
/** 내장 추천 장소 이름·주소는 '데이터'다 — EN 점검에서는 이 값을 지운 뒤 남은 한글을 본다. */
const DATA_STRINGS = (() => {
  try {
    const src = readFileSync(path.join(ROOT, 'src/data/places.ts'), 'utf8');
    const out = [];
    for (const m of src.matchAll(/name: '([^']+)'|address: '([^']+)'|nameEn: '([^']+)'|addressEn: '([^']+)'/g)) out.push(m[1] ?? m[2] ?? m[3] ?? m[4]);
    return out.filter(Boolean).sort((a, b) => b.length - a.length);
  } catch {
    return [];
  }
})();
const stripData = (text) => {
  let out = text;
  for (const value of DATA_STRINGS) out = out.split(value).join(' ');
  return out;
};
const dismissTour = async (p) => {
  for (let i = 0; i < 3; i += 1) {
    if ((await cnt(p, 'tour-skip-x')) === 0 && (await cnt(p, 'tour-skip')) === 0) return;
    await p.getByTestId('tour-skip-x').first().click().catch(() => undefined);
    await p.getByTestId('tour-skip').first().click().catch(() => undefined);
    await wait(p, 250);
  }
};
const overflowX = async (p) =>
  p.evaluate(() => {
    const el = document.querySelectorAll('[role="dialog"]');
    const dialog = el[el.length - 1];
    const doc = document.documentElement;
    return { doc: doc.scrollWidth - doc.clientWidth, sheet: dialog ? dialog.scrollWidth - dialog.clientWidth : 0 };
  });

const metaOsaka = { city: '오사카', cityEn: 'Osaka', country: '일본', countryEn: 'Japan', cc: 'JP', flag: '🇯🇵', lat: 34.6937, lng: 135.5023, tz: 'Asia/Tokyo', currency: 'JPY' };
const metaCoron = { city: '코론', cityEn: 'Coron', country: '필리핀', countryEn: 'Philippines', cc: 'PH', flag: '🇵🇭', lat: 12.0, lng: 120.2, tz: 'Asia/Manila', currency: 'PHP' };
const mkPlan = (patch = {}) => ({
  id: 'plan_a', owner_id: 'u_demo_moa', title: 'Osaka weekend', kind: 'travel', start_date: '2026-12-14', end_date: '2026-12-16',
  destination: '일본 오사카', memo: '', emoji: '🍜', share_slug: 'slug-a', is_public: true,
  travel_mode: true, currency: 'JPY', exchange_rate: 9.4, checklist: [], budget_krw: 0, flights: [],
  pinned_info: [], polls: [], photos: [], live_status: {}, share_guests: [], split_settled: {}, is_public_template: false, clones_count: 0,
  created_at: '2026-12-01T00:00:00Z', updated_at: '2026-12-01T00:00:00Z', destination_meta: metaOsaka, ...patch,
});
const mkItem = (patch = {}) => ({
  id: 'i1', plan_id: 'plan_a', day_index: 1, sort_order: 1, time: '10:00', title: 'Dotonbori walk', category: 'sight',
  memo: 'Riverside photos', address: '1-1 Dotonbori, Osaka', cost: 0, is_custom_place: false, likes: 0,
  lat: 34.6687, lng: 135.5013, open_hours: '', closed_day: '', voucher: null, memo_pin: false, flight_id: null, flight_leg: null, ...patch,
});

function seed() {
  const members = [{ id: 'm1', plan_id: 'plan_a', user_id: 'u_demo_moa', name: 'Seongwoo', is_me: true, is_owner: true, role: 'owner', live_status: '준비중', live_updated_at: null, group_tag: '' }];
  const items = [
    mkItem({ id: 'i1', title: 'Dotonbori walk', time: '10:00' }),
    mkItem({ id: 'i2', title: 'Kuromon market', time: '12:30', sort_order: 2, category: 'food', memo: 'Try the tuna' }),
    mkItem({ id: 'i3', title: 'Osaka Castle', time: '09:30', day_index: 2, sort_order: 1 }),
    // 시간 미정 항목 — EN 에서 'TBD' 로 보이고 시간 섹션에 들어가지 않아야 한다.
    mkItem({ id: 'i4', title: 'Free time', time: '', day_index: 1, sort_order: 3, category: 'etc', lat: null, lng: null, address: '' }),
  ];
  const longItems = Array.from({ length: 30 }, (_, i) =>
    mkItem({ id: `l${i + 1}`, plan_id: 'plan_long', day_index: i + 1, sort_order: 1, title: `Day ${i + 1} stop`, time: '10:00', memo: '' }),
  );
  const stash = (id, region, name, category) => ({
    id, board_id: 'b1', added_by: '나', region, name, category, source: '장소 검색', memo: '', cost: 0, likes: 0,
    lat: 34.6687, lng: 135.5013, created_at: '2026-12-01T00:00:00Z',
  });
  return {
    seeded: true,
    plans: [
      mkPlan({}),
      // 목적지 meta 가 없는 옛 일정 — 사전 폴백으로 영문 도시명이 나와야 한다.
      mkPlan({ id: 'plan_old', title: 'Old Osaka trip', share_slug: 'slug-old', destination_meta: null }),
      // 전 세계 검색으로 고른 도시 — meta 의 cityEn 만이 근거다.
      mkPlan({ id: 'plan_dyn', title: 'Coron dive trip', destination: '필리핀 코론', share_slug: 'slug-dyn', currency: 'PHP', destination_meta: metaCoron }),
      // 국내 일정 — 도시명만, 현지 시간 칩 없음.
      mkPlan({ id: 'plan_dom', title: 'Jeju weekend', destination: '제주', share_slug: 'slug-dom', currency: 'KRW', destination_meta: null, kind: 'travel' }),
      // 목적지가 비어 있는 일정 — '목적지 미설정' 경계값.
      mkPlan({ id: 'plan_empty', title: 'Untitled trip', destination: '', share_slug: 'slug-empty', currency: 'KRW', destination_meta: null }),
      mkPlan({ id: 'plan_long', title: 'Long trip', start_date: '2027-01-01', end_date: '2027-01-30', share_slug: 'slug-long' }),
    ],
    items: [...items, ...longItems],
    members,
    expenses: [],
    membersByPlan: { plan_old: [], plan_dyn: [], plan_dom: [], plan_empty: [], plan_long: [] },
    liked: [],
    boards: [{ id: 'b1', owner_id: 'u_demo_moa', name: '오사카 맛집', members: ['Seongwoo'], is_shared: false, invite_slug: 'sh-slug', created_at: '2026-12-01T00:00:00Z' }],
    stashes: [stash('s1', '오사카', '도톤보리', 'sight'), stash('s2', '서울 성동구', '어니언 성수', 'cafe'), stash('s3', '기타', '집 근처 국밥', 'food')],
    savedPlaces: [],
    templates: [],
    notices: [],
    noticeChecks: [],
    invites: [],
  };
}

async function newContext(browser, { lang = 'en' } = {}) {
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
  const noise = /Failed to load resource|net::ERR|favicon|manifest|Clipboard|maps\.googleapis|RefererNotAllowed|Google Maps JavaScript API|open-meteo|er-api|photon|tile|geocode|nominatim|kakao|dapi|supabase/i;
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const text = msg.text().slice(0, 240);
    if (noise.test(text)) return;
    consoleErrors.push(`[${lang}] ${text}`);
  });
  page.on('pageerror', (err) => pageErrors.push(`[${step}] ${String(err.stack ?? err)}`));
  return { context, page };
}

/** 데모 스냅샷 해독과 같은 형식의 '옛 링크'(마스킹 이전: 평문 비밀번호 + 목적지 meta 없음). */
function oldShareCode() {
  const payload = {
    v: 1,
    t: 'Osaka 숙소 비번 4829',
    k: 'travel',
    s: '2026-12-14',
    e: '2026-12-16',
    d: '일본 오사카',
    m: '도어락 PWD 4829 / Wi-Fi pw: namba2026',
    em: '🍜',
    c: 'JPY',
    r: 9.4,
    b: 0,
    fl: [],
    ck: [],
    it: [
      { t: 'Dotonbori walk', tm: '10:00', c: 'sight', a: '', m: '입장료 15000원 14시', co: 0, dy: 1, so: 1, oh: '', cd: '' },
      { t: 'Kuromon market', tm: '12:30', c: 'food', a: '', m: '', co: 0, dy: 1, so: 2, oh: '', cd: '' },
    ],
  };
  return `1r${Buffer.from(JSON.stringify(payload), 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`;
}

async function openPlan(page, id = 'plan_a') {
  await page.goto(`${BASE}/#/plan/${id}`, { waitUntil: 'domcontentloaded' });
  await wait(page, 2400);
  await dismissTour(page);
}

async function openStash(page) {
  await page.goto(`${BASE}/#/stash`, { waitUntil: 'domcontentloaded' });
  await wait(page, 2400);
  await dismissTour(page);
}

async function main() {
  mkdirSync(path.join(ROOT, 'qa-results'), { recursive: true });
  const inUse = await fetch(`${BASE}/`).then(() => true).catch(() => false);
  const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: PORT, strictPort: true }, logLevel: 'warn' });
  const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });

  try {
    /* ══ B. 데이터 계층 영문 표시 ═════════════════════════ */
    step = 'B';
    const en = await newContext(browser, { lang: 'en' });
    const page = en.page;

    await openPlan(page, 'plan_a');
    let dest = await txt(page, 'plan-destination-open');
    rec('B1 일정 목적지', 'EN meta 있음 — 도시·나라 영문', dest.includes('Osaka') && dest.includes('Japan'), dest);
    rec('B1 일정 목적지', 'EN 목적지에 한글 없음', !HANGUL.test(dest), hangulBits(dest));
    const localTime = await txt(page, 'plan-local-time-value');
    rec('B1 일정 목적지', 'EN 현지 시간 칩 = Osaka local', /^Osaka local \d{2}:\d{2}$/.test(localTime), localTime);
    const bar = await txt(page, 'travelbar-destination');
    rec('B1 일정 목적지', 'EN 여행 바 목적지에 한글 없음', !HANGUL.test(bar), bar);
    await page.screenshot({ path: path.join(ROOT, 'v2311_01_plan_header_en.png') });

    // 시간 미정 항목 — EN 표기 'TBD'
    const missingTime = page.getByTestId('item-time-missing').first();
    const missingCount = await missingTime.count();
    rec('B1b 시간 미정', '시간 미정 항목이 TBD 로 표시', missingCount > 0 && (await missingTime.innerText()).trim() === 'TBD', missingCount > 0 ? await missingTime.innerText() : '없음');

    await openPlan(page, 'plan_old');
    dest = await txt(page, 'plan-destination-open');
    rec('B2 옛 일정', 'meta 없음 — 사전 폴백 Osaka, Japan', dest.includes('Osaka') && dest.includes('Japan') && !HANGUL.test(dest), dest);
    const oldLocal = await txt(page, 'plan-local-time-value');
    rec('B2 옛 일정', 'meta 없어도 현지 시간 도시명 영문', /^Osaka local \d{2}:\d{2}$/.test(oldLocal), oldLocal);
    await page.screenshot({ path: path.join(ROOT, 'v2311_02_plan_old_en.png') });

    await openPlan(page, 'plan_dyn');
    dest = await txt(page, 'plan-destination-open');
    rec('B3 전세계 도시', 'Coron, Philippines', dest.includes('Coron') && dest.includes('Philippines'), dest);
    const dynLocal = await txt(page, 'plan-local-time-value');
    rec('B3 전세계 도시', '현지 시간 칩 = Coron local', /^Coron local \d{2}:\d{2}$/.test(dynLocal), dynLocal);

    await openPlan(page, 'plan_dom');
    dest = await txt(page, 'plan-destination-open');
    rec('B4 국내 일정', 'EN 도시명만(Jeju)', dest.trim().startsWith('Jeju') && !HANGUL.test(dest), dest);
    rec('B4 국내 일정', '국내는 현지 시간 칩 없음', (await cnt(page, 'plan-local-time')) === 0, '');

    await openPlan(page, 'plan_empty');
    dest = await txt(page, 'plan-destination-open');
    rec('B5 빈 목적지', 'EN 미설정 문구', /Destination not set/.test(dest), dest);
    await page.screenshot({ path: path.join(ROOT, 'v2311_03_empty_dest_en.png') });

    // 홈 카드 목적지
    await page.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
    await wait(page, 2200);
    await dismissTour(page);
    const home = await bodyText(page);
    rec('B6 홈 카드', 'EN 카드에 영문 목적지', /Osaka, Japan/.test(home) && !/일본 오사카/.test(home), hangulBits(home));
    rec('B6 홈 카드', '히어로 카드(다가오는 일정) 목적지 영문', !/·\s*일본 오사카/.test(home), (home.match(/·[^\n]{0,30}/g) ?? []).slice(0, 2).join(' | '));
    rec('B6 홈 카드', '국내·전세계 카드도 영문', /Jeju/.test(home) && /Coron, Philippines/.test(home), '');
    await page.screenshot({ path: path.join(ROOT, 'v2311_04_home_en.png') });

    /* ── 보관함 지역 칩 ── */
    await openStash(page);
    const chip = (name) => page.locator('header button').filter({ hasText: new RegExp(`^${name}$`) }).first();
    rec('B7 보관함', 'EN 지역 칩 Osaka', (await chip('Osaka').count()) > 0, '');
    rec('B7 보관함', 'EN 지역 칩 Seoul Seongdong-gu', (await chip('Seoul Seongdong-gu').count()) > 0, '');
    rec('B7 보관함', 'EN 지역 칩 Other(기타)', (await chip('Other').count()) > 0, '');
    let stashBody = await bodyText(page);
    rec('B7 보관함', '카드의 지역 배지도 영문', /Osaka/.test(await bodyText(page)) && !/서울 성동구/.test((await bodyText(page)).split('Stash map')[0] ?? ''), '');
    rec('B7 보관함', '담은 사람 표기가 me', /added by me/.test(await bodyText(page)) && !/added by 나/.test(await bodyText(page)), (await bodyText(page)).match(/added by [^\n]{0,6}/)?.[0] ?? '');
    rec('B7 보관함', '칩 줄에 한글 지역명 없음', !/오사카 맛집/.test((await page.locator('header').innerText().catch(() => '')).split('Osaka')[1] ?? ''), '');
    await chip('Osaka').click().catch(() => undefined);
    await wait(page, 800);
    let filtered = await bodyText(page);
    rec('B7 보관함', 'Osaka 칩이 서울·기타 장소 숨김', !filtered.includes('어니언 성수') && !filtered.includes('집 근처 국밥'), filtered.slice(0, 120));
    rec('B7 보관함', 'Osaka 칩에 오사카 장소는 남음', filtered.includes('도톤보리') || filtered.includes('Dotonbori'), '');
    await chip('All').click().catch(() => undefined);
    await wait(page, 600);
    stashBody = await bodyText(page);
    rec('B7 보관함', 'All 로 돌아오면 다시 모두', stashBody.includes('어니언 성수'), '');
    await page.screenshot({ path: path.join(ROOT, 'v2311_05_stash_regions_en.png') });

    /* ── 지도 선택: 주변 추천 ── */
    await openPlan(page, 'plan_a');
    // 장소가 없는 Day 3 의 빈 상태 → '지도에서 선택'
    await page.locator('[data-day="3"]').first().click().catch(() => undefined);
    await wait(page, 900);
    await clickTest(page, 'map-add-place-empty');
    await wait(page, 2200);
    let dlg = await sheetText(page);
    rec('B8 지도 선택', '지도 선택 시트가 열림', (await cnt(page, 'map-picker-nearby')) > 0, dlg.slice(0, 80));
    const nearbyText = await page.getByTestId('map-picker-nearby').innerText().catch(() => '');
    rec('B8 지도 선택', '주변 추천 스팟이 영문', nearbyText.length > 0 && !HANGUL.test(stripData(nearbyText)), nearbyText.replace(/\s+/g, ' ').slice(0, 120));
    rec('B8 지도 선택', '주변 추천에 영문 장소명', /Dotonbori|Kuromon|Osaka Castle|Shinsaibashi|Umeda/.test(nearbyText), nearbyText.replace(/\s+/g, ' ').slice(0, 120));
    await page.screenshot({ path: path.join(ROOT, 'v2311_06_mappicker_nearby_en.png') });
    await page.keyboard.press('Escape');
    await wait(page, 500);

    /* ── 장소 시트 검색 결과 영문 ── */
    await page.keyboard.press('Escape');
    await wait(page, 500);
    rec('B9 장소 검색', '빈 날에서 장소 시트 열기', await clickAddFirst(page), '');
    await wait(page, 1400);
    const searchInput = page.getByPlaceholder(/Search|검색/).first();
    await searchInput.fill('도톤보리', { timeout: 8000 }).catch(() => undefined);
    await wait(page, 1000);
    let placeSheet = await sheetText(page);
    rec('B9 장소 검색', '한글로 검색해도 EN 결과는 영문', /Dotonbori/.test(placeSheet), placeSheet.slice(0, 120));
    rec('B9 장소 검색', '결과 줄에 한글 장소명 없음', !/도톤보리/.test((placeSheet.match(/Dotonbori[^\n]{0,30}/) ?? [''])[0]), hangulBits(placeSheet));
    await page.screenshot({ path: path.join(ROOT, 'v2311_07_place_search_en.png') });
    await page.keyboard.press('Escape');
    await wait(page, 500);

    /* ── 플랜 B 시트 ── */
    await openPlan(page, 'plan_a');
    await page.locator('[data-day="1"]').first().click().catch(() => undefined);
    await wait(page, 900);
    const planBOpened = (await clickCard(page, 'item-more')) && (await (async () => {
      await wait(page, 400);
      return clickCard(page, 'item-plan-b');
    })());
    await wait(page, 1300);
    rec('B10 플랜B', '플랜 B 시트 열기(버튼 클릭)', planBOpened, '');
    dlg = await sheetText(page);
    rec('B10 플랜B', '시트 제목·이유 버튼 영문', /Swap in a backup in one tap/.test(dlg) && /Rainy day indoors/.test(dlg), dlg.slice(0, 90));
    rec('B10 플랜B', '문구에 한글 없음(데이터 제외)', !HANGUL.test(stripData(dlg)), hangulBits(stripData(dlg)));
    rec('B10 플랜B', '생성 문구가 영문 도시명 기반', /Osaka indoor|Osaka big-window|Osaka arcade/.test(dlg), (dlg.match(/Osaka [^\n]{0,40}/g) ?? []).slice(0, 2).join(' | '));
    rec('B10 플랜B', '제안 문구에 도시명이 두 번 겹치지 않음', !/Osaka, Japan indoor/.test(dlg), '');
    rec('B10 플랜B', '교체 버튼 영문', /Swap/.test(dlg), '');
    await page.screenshot({ path: path.join(ROOT, 'v2311_08_planb_en.png') });
    // 교체 실행 → 카드 제목이 영문 제안으로 바뀐다.
    await page.getByRole('button', { name: 'Swap', exact: true }).first().click().catch(() => undefined);
    await wait(page, 1600);
    const afterSwap = await bodyText(page);
    rec('B10 플랜B', '교체 후 카드에 영문 대체안', /Osaka indoor culture complex|Osaka big-window book cafe|Osaka indoor shopping arcade/.test(afterSwap.replace(/\s+/g, ' ')), (afterSwap.match(/Osaka [^\n]{0,40}/g) ?? []).slice(0, 2).join(' | '));
    await page.screenshot({ path: path.join(ROOT, 'v2311_09_planb_swapped_en.png') });

    /* ── 공유 화면(보낸 사람 EN) ── */
    await openPlan(page, 'plan_a');
    await page.goto(`${BASE}/#/s/slug-a`, { waitUntil: 'domcontentloaded' });
    await wait(page, 2400);
    let share = await bodyText(page);
    rec('B11 공유 화면', 'EN 목적지 칩 Osaka, Japan', /Osaka, Japan/.test(share), hangulBits(share));
    rec('B11 공유 화면', 'EN 현지 시간 줄 Osaka local', /Osaka local \d{2}:\d{2}/.test(share), (share.match(/Osaka local \d{2}:\d{2}/) ?? [''])[0]);
    await page.screenshot({ path: path.join(ROOT, 'v2311_10_share_en.png') });

    /* ══ D. 옛 공유 링크(?d=) ══════════════════════════ */
    step = 'D';
    const oldLink = `${BASE}/?d=${encodeURIComponent(oldShareCode())}#/s/link-old`;
    await page.goto(oldLink, { waitUntil: 'domcontentloaded' });
    await wait(page, 3000);
    const oldBody = await bodyText(page);
    rec('D1 옛 링크', '옛 링크가 열린다', /Dotonbori walk/.test(oldBody) && /Kuromon market/.test(oldBody), oldBody.slice(0, 90));
    rec('D1 옛 링크', '제목의 숙소 비번은 가려짐', !/4829/.test(oldBody) && !/namba2026/.test(oldBody), (oldBody.match(/Osaka[^\n]{0,30}/) ?? [''])[0]);
    rec('D1 옛 링크', '목적지 meta 없이도 EN 도시명', /Osaka/.test(oldBody), (oldBody.match(/Osaka[^\n]{0,20}/) ?? [''])[0]);
    rec('D1 옛 링크', '옛 링크 현지 시간 줄', /Osaka local \d{2}:\d{2}/.test(oldBody), (oldBody.match(/Osaka local \d{2}:\d{2}/) ?? [''])[0]);
    await page.screenshot({ path: path.join(ROOT, 'v2311_11_old_link_en.png') });

    // 언어를 바꿔 같은 옛 링크를 KO 로 열어도 열린다.
    await page.evaluate(() => localStorage.setItem('moaplan.lang.v1', 'ko'));
    await page.goto(oldLink, { waitUntil: 'domcontentloaded' });
    await wait(page, 2600);
    const oldKo = await bodyText(page);
    rec('D1 옛 링크', 'KO 로 열어도 정상', /도톤보리|Dotonbori/.test(oldKo) && /쿠로몬|Kuromon/.test(oldKo), oldKo.slice(0, 80));
    rec('D1 옛 링크', 'KO 화면에서도 비번 가려짐', !/4829/.test(oldKo), '');

    /* ══ C. 기초 CRUD(EN) ═════════════════════════════ */
    step = 'C';
    // C0. 삭제 → 실행 취소(되돌림) — 시드 일정에서 먼저 확인한다.
    await page.evaluate(() => localStorage.setItem('moaplan.lang.v1', 'en'));
    await openPlan(page, 'plan_a');
    await page.locator('[data-day="1"]').first().click().catch(() => undefined);
    await wait(page, 900);
    await clickCard(page, 'timeline-item-delete');
    await wait(page, 900);
    const delToast = await page.locator('[role="status"]').last().innerText().catch(() => '');
    rec('C0 삭제·되돌림', '삭제 토스트에 Undo 노출', /Undo/.test(delToast), delToast.replace(/\s+/g, ' ').slice(0, 90));
    rec('C0 삭제·되돌림', '삭제 문구가 영문', /Deleted/.test(delToast) && !HANGUL.test(delToast), delToast.replace(/\s+/g, ' ').slice(0, 90));
    if ((await page.getByTestId('toast-action').count()) > 0) {
      const deletedTitle = (delToast.match(/Deleted '([^']+)'/) ?? ['', ''])[1];
      await page.getByTestId('toast-action').first().dispatchEvent('click').catch(() => undefined);
      await wait(page, 2600);
      const back = await bodyText(page);
      rec('C0 삭제·되돌림', '되돌리면 카드가 돌아옴', Boolean(deletedTitle) && back.includes(deletedTitle), `${deletedTitle} → ${back.slice(0, 70)}`);
    }
    await page.evaluate(() => localStorage.setItem('moaplan.lang.v1', 'en'));
    await page.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
    await wait(page, 2200);
    await dismissTour(page);
    await clickTest(page, 'home-new-plan');
    await wait(page, 1200);
    await page.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined);
    await wait(page, 800);
    await page.locator('#plan-title').fill('V2311 CRUD trip').catch(() => undefined);
    await page.locator('#plan-start').fill('2027-02-10').catch(() => undefined);
    await wait(page, 200);
    await page.locator('#plan-end').fill('2027-02-11').catch(() => undefined);
    await wait(page, 200);
    await clickTest(page, 'newplan-submit');
    const created = await (async () => {
      const deadline = Date.now() + 15000;
      while (Date.now() < deadline && !/#\/plan\//.test(page.url())) await wait(page, 500);
      await wait(page, 1800);
      return /#\/plan\//.test(page.url());
    })();
    rec('C1 일정 생성', '새 일정 생성(EN)', created, page.url());
    dest = await txt(page, 'plan-destination-open').catch(() => '');
    rec('C1 일정 생성', '새 일정 목적지 영문', /Osaka/.test(dest) && !HANGUL.test(dest), dest);

    // 장소 추가(장소 시트 → 검색 → 저장)
    rec('C2 장소 추가', '빈 날에서 장소 시트 열기', await clickAddFirst(page), '');
    await wait(page, 1400);
    const input2 = page.getByPlaceholder(/Search|검색/).first();
    await input2.fill('오사카성', { timeout: 8000 }).catch(() => undefined);
    await wait(page, 1000);
    // 사전 결과(영문 이름) — '내 장소로 직접 입력' 과 헷갈리지 않게 Osaka Castle 로 찾는다.
    await page.locator('[role="dialog"] button').filter({ hasText: /Osaka Castle/ }).first().click().catch(() => undefined);
    await wait(page, 900);
    rec('C2 장소 추가', '폼 단계로 이동(저장 버튼 노출)', (await cnt(page, 'place-save')) > 0, '');
    await clickTest(page, 'place-save');
    await wait(page, 2200);
    let body2 = await bodyText(page);
    rec('C2 장소 추가', '장소가 타임라인에 담김', /Osaka Castle/.test(body2), (body2.match(/Osaka Castle[^\n]{0,20}/) ?? [''])[0]);
    rec('C2 장소 추가', 'EN 복수형 — 1곳은 1 place', /1 place\b/.test(body2) && !/1 places/.test(body2), (body2.match(/\d+ places?[^\n]{0,12}/) ?? [''])[0]);
    await page.screenshot({ path: path.join(ROOT, 'v2311_12_crud_added_en.png') });

    // 시간 수정 — 카드의 시간을 눌러 수정 창에서 15:30
    const hadTime = (await cnt(page, 'item-time')) > 0;
    rec('C3 시간 수정', '시간 버튼을 찾음', hadTime, 'item-time');
    if (hadTime) {
      await clickCard(page, 'item-time');
      await wait(page, 1000);
      await page.getByTestId('place-time').fill('15:30').catch(() => undefined);
      await clickTest(page, 'place-save');
      await wait(page, 2000);
      body2 = await bodyText(page);
      rec('C3 시간 수정', '카드 시간이 15:30 으로 바뀜', /15:30/.test(body2), (body2.match(/\d{2}:\d{2}/g) ?? []).slice(0, 5).join(','));
      await page.screenshot({ path: path.join(ROOT, 'v2311_13_time_edited_en.png') });
    }

    // 삭제 + 실행 취소
    const delFound = (await cnt(page, 'timeline-item-delete')) > 0;
    rec('C4 삭제', '삭제 버튼을 찾음', delFound, '');
    await clickCard(page, 'timeline-item-delete');
    await wait(page, 1200);
    if (/Osaka Castle/.test(await bodyText(page))) {
      await page.getByTestId('timeline-item-delete').first().dispatchEvent('click').catch(() => undefined);
      await wait(page, 1400);
    }
    rec('C4 삭제', '새 일정에서 항목 삭제', !/Osaka Castle/.test(await bodyText(page)), '');
    await page.screenshot({ path: path.join(ROOT, 'v2311_14_after_delete_en.png') });

    // 30일 일정의 마지막 날 경계
    await openPlan(page, 'plan_long');
    const longBody = await bodyText(page);
    rec('C5 경계', '30일 일정 열림(Day 1)', /Day 1|Long trip/.test(longBody), (longBody.match(/Day \d+/g) ?? []).slice(0, 3).join(','));
    await page.screenshot({ path: path.join(ROOT, 'v2311_15_long_day.png') });

    /* ── KO 화면은 저장값 그대로(회귀) ── */
    step = 'K';
    const ko = await newContext(browser, { lang: 'ko' });
    const koPage = ko.page;
    await openPlan(koPage, 'plan_a');
    dest = await txt(koPage, 'plan-destination-open');
    rec('K1 한국어 회귀', 'KO 목적지는 저장값 그대로', dest.includes('일본 오사카'), dest);
    const koLocal = await txt(koPage, 'plan-local-time-value');
    rec('K1 한국어 회귀', 'KO 현지 시간 칩 = 오사카 현지', /오사카 현지 \d{2}:\d{2}/.test(koLocal), koLocal);
    await openStash(koPage);
    const koStash = await bodyText(koPage);
    rec('K1 한국어 회귀', 'KO 지역 칩은 저장값', /서울 성동구/.test(koStash) && /오사카/.test(koStash), hangulBits(koStash));
    await koPage.screenshot({ path: path.join(ROOT, 'v2311_16_ko_regression.png') });

    // 시트 390px 가로 넘침
    const of1 = await overflowX(koPage);
    rec('K2 레이아웃', 'KO 화면 가로 넘침 없음', of1.doc <= 0, JSON.stringify(of1));
    const of2 = await overflowX(page);
    rec('K2 레이아웃', 'EN 화면 가로 넘침 없음', of2.doc <= 0, JSON.stringify(of2));

    // 깨진 공유 링크 — 화면이 비지 않고 안내가 나온다.
    step = 'D2';
    await page.goto(`${BASE}/?d=1z!!!broken#/s/link-broken`, { waitUntil: 'domcontentloaded' });
    await wait(page, 2600);
    const brokenBody = await bodyText(page);
    rec('D2 깨진 링크', '깨진 링크에 안내 문구', /no longer shared|not found|damaged|아직 공유되지|공유가 종료|받을 수 없/.test(brokenBody), brokenBody.replace(/\s+/g, ' ').slice(0, 90));
    rec('D2 깨진 링크', '깨진 링크에서 흰 화면 아님', brokenBody.trim().length > 20, brokenBody.slice(0, 40));
    await page.screenshot({ path: path.join(ROOT, 'v2311_17_broken_link_en.png') });

    const realErrors = pageErrors.filter((t) => !/IntersectionObserver/.test(t));
    rec('errors', '치명적 페이지 오류 없음', realErrors.length === 0, realErrors.join(' | ').slice(0, 300));
    rec('errors', '예상 밖 콘솔 오류 없음', consoleErrors.length === 0, consoleErrors.join(' | ').slice(0, 300));
  } catch (error) {
    rec('run', 'UI 검증 예외', false, String(error).slice(0, 500));
    await page.screenshot({ path: path.join(ROOT, 'v2311_99_error.png') }).catch(() => undefined);
  } finally {
    await browser.close();
    if (server) await server.close().catch(() => undefined);
  }

  const out = {
    version: 'v23.11',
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
  writeFileSync(path.join(ROOT, 'qa-results', 'v2311-ui.json'), JSON.stringify(out, null, 1));
  console.log(`\nUI ${out.total}건 · 통과 ${out.passed} · 실패 ${out.failed}`);
  if (out.failed) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
