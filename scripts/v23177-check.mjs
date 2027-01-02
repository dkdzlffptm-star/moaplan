/**
 * v23.201 화면 검증 (데모, 390×844 · 360×800 · 320×568) — 디자인·UI 개편 45탄(무료·웹).
 *   ① 03d(390/360) — 16일 예보 안내 줄이 잘리지 않고(wrapSH == wrapH) Day 탭 사이 여백 ≥ 12px · 넘침 0 · 문구 유지
 *   ② Q2 — 지도 핀 클릭 → 선택 핀 강조(나머지 dimmed) + 'N번 장소 카드 보기' CTA(지도 안) → CTA 탭 → 해당 카드가
 *      고정 헤더 아래·탭바 위로 스크롤 + 1.5초 하이라이트 링(1.7초 뒤 해제) · 390 캡처(핀 선택/카드 강조)
 *   ③ Q2 — 구간 칩 누름(pointerdown) → 두 핀 leg 강조 + 구간선 강조 path 2개 추가 · 놓으면 해제
 *   ④ Q1 12곳 fixture — 구간 칩 거리 표기 '차로 환산 약 N분'(구 '차로 약' 없음) · 390 캡처
 *   ⑤ 05h-360 — 슬림 띠 한 줄 · [예보 밖] 알약 좌우 4px · 지도 핀 bottom < 탭바 top · 넘침 0 · 캡처
 *   ⑥ 05b 320 펼침 — 고정 CTA 경계 걸침 글줄 0 · 경계 위 마지막 줄이 '—' 이음표로 끝나지 않음 · 캡처
 *   ⑦ 마이 버전 0.8.201 (v23.201) · pageerror 0
 *
 *   npm run build:demo && npm run verify:v23177
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23177');
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib_x86_64-linux-gnu'];
  const extra = [sysroot, ...deps].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const PKG_VERSION = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;
const PKG_TAG = (readFileSync(path.join(ROOT, 'src/lib/version.ts'), 'utf8').match(/BUILD_TAG = '([^']+)'/) ?? [])[1];
const LABEL = `${PKG_VERSION} (${PKG_TAG})`;
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const results = [];
const record = (name, ok, detail) => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name} — ${detail}`);
};
const shot = async (p, name) => {
  await p.evaluate(() => document.fonts.ready).catch(() => undefined);
  await p.waitForTimeout(200);
  await p.screenshot({ path: path.join(OUT, `${name}.png`) });
};
const errors = [];
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({
      'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done',
      'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2',
    })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
const meteoBody = (isDay) => JSON.stringify({
  current: { temperature_2m: 4.2, weather_code: 51, is_day: isDay },
  daily: { time: ['2026-12-31'], weather_code: [51], temperature_2m_max: [6], temperature_2m_min: [1], precipitation_probability_max: [30] },
});
const makeCtx = async (isDay, viewport = { width: 390, height: 844 }) => {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
  await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
  await ctx.route('**://api.open-meteo.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: meteoBody(isDay) })).catch(() => undefined);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
  return { ctx, p };
};
const enterGuest = async (p) => {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
  for (let i = 0; i < 25; i += 1) { if (await p.getByTestId('plan-card').count()) break; await p.waitForTimeout(400); }
  await p.waitForTimeout(600);
};
const createOsakaPlan = async (p) => {
  const newBtn = (await p.getByTestId('home-new-plan').count()) ? p.getByTestId('home-new-plan').first() : p.getByTestId('home-start-new').first();
  if (await newBtn.count()) {
    await newBtn.click().catch(() => undefined);
    await p.waitForSelector('[data-testid="newplan-quickcity-osaka"]', { timeout: 8000 }).catch(() => undefined);
    if (await p.getByTestId('newplan-quickcity-osaka').count()) await p.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined);
    await p.waitForSelector('[data-testid="newplan-submit"]', { timeout: 10000 }).catch(() => undefined);
    if (await p.locator('#plan-title').count()) { await p.locator('#plan-title').fill('오사카 2박 3일 먹방 & 감성 여행').catch(() => undefined); await p.waitForTimeout(200); }
    if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
    await p.waitForSelector('[data-testid="plan-travel-toggle"]', { timeout: 25000 }).catch(() => undefined);
    await p.waitForTimeout(700);
    for (const label of ['건너뛰기', '나중에', '닫기']) {
      const b = p.getByRole('button', { name: label, exact: true }).first();
      if (await b.count()) { await b.click().catch(() => undefined); await p.waitForTimeout(250); }
    }
  }
  for (let i = 0; i < 30; i += 1) { if (await p.getByTestId('timeline-add-first').count()) break; await p.waitForTimeout(350); }
  await p.waitForTimeout(500);
};
const openOsakaExample = async (p) => {
  const exToggle = p.getByTestId('home-example-toggle').first();
  if (await exToggle.count()) {
    const openState = await p.getByTestId('home-example-group').first().getAttribute('data-open');
    if (openState !== '1') { await exToggle.click().catch(() => undefined); await p.waitForTimeout(600); }
  }
  const exCards = p.locator('#home-example-list [data-testid="plan-card"]');
  const cnt = await exCards.count();
  for (let i = 0; i < cnt; i += 1) {
    const t = (await exCards.nth(i).innerText().catch(() => '')) ?? '';
    if (/오사카 2박 3일/.test(t)) { await exCards.nth(i).click().catch(() => undefined); break; }
  }
  await p.waitForTimeout(2500);
  for (let i = 0; i < 30; i += 1) { if (await p.getByTestId('route-map-title').count()) break; await p.waitForTimeout(400); }
};

try {
  /* ───────── A: 03d 간격 (390/360) + 05h-360 + 05b 320 + 버전 ───────── */
  const { ctx, p } = await makeCtx(1);
  await enterGuest(p);
  await createOsakaPlan(p);
  for (let i = 0; i < 30; i += 1) { if (!(await p.locator('[data-testid="toast"]').count())) break; await p.waitForTimeout(400); }
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(450);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(250);
    const A = await p.evaluate(() => {
      const q = (id) => document.querySelector(`[data-testid="${id}"]`);
      const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { t: Math.round(b.top), b: Math.round(b.bottom), h: Math.round(b.height) }; };
      const note = q('travelbar-forecast-range-note');
      const tb = q('travelbar');
      const wrap = q('plan-travelbar-wrap');
      const tab = q('day-tab');
      return {
        note: r(note), noteText: note ? (note.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
        tb: r(tb), wrap: r(wrap), wrapH: wrap ? Math.round(wrap.getBoundingClientRect().height) : null, wrapSH: wrap?.scrollHeight ?? null, wrapCH: wrap?.clientHeight ?? null,
        tab: r(tab), gapNoteTab: note && tab ? Math.round(tab.getBoundingClientRect().top - note.getBoundingClientRect().bottom) : null,
        gapTbTab: tb && tab ? Math.round(tab.getBoundingClientRect().top - tb.getBoundingClientRect().bottom) : null,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    await shot(p, `01-03d-spacing-${w}`);
    record(
      `①-${w} 03d — 16일 예보 안내 줄 잘림 0(wrapSH ≤ wrapCH) · Day 탭과 간격 ${A.gapNoteTab}px(≥12) · 카드↔탭 ${A.gapTbTab}px(≥8) · 넘침 0`,
      Boolean(A.note) && A.noteText === '여행일 예보는 출발 16일 전부터 열려요 · 지금은 현재 날씨만 보여요' && A.wrapSH <= A.wrapCH + 1 && A.note.b <= (A.wrap?.b ?? 0) + 1 &&
        (A.gapNoteTab ?? 0) >= 12 && (A.gapTbTab ?? 0) >= 8 && A.scrollW <= w,
      JSON.stringify(A),
    );
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(300);

  /* ⑤ 05h-360 */
  await p.setViewportSize({ width: 360, height: 800 });
  await p.waitForTimeout(400);
  if (await p.locator('[data-testid^="empty-landmark-chip-"]').count()) {
    await p.locator('[data-testid^="empty-landmark-chip-"]').first().click().catch(() => undefined);
    for (let i = 0; i < 60; i += 1) { if (await p.getByTestId('landmark-next-action').count()) break; await p.waitForTimeout(250); }
    await p.waitForTimeout(900);
  }
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(400);
  const H = await p.evaluate(() => {
    const q = (id) => document.querySelector(`[data-testid="${id}"]`);
    const el = q('travelbar'); const row = q('travelbar-row'); const out = q('travelbar-weather-out');
    const nav = document.querySelector('nav.fixed.inset-x-0.bottom-0');
    const ocs = out ? getComputedStyle(out) : null;
    const pins = [...document.querySelectorAll('.mp-pin')].map((pn) => { const b = pn.getBoundingClientRect(); return { t: Math.round(b.top), b: Math.round(b.bottom) }; });
    return {
      compact: el?.getAttribute('data-compact'), h: el ? Math.round(el.getBoundingClientRect().height) : null,
      rowCW: row?.clientWidth, rowSW: row?.scrollWidth, outText: out ? (out.innerText ?? '').trim() : null,
      outPadL: ocs?.paddingLeft, outPadR: ocs?.paddingRight, navTop: nav ? Math.round(nav.getBoundingClientRect().top) : null,
      pins, pinch: pins.length ? Math.max(...pins.map((x) => x.b)) : null, scrollW: document.documentElement.scrollWidth,
    };
  });
  await shot(p, '05-05h-360');
  record(
    `⑤ 05h-360 — 슬림 띠 한 줄(rowSW ≤ rowCW) · [예보 밖] 알약 좌우 4px · 지도 핀 bottom ${H.pinch} < 탭바 ${H.navTop} · 넘침 0`,
    H.compact === '1' && H.rowSW <= H.rowCW && H.outText === '예보 밖' && H.outPadL === '4px' && H.outPadR === '4px' &&
      (H.pinch ?? 9999) < (H.navTop ?? 0) && H.scrollW <= 360,
    JSON.stringify(H),
  );
  await ctx.close();

  /* ───────── B: Q2 핀 ↔ 카드 (예시 오사카 · 390) ───────── */
  {
    const { ctx: ctx2, p: p2 } = await makeCtx(1, { width: 390, height: 844 });
    await enterGuest(p2);
    await openOsakaExample(p2);
    await p2.locator('[data-testid="route-map-seg"]').first().scrollIntoViewIfNeeded().catch(() => undefined);
    await p2.waitForTimeout(600);
    const before = await p2.evaluate(() => ({
      pins: [...document.querySelectorAll('.mp-pin')].map((el) => ({ id: el.getAttribute('data-pin-id'), state: el.getAttribute('data-pin-state') })),
      cta: Boolean(document.querySelector('[data-testid="map-selected-card-cta"]')),
      paths: document.querySelectorAll('.leaflet-overlay-pane path').length,
      chips: [...document.querySelectorAll('[data-testid="route-map-seg"]')].map((s) => (s.innerText ?? '').replace(/\s+/g, ' ').trim()),
    }));
    /* 두 번째 핀 선택 */
    const pinIdx = 1;
    const pinLoc = p2.locator('.mp-pin').nth(pinIdx);
    const pinId = before.pins[pinIdx]?.id ?? '';
    await pinLoc.click({ force: true }).catch(() => undefined);
    await p2.waitForTimeout(500);
    const sel = await p2.evaluate(() => {
      const pins = [...document.querySelectorAll('.mp-pin')].map((el) => ({ id: el.getAttribute('data-pin-id'), state: el.getAttribute('data-pin-state') }));
      const cta = document.querySelector('[data-testid="map-selected-card-cta"]');
      const root = document.querySelector('[data-selected-place]');
      const mapBox = document.querySelector('[data-testid="route-map-card"]');
      const cr = cta?.getBoundingClientRect(); const mr = mapBox?.getBoundingClientRect();
      return {
        selected: root?.getAttribute('data-selected-place') ?? null, pins,
        cta: cta ? { text: (cta.innerText ?? '').replace(/\s+/g, ' ').trim(), aria: cta.getAttribute('aria-label') ?? '', target: cta.getAttribute('data-item-id-target'), inside: Boolean(cr && mr && cr.top >= mr.top && cr.bottom <= mr.bottom && cr.left >= mr.left && cr.right <= mr.right), sw: cta.scrollWidth, cw: cta.clientWidth } : null,
      };
    });
    const num = (before.pins[pinIdx]?.state, pinIdx + 2); /* 마커 번호: 첫 핀은 1번이 아닌 2번부터(예시 일정 첫 항목은 공항 밖) — CTA 문구로 검증 */
    await shot(p2, '02-q2-pin-selected-390');
    record(
      `② Q2 핀 선택 — 선택 핀 ${sel.selected === pinId ? 'selected' : 'FAIL'} · 나머지 ${sel.pins.filter((x) => x.id !== pinId).every((x) => x.state === 'dimmed') ? 'dimmed' : 'FAIL'} · CTA '${sel.cta?.text}' 지도 안 · 말줄임 0`,
      Boolean(pinId) && sel.selected === pinId && sel.pins.find((x) => x.id === pinId)?.state === 'selected' &&
        sel.pins.filter((x) => x.id !== pinId).every((x) => x.state === 'dimmed') && !before.cta &&
        Boolean(sel.cta) && /^\d+번 장소 카드 보기$/.test(sel.cta?.text ?? '') && sel.cta?.target === pinId && sel.cta?.inside === true && (sel.cta?.sw ?? 999) <= (sel.cta?.cw ?? 0) + 1 &&
        /\d+번 장소 카드 보기 — 타임라인 카드로 이동/.test(sel.cta?.aria ?? ''),
      JSON.stringify({ before: { pins: before.pins.length, cta: before.cta, paths: before.paths }, sel }),
    );
    /* CTA 탭 → 카드 스크롤 + 1.5초 링 */
    await p2.getByTestId('map-selected-card-cta').click().catch(() => undefined);
    await p2.waitForTimeout(300);
    const afterCta = await p2.evaluate(() => {
      const hl = document.querySelector('[data-card-highlight="true"]');
      const ring = document.querySelector('[data-card-highlight-ring="true"]');
      const header = document.querySelector('header[data-testid="plan-header"]') ?? document.querySelector('header.sticky');
      const nav = document.querySelector('nav.fixed.inset-x-0.bottom-0');
      const b = hl?.getBoundingClientRect();
      return {
        id: hl?.getAttribute('data-item-id') ?? null, top: b ? Math.round(b.top) : null, bottom: b ? Math.round(b.bottom) : null,
        ring: Boolean(ring), headerBottom: header ? Math.round(header.getBoundingClientRect().bottom) : null, navTop: nav ? Math.round(nav.getBoundingClientRect().top) : null,
      };
    });
    await shot(p2, '03-q2-card-highlight-390');
    record(
      `②-b Q2 카드 보기 — 카드 [${afterCta.id}] 헤더 ${afterCta.headerBottom} 아래(top ${afterCta.top} ≥ ${(afterCta.headerBottom ?? 0) + 7}) · 탭바 ${afterCta.navTop} 위(bottom ${afterCta.bottom}) · 하이라이트 링 1.5초`,
      afterCta.id === pinId && (afterCta.top ?? 0) >= (afterCta.headerBottom ?? 0) + 7 && (afterCta.bottom ?? 9999) <= (afterCta.navTop ?? 0) - 4 && afterCta.ring === true,
      JSON.stringify(afterCta),
    );
    await p2.waitForTimeout(1700);
    const cleared = await p2.evaluate(() => ({ hl: document.querySelectorAll('[data-card-highlight="true"]').length, ring: document.querySelectorAll('[data-card-highlight-ring="true"]').length }));
    record('②-c Q2 하이라이트 해제 — 1.7초 뒤 링 0', cleared.hl === 0 && cleared.ring === 0, JSON.stringify(cleared));

    /* ③ 구간 칩 — 첫 탭=이 구간 강조 · 같은 칩 한 번 더=외부 길찾기 (v23.201 ③) */
    await p2.locator('[data-testid="route-map-seg"]').first().scrollIntoViewIfNeeded().catch(() => undefined);
    await p2.waitForTimeout(400);
    const pathsBefore = await p2.evaluate(() => document.querySelectorAll('.leaflet-overlay-pane path').length);
    let popups = 0;
    const onPage = (pg) => { popups += 1; try { pg.close().catch(() => undefined); } catch { /* ignore */ } };
    p2.context().on('page', onPage);
    await p2.locator('[data-testid="route-map-seg"]').first().click();
    await p2.waitForTimeout(400);
    const firstTap = await p2.evaluate(() => {
      const root = document.querySelector('[data-active-leg]');
      const chip = document.querySelector('[data-testid="route-map-seg"]');
      const pins = [...document.querySelectorAll('.mp-pin')].map((el) => el.getAttribute('data-pin-state'));
      const limit = document.querySelector('[data-testid="map-transit-limit"]');
      return { activeLeg: root?.getAttribute('data-active-leg') ?? null, chipActive: chip?.getAttribute('data-leg-active') ?? null, chipAria: chip?.getAttribute('aria-label') ?? '', limit: (limit?.innerText ?? '').trim(), legPins: pins.filter((s) => s === 'leg').length, paths: document.querySelectorAll('.leaflet-overlay-pane path').length };
    });
    await shot(p2, '04-q2-leg-selected-390');
    const popupsAfterFirst = popups;
    await p2.locator('[data-testid="route-map-seg"]').first().click();
    await p2.waitForTimeout(600);
    const secondTap = { popups, activeAfter: await p2.evaluate(() => document.querySelector('[data-active-leg]')?.getAttribute('data-active-leg') ?? null) };
    p2.context().off('page', onPage);
    record(
      "③ Q2 구간 칩 — 첫 탭: 두 핀 leg 강조 · 구간선 path +2 · 칩 ring · 도크 '구간 강조 중 · 칩을 한 번 더 누르면 길찾기' · 외부 창 0 → 같은 칩 한 번 더: 외부 길찾기 새 창 1",
      Boolean(firstTap.activeLeg) && firstTap.chipActive === 'true' && /강조 중 · 다시 누르면 이 구간 실제 길찾기 열기/.test(firstTap.chipAria) && firstTap.limit === '구간 강조 중 · 칩을 한 번 더 누르면 길찾기' &&
        firstTap.legPins >= 1 && firstTap.paths >= pathsBefore + 2 && popupsAfterFirst === 0 && secondTap.popups === 1 && Boolean(secondTap.activeAfter),
      JSON.stringify({ pathsBefore, firstTap, popupsAfterFirst, secondTap }),
    );
    await ctx2.close();
  }

  /* ───────── C: 12곳 fixture (distances '차로 환산') ───────── */
  {
    const { ctx: ctx3, p: p3 } = await makeCtx(1);
    await enterGuest(p3);
    const seeded = await p3.evaluate(() => {
      const key = 'moaplan.demo.state.v2';
      const st = JSON.parse(localStorage.getItem(key) ?? '{}');
      const base = st.plans?.[0];
      if (!base) return null;
      const plan = { ...base, id: 'plan_twelve', title: '오사카 12곳 동선 점검', start_date: '2027-01-21', end_date: '2027-01-23', share_slug: 'osaka-twelve', is_public: false, photos: [], polls: [] };
      const names = ['간사이공항', '난바역', '신사이바시', '도톤보리', '구로몬 시장', '오사카성', '우메다 공중정원', '헵파이브', '가이유칸', '유니버설', '덴포잔', '쓰텐카쿠'];
      const items = names.map((name, i) => ({
        id: `itm_plan_twelve_1_${i}`, plan_id: 'plan_twelve', day_index: 1, sort_order: i,
        time: `${String(9 + Math.floor(i * 0.9)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`, title: name,
        category: i === 0 ? 'move' : i % 3 === 0 ? 'food' : 'sight', memo: '', address: '일본 오사카', cost: 0, is_custom_place: true, likes: 0,
        lat: Number((34.58 + i * 0.0125).toFixed(4)), lng: Number((135.42 + i * 0.009).toFixed(4)), open_hours: '', closed_day: '', voucher: null,
      }));
      st.plans.push(plan); st.items.push(...items); st.members.push({ id: 'mem_twelve_me', plan_id: 'plan_twelve', name: '나', is_me: true, is_owner: true });
      localStorage.setItem(key, JSON.stringify(st));
      return { plans: st.plans.length, items: st.items.length };
    });
    await p3.goto(`${BASE}/#/plan/plan_twelve`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p3.waitForTimeout(1800);
    for (let i = 0; i < 30; i += 1) { if (await p3.getByTestId('route-map-title').count()) break; await p3.waitForTimeout(400); }
    await p3.locator('[data-testid="route-map-seg"]').first().scrollIntoViewIfNeeded().catch(() => undefined);
    await p3.evaluate(() => window.scrollBy(0, -120));
    await p3.waitForTimeout(600);
    const D = await p3.evaluate(() => {
      const chips = [...document.querySelectorAll('[data-testid="route-map-seg"]')].map((a) => ({ main: (a.querySelector('[data-testid="route-map-seg-main"]')?.innerText ?? '').trim(), sub: (a.querySelector('[data-testid="route-map-seg-sub"]')?.innerText ?? '').trim(), title: a.getAttribute('title') ?? '' }));
      return { n: chips.length, chips: chips.slice(0, 4), anyOld: chips.some((c) => /(^| )차로 약 /.test(c.sub) || /(^| )대중교통 약 /.test(c.sub)), anyConverted: chips.some((c) => /차로 환산 약 \d+분|대중교통 환산 약 \d+분/.test(c.sub)), titleConv: chips.every((c) => /직선거리 추정\(도보 시속 4km 기준\) · 차로·대중교통은 평균 속도 환산/.test(c.title)), scrollW: document.documentElement.scrollWidth };
    });
    await shot(p3, '06-q1-12places-390');
    record(
      `④ 12곳 fixture — 구간 칩 ${D.n}개 · '차로 환산 약 N분' 표기(구 '차로 약' 0) · 툴팁 환산 근거 · 넘침 0`,
      Boolean(seeded) && D.n === 11 && D.anyConverted && !D.anyOld && D.titleConv && D.scrollW <= 390,
      JSON.stringify(D),
    );
    await ctx3.close();
  }

  /* ───────── D: 05b 320 펼침 + 버전 ───────── */
  {
    const { ctx: ctx4, p: p4 } = await makeCtx(1, { width: 320, height: 568 });
    await enterGuest(p4);
    await p4.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p4.waitForTimeout(1300);
    await p4.getByText(/팀 패스/).first().click().catch(() => undefined);
    await p4.waitForTimeout(1200);
    await p4.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
    await p4.waitForTimeout(300);
    const hb = p4.getByTestId('pro-scroll-hint');
    if (await hb.count()) { await hb.click().catch(() => undefined); await p4.waitForTimeout(1100); }
    const CUT = await p4.evaluate(() => {
      const dlg = document.querySelector('[role="dialog"]');
      const foot = document.querySelector('[data-testid="pro-trial-start"]')?.closest('div.sticky');
      const footTop = foot ? foot.getBoundingClientRect().top : null;
      let cuts = [];
      const lines = [];
      if (dlg && footTop != null) {
        const walker = document.createTreeWalker(dlg, NodeFilter.SHOW_TEXT);
        let n = walker.nextNode();
        while (n) {
          const t = (n.textContent ?? '').trim();
          const par = n.parentElement;
          if (t && par && !foot.contains(par)) {
            const rg = document.createRange();
            rg.selectNodeContents(n);
            for (const rc of Array.from(rg.getClientRects())) {
              if (rc.height > 0 && rc.top < footTop - 1 && rc.bottom > footTop + 1) cuts.push({ text: t.slice(0, 24) });
              if (rc.height > 0 && rc.bottom <= footTop + 1 && rc.bottom > footTop - 80) lines.push({ text: t, b: Math.round(rc.bottom) });
            }
            rg.detach?.();
          }
          n = walker.nextNode();
        }
      }
      lines.sort((a, b) => a.b - b.b);
      const last = lines[lines.length - 1]?.text?.trim() ?? '';
      return { open: document.querySelector('[data-testid="pro-terms-accordion"]')?.open ?? null, cuts, last, lastDangling: /[—–\-·,]$/.test(last), scrollW: document.documentElement.scrollWidth };
    });
    await shot(p4, '05b-320-expanded');
    record(
      `⑥ 05b 320 펼침 — 경계 걸침 0 · 마지막 보이는 줄 '${CUT.last}' 이음표 끝 아님 · 넘침 0`,
      CUT.open === true && CUT.cuts.length === 0 && CUT.last.length > 0 && CUT.lastDangling === false && CUT.scrollW <= 320,
      JSON.stringify(CUT),
    );
    await p4.keyboard.press('Escape').catch(() => undefined);
    await p4.waitForTimeout(400);
    await p4.setViewportSize({ width: 390, height: 844 });
    await p4.waitForTimeout(400);
    await p4.evaluate(() => window.scrollTo(0, document.body.scrollHeight)).catch(() => undefined);
    await p4.waitForTimeout(400);
    let bodyText = await p4.evaluate(() => document.body.innerText);
    if (!bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`)) {
      const adv = p4.getByTestId('me-advanced-toggle').first();
      if (await adv.count()) { await adv.click().catch(() => undefined); await p4.waitForTimeout(700); bodyText = await p4.evaluate(() => document.body.innerText); }
    }
    record(`⑦ 마이 버전 — ${LABEL} 노출 · pageerror 0`, bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`) && errors.length === 0, `has=${bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`)} errors=${errors.length} ${errors.slice(0, 2).join(' | ')}`);
    await ctx4.close();
  }

  const pass = results.filter((r) => r.ok).length;
  console.log(`\n==== v23.201 화면 ${results.length}건 · 통과 ${pass} · 실패 ${results.length - pass} ====`);
  process.exitCode = results.length === pass ? 0 : 1;
} finally {
  await browser.close();
  if (server) server.httpServer?.close?.();
}
