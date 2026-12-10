/**
 * v23.13 회차 UI 검증 (데모 빌드 · 모바일 390×844).
 *
 *   npm run build:demo
 *   node scripts/v2313-check.mjs
 *
 * 이번 회차 축
 *   V. 버전 표시(0.8.13 · v23.13)
 *   C. EN 화면에서 내장 코스 퍼가기 — 제목·장소명·메모가 영문 사본으로 기록, KO 회귀
 *   D. 체크리스트 추천 묶음 — 같은 언어 두 번 담기 / 언어를 바꿔 다시 담기(중복 방지)
 *   E. 시간 미정 → 11:00 지정 시 09:00 과 13:00 사이로 자리 이동
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const PORT = Number(process.env.PORT ?? 4186);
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
const hangulBits = (text) => (text.match(/[\u3131-\u318E\uAC00-\uD7A3][^\n]{0,24}/g) ?? []).slice(0, 4).join(' | ');
const cnt = (p, id) => p.getByTestId(id).count();
const clickTest = (p, id) => p.getByTestId(id).first().click({ timeout: 8000 }).catch(() => undefined);
const dismissTour = async (p) => {
  for (let i = 0; i < 3; i += 1) {
    if ((await cnt(p, 'tour-skip-x')) === 0 && (await cnt(p, 'tour-skip')) === 0) return;
    await p.getByTestId('tour-skip-x').first().click({ force: true }).catch(() => undefined);
    await p.getByTestId('tour-skip').first().click({ force: true }).catch(() => undefined);
    await wait(p, 250);
  }
};

const mkItem = (patch = {}) => ({
  id: 'i1', plan_id: 'plan_chk', day_index: 1, sort_order: 1, time: '09:00', title: 'Breakfast', category: 'food',
  memo: '', address: '', cost: 0, is_custom_place: false, likes: 0, lat: null, lng: null,
  open_hours: '', closed_day: '', voucher: null, memo_pin: false, flight_id: null, flight_leg: null, ...patch,
});
const mkPlan = (patch = {}) => ({
  id: 'plan_chk', owner_id: 'u_demo_moa', title: 'Weekend in Seoul', kind: 'daily', start_date: '2026-12-19', end_date: '2026-12-19',
  destination: '서울', memo: '', emoji: '📅', share_slug: 'slug-chk', is_public: true,
  travel_mode: false, currency: 'KRW', exchange_rate: 1, checklist: [], budget_krw: 0, flights: [],
  pinned_info: [], polls: [], photos: [], live_status: {}, share_guests: [], split_settled: {}, is_public_template: false, clones_count: 0,
  created_at: '2026-12-01T00:00:00Z', updated_at: '2026-12-01T00:00:00Z', ...patch,
});

function seed() {
  return {
    seeded: true,
    plans: [mkPlan()],
    items: [
      mkItem({ id: 'i1', title: 'Breakfast', time: '09:00', sort_order: 1 }),
      mkItem({ id: 'i2', title: 'Lunch', time: '13:00', sort_order: 2 }),
      mkItem({ id: 'i3', title: 'Bookstore', time: '', sort_order: 3, category: 'cafe' }),
    ],
    members: [
      { id: 'm1', plan_id: 'plan_chk', user_id: 'u_demo_moa', name: 'Seongwoo', is_me: true, is_owner: true, role: 'owner', live_status: '준비중', live_updated_at: null, group_tag: '' },
    ],
    expenses: [],
    membersByPlan: { plan_chk: [] },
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
        if (!sessionStorage.getItem('moaplan:seeded.once')) {
          localStorage.setItem('moaplan:tour:optout', '1');
          localStorage.setItem('moaplan.lang.v1', langCode);
          localStorage.setItem('moaplan.demo.session.v1', JSON.stringify({ provider: 'google', name: 'Seongwoo', email: 'seongwoo@example.com', id: 'u_demo_moa', handle: 'seongwoo' }));
          localStorage.setItem('moaplan.demo.state.v2', JSON.stringify(data));
          sessionStorage.setItem('moaplan:seeded.once', '1');
        }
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

async function copyFromExplore(page, query) {
  await page.goto(`${BASE}/#/explore`, { waitUntil: 'domcontentloaded' });
  await wait(page, 2600);
  await dismissTour(page);
  await page.getByTestId('explore-search').fill(query);
  await wait(page, 700);
  const card = page.getByTestId('explore-result').first();
  await card.getByRole('button', { name: /Copy to my plans|내 일정으로 퍼가기/ }).click({ force: true }).catch(() => undefined);
  const deadline = Date.now() + 12000;
  while (Date.now() < deadline && !/#\/plan\//.test(page.url())) await wait(page, 300);
  await wait(page, 2200);
  await dismissTour(page);
  return page.url();
}

async function main() {
  mkdirSync(path.join(ROOT, 'qa-results'), { recursive: true });
  const inUse = await fetch(`${BASE}/`).then(() => true).catch(() => false);
  const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: PORT, strictPort: true }, logLevel: 'warn' });
  const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });

  try {
    /* ══ V. 버전 ═══════════════════════════════════════════ */
    step = 'V';
    const en = await newContext(browser, { lang: 'en' });
    const page = en.page;
    await page.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
    await wait(page, 2400);
    await dismissTour(page);
    await page.evaluate(() => {
      const button = [...document.querySelectorAll('button')].find((el) => (el.textContent ?? '').includes('Advanced'));
      button?.click();
    });
    await wait(page, 600);
    const meBody = await bodyText(page);
    rec('V 버전', '현재 버전(0.8.14 · v23.14) 표시', /0\.8\.14/.test(meBody) && /v23\.14/.test(meBody), (meBody.match(/0\.8\.\d+ \(v23\.\d+\)/) ?? [''])[0]);

    /* ══ C. EN 코스 퍼가기 ═════════════════════════════════ */
    step = 'C1 EN 퍼가기';
    const enUrl = await copyFromExplore(page, 'Busan');
    rec('C1 EN 퍼가기', '퍼간 일정 화면으로 이동', /#\/plan\/plan_/.test(enUrl), enUrl);
    const enBody = await bodyText(page);
    rec('C1 EN 퍼가기', '제목이 영문 + (copy)', /Busan Haeundae & Gwangalli 2-day walkable course \(copy\)/.test(enBody), (enBody.match(/Busan[^\n]{0,60}/) ?? [''])[0]);
    rec('C1 EN 퍼가기', '장소명이 영문', /Traditional pork soup at Haeundae/.test(enBody) && /Haeundae Blue Line Park Sky Capsule/.test(enBody), hangulBits(enBody));
    rec('C1 EN 퍼가기', '장소 메모가 영문', /Boiled pork set meal|Mipo → Cheongsapo/.test(enBody), hangulBits(enBody));
    rec('C1 EN 퍼가기', '한국어 장소명·메모가 남지 않음', !/돼지국밥|수육백반|스카이캡슐|드론쇼/.test(enBody), hangulBits(enBody));
    rec('C1 EN 퍼가기', "참고 줄 라벨 'Note'", /Note/.test(enBody) && /Copied from/.test(enBody), (enBody.match(/Note[^\n]{0,40}/) ?? [''])[0]);
    const enState = await demoState(page);
    const enPlan = (enState.plans ?? []).find((p) => /\(copy\)$/.test(p.title ?? '') && /Busan/.test(p.title ?? ''));
    const enItems = (enState.items ?? []).filter((i) => enPlan && i.plan_id === enPlan.id);
    rec('C1 EN 퍼가기', '저장된 사본 제목이 영문', Boolean(enPlan), enPlan?.title ?? '(none)');
    rec('C1 EN 퍼가기', '저장된 사본 장소 4곳이 영문', enItems.length === 4 && enItems.every((i) => !HANGUL.test(i.title) && !HANGUL.test(i.memo)), `${enItems.length} · ${enItems.map((i) => i.title).join(', ').slice(0, 160)}`);
    rec('C1 EN 퍼가기', '좌표·비용은 그대로', enItems.some((i) => i.cost === 14000 && i.lat === 35.1587), JSON.stringify(enItems[0] ? { cost: enItems[0].cost, lat: enItems[0].lat } : {}));
    await page.screenshot({ path: path.join(ROOT, 'v2313_01_en_copy_timeline.png') });

    /* ══ C. KO 회귀 ════════════════════════════════════════ */
    step = 'C2 KO 퍼가기';
    const ko = await newContext(browser, { lang: 'ko' });
    const koPage = ko.page;
    const koUrl = await copyFromExplore(koPage, '부산');
    const koBody = await bodyText(koPage);
    rec('C2 KO 퍼가기', 'KO 사본으로 이동', /#\/plan\/plan_/.test(koUrl), koUrl);
    rec('C2 KO 퍼가기', 'KO 제목 + (퍼옴)', /부산 해운대·광안리 1박 2일 뚜벅이 코스 \(퍼옴\)/.test(koBody), (koBody.match(/부산[^\n]{0,40}/) ?? [''])[0]);
    rec('C2 KO 퍼가기', 'KO 장소명 그대로', /해운대 전통 돼지국밥/.test(koBody), '');
    await koPage.screenshot({ path: path.join(ROOT, 'v2313_02_ko_copy_timeline.png') });

    /* ══ D. 체크리스트 추천 묶음 ═══════════════════════════ */
    step = 'D1 팩 두 번 담기';
    await page.goto(`${BASE}/#/plan/plan_chk`, { waitUntil: 'domcontentloaded' });
    await wait(page, 1800);
    // 한국어 화면에서 담고(한국어 문구로 저장) 나중에 English 로 바꿔 다시 담는 흐름을 본다.
    // 해시 이동은 문서를 다시 읽지 않으므로 언어를 바꾼 뒤 reload 한다.
    await page.evaluate(() => localStorage.setItem('moaplan.lang.v1', 'ko'));
    await page.reload({ waitUntil: 'domcontentloaded' });
    await wait(page, 2400);
    await dismissTour(page);
    // 지도 카드가 하단에 걸려도 하단 탭이 눌릴 수 있어야 한다(지도 조작 z-500 이 탭을 덮던 문제).
    const tabTap = await page.evaluate(() => {
      const el = document.querySelector('[data-testid="plan-subtab-checklist"]');
      if (!el) return 'no-tab';
      const r = el.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      if (!hit) return 'null';
      return el.contains(hit) ? 'self' : `${hit.tagName}.${String(hit.className).slice(0, 60)}`;
    });
    rec('D0 하단 탭', '지도 조작 버튼이 하단 탭을 덮지 않음', tabTap === 'self', tabTap);
    await clickTest(page, 'plan-subtab-checklist');
    await wait(page, 1200);
    const packId = await page.getByTestId('checklist-packs').locator('button[data-testid^="checklist-pack-"]').first().getAttribute('data-testid').catch(() => '');
    await clickTest(page, packId);
    await wait(page, 900);
    const countAfterFirst = (await demoState(page)).plans[0].checklist.length;
    await clickTest(page, packId);
    await wait(page, 900);
    const dBody = await bodyText(page);
    const countAfterSecond = (await demoState(page)).plans[0].checklist.length;
    rec('D1 팩 두 번 담기', '첫 담기로 항목이 늘어남', countAfterFirst > 0, String(countAfterFirst));
    const koTexts = (await demoState(page)).plans[0].checklist.filter((c) => HANGUL.test(c.text)).length;
    rec('D1 팩 두 번 담기', '한국어 화면에서는 한국어 문구로 담김', koTexts === countAfterFirst, `${koTexts}/${countAfterFirst}`);
    rec('D1 팩 두 번 담기', '같은 언어에서 두 번 담아도 중복 없음', countAfterSecond === countAfterFirst, `${countAfterFirst}→${countAfterSecond}`);
    rec('D1 팩 두 번 담기', '이미 담겼다는 안내', /이미 다 담겨 있어요|already on the list/.test(dBody), '');

    step = 'D2 언어 바꿔 다시 담기';
    await page.evaluate(() => localStorage.setItem('moaplan.lang.v1', 'en'));
    await page.reload({ waitUntil: 'domcontentloaded' });
    await wait(page, 2600);
    await dismissTour(page);
    await clickTest(page, 'plan-subtab-checklist');
    await wait(page, 1200);
    const enPackId = await page.getByTestId('checklist-packs').locator('button[data-testid^="checklist-pack-"]').first().getAttribute('data-testid').catch(() => '');
    await clickTest(page, enPackId);
    await wait(page, 900);
    const afterLang = (await demoState(page)).plans[0].checklist;
    const koCount = afterLang.filter((c) => HANGUL.test(c.text)).length;
    const enCount = afterLang.filter((c) => !HANGUL.test(c.text)).length;
    rec('D2 언어 교차', 'KO 로 담은 뒤 EN 에서 다시 담아도 늘지 않음', afterLang.length === countAfterFirst, `${countAfterFirst}→${afterLang.length} (KO ${koCount} · EN ${enCount})`);
    const d2Body = await bodyText(page);
    rec('D2 언어 교차', '영문 안내로 이미 담겼다고 알림', /already on the list|이미 다 담겨/.test(d2Body), '');
    await page.screenshot({ path: path.join(ROOT, 'v2313_03_checklist_pack.png') });

    /* ══ E. 시간 미정 → 시간 지정 정렬 ═════════════════════ */
    step = 'E 시간 지정';
    await page.evaluate(() => localStorage.setItem('moaplan.lang.v1', 'ko'));
    await page.reload({ waitUntil: 'domcontentloaded' });
    await wait(page, 2400);
    await dismissTour(page);
    await clickTest(page, 'plan-subtab-timeline');
    await wait(page, 1200);
    const orderBefore = (await demoState(page)).items
      .filter((i) => i.plan_id === 'plan_chk')
      .sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99') || a.sort_order - b.sort_order)
      .map((i) => i.title);
    void orderBefore;
    await page.getByTestId('item-time-missing').first().click({ force: true }).catch(() => undefined);
    await wait(page, 1000);
    await clickTest(page, 'place-time-unset');
    await wait(page, 500);
    await page.getByTestId('place-time').fill('11:00').catch(() => undefined);
    await clickTest(page, 'place-save');
    await wait(page, 1600);
    const savedItems = (await demoState(page)).items.filter((i) => i.plan_id === 'plan_chk');
    const bookstore = savedItems.find((i) => i.title === 'Bookstore');
    rec('E 시간 지정', '시간 미정 항목에 11:00 저장', bookstore?.time === '11:00', `${bookstore?.time}`);
    const timelineTitles = await page.evaluate(() =>
      [...document.querySelectorAll('[data-testid="item-time"]')].map((el) => (el.textContent ?? '').trim()),
    );
    rec('E 시간 지정', '타임라인이 09:00 → 11:00 → 13:00 순서', JSON.stringify(timelineTitles) === JSON.stringify(['09:00', '11:00', '13:00']), JSON.stringify(timelineTitles));
    await page.screenshot({ path: path.join(ROOT, 'v2313_04_time_order.png') });

    const realErrors = pageErrors.filter((t) => !/IntersectionObserver|ResizeObserver/.test(t));
    rec('errors', '치명적 페이지 오류 없음', realErrors.length === 0, realErrors.join(' | ').slice(0, 300));
    rec('errors', '예상 밖 콘솔 오류 없음', consoleErrors.length === 0, consoleErrors.join(' | ').slice(0, 300));
  } catch (error) {
    rec('run', 'UI 검증 예외', false, String(error).slice(0, 500));
    console.error(error);
  } finally {
    await browser.close();
    await server?.close?.();
  }

  const out = {
    version: 'v23.13',
    total: results.length,
    passed: results.filter((r) => r.ok).length,
    failed: results.filter((r) => !r.ok).length,
    consoleErrors,
    pageErrors,
    results,
  };
  writeFileSync(path.join(ROOT, 'qa-results', 'v2313-ui.json'), JSON.stringify(out, null, 1));
  console.log(`\nUI ${out.total}건 · 통과 ${out.passed} · 실패 ${out.failed}`);
  if (out.failed) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
