/**
 * v23.189 화면 검증 (데모, 390×844 · 360×800 · 320×568) — 디자인·UI 개편 51탄(무료·웹).
 *   ① 03-map 3곳 fixture — 선택 핀 말풍선 above · 차흰 핀 여유 실측 ≥5px · 말풍선 그림자 완화(0px 2px 10px) ·
 *      차흰 핀 회청색 rgb(91,107,128)·opacity 0.92·scale 0.9 · 숫자 대비 ≥4.5:1 · 그 다음 구간 칩 첫 탭(강조)에서 열린 말풍선이 **닫힌다**(.leaflet-popup 0) ·
 *      두 핀(leg/selected)만 남고 dock '강조 중 · 한 번 더 누르면 길찾기' · 알약 행 지도 밖 · attribution 교차 0 · 넘침 0
 *      (390/360 · 캡처: selected-390 · leg-390 · leg-360 · selected-360)
 *   ② 05h 슬림 띠 — 밤 '흐림': 남색 알약 + '밤' 글자 라벨 · '현재'↔아이콘 ≥3px · 날씨→환율 여백 ≥8px · 말줄임 0(390/360/320) ·
 *      낮 '흐림'(☁️): 회청색 구름 칩(#64748B · 밤 알약 #26364D 와 분리) · 360 밤 알약 좌우 여백 ≥2px · 낮 '강한 비': '강한 비' 띄어쓰기 복원 + title · 여백 ≥8px(390/360)
 *   ③ 05b 페이월 상태 띠 — 앞점(●) 1개(초록)만 · 출시 후 문장 금색 점 0 · 한 줄(390/360/320) · 넘침 0
 *   ④ 마이 버전 0.8.189 (v23.189) · pageerror 0
 *
 *   npm run build:demo && npm run verify:v23183
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23184');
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
const meteoBody = (code, isDay) => JSON.stringify({
  current: { temperature_2m: 4.2, weather_code: code, is_day: isDay },
  daily: { time: ['2026-12-31'], weather_code: [code], temperature_2m_max: [6], temperature_2m_min: [1], precipitation_probability_max: [30] },
});
const makeCtx = async (viewport, meteo) => {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
  await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
  if (meteo) await ctx.route('**://api.open-meteo.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: meteo })).catch(() => undefined);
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
const createOsakaPlan = async (p, title) => {
  const newBtn = (await p.getByTestId('home-new-plan').count()) ? p.getByTestId('home-new-plan').first() : p.getByTestId('home-start-new').first();
  if (await newBtn.count()) {
    await newBtn.click().catch(() => undefined);
    await p.waitForSelector('[data-testid="newplan-quickcity-osaka"]', { timeout: 8000 }).catch(() => undefined);
    if (await p.getByTestId('newplan-quickcity-osaka').count()) await p.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined);
    await p.waitForSelector('[data-testid="newplan-submit"]', { timeout: 10000 }).catch(() => undefined);
    if (await p.locator('#plan-title').count()) { await p.locator('#plan-title').fill(title).catch(() => undefined); await p.waitForTimeout(200); }
    if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
    await p.waitForSelector('[data-testid="plan-travel-toggle"]', { timeout: 25000 }).catch(() => undefined);
    await p.waitForTimeout(1000);
    for (const label of ['건너뛰기', '나중에', '닫기']) {
      const b = p.getByRole('button', { name: label, exact: true }).first();
      if (await b.count()) { await b.click().catch(() => undefined); await p.waitForTimeout(300); }
    }
  }
  for (let i = 0; i < 30; i += 1) { if (await p.getByTestId('timeline-add-first').count()) break; await p.waitForTimeout(400); }
  await p.waitForTimeout(700);
  if (await p.locator('[data-testid^="empty-landmark-chip-"]').count()) {
    await p.locator('[data-testid^="empty-landmark-chip-"]').first().click().catch(() => undefined);
    for (let i = 0; i < 60; i += 1) { if (await p.getByTestId('landmark-next-action').count()) break; await p.waitForTimeout(250); }
    await p.waitForTimeout(800);
  }
};

try {
  /* ───────── A: 03-map 3곳 fixture — 흐린 핀 숫자 시인성(회청색·opacity 0.92·대비) · 말풍선 여유 ───────── */
  {
    const { ctx, p } = await makeCtx({ width: 390, height: 844 }, null);
    await enterGuest(p);
    const seeded = await p.evaluate(() => {
      const key = 'moaplan.demo.state.v2';
      const st = JSON.parse(localStorage.getItem(key) ?? '{}');
      const base = st.plans?.[0];
      if (!base) return null;
      const plan = { ...base, id: 'plan_live3', title: '오사카 2박 3일 먹방 여행', start_date: '2027-01-21', end_date: '2027-01-23', share_slug: 'osaka-live3', is_public: false, photos: [], polls: [] };
      const rows = [
        ['구로몬 시장 먹거리 투어', '11:30', 'food', '참치 초밥·타코야키', 34.665, 135.506],
        ['난바 호텔 체크인', '15:00', 'stay', '짐 보관 후 산책', 34.666, 135.5012],
        ['도톤보리 & 글리코상', '18:30', 'sight', '해질 무렵 네온', 34.6687, 135.5013],
      ];
      const items = rows.map((r, i) => ({ id: `itm_plan_live3_1_${i}`, plan_id: 'plan_live3', day_index: 1, sort_order: i, time: r[1], title: r[0], category: r[2], memo: r[3], address: '일본 오사카', cost: 0, is_custom_place: true, likes: 0, lat: r[4], lng: r[5], open_hours: '', closed_day: '', voucher: null }));
      st.plans.push(plan); st.items.push(...items); st.members.push({ id: 'mem_live3_me', plan_id: 'plan_live3', name: '나', is_me: true, is_owner: true });
      localStorage.setItem(key, JSON.stringify(st));
      return { plans: st.plans.length, items: st.items.length };
    });
    await p.goto(`${BASE}/#/plan/plan_live3`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1800);
    for (let i = 0; i < 30; i += 1) { if (await p.getByTestId('plan-subtab-map').count()) break; await p.waitForTimeout(400); }
    const tab = p.getByTestId('plan-subtab-map');
    if (await tab.count()) { await tab.click().catch(() => undefined); await p.waitForTimeout(1200); }
    for (let i = 0; i < 30; i += 1) { if (await p.getByTestId('route-map-title').count()) break; await p.waitForTimeout(400); }
    /* ② v23.189 — 03-map-multi 맨 아래: 이전 장소 카드 버튼 잔상 제거(타임라인 끝 여유 h-10) */
    const bottomGeo = () => p.evaluate(() => {
      const rr = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { t: Math.round(b.top), b: Math.round(b.bottom), h: Math.round(b.height) }; };
      const header = document.querySelector('header.sticky');
      const card = document.querySelector('[data-testid="route-map-card"]');
      const title = document.querySelector('[data-testid="route-map-title"]');
      const btns = [...document.querySelectorAll('[data-testid="item-map-open"], [data-testid="item-directions"]')].map(rr);
      const bar = document.querySelector('.timeline-action-bar');
      const nav = document.querySelector('nav.fixed.inset-x-0.bottom-0') ?? document.querySelector('nav.fixed');
      const gap = document.querySelector('[data-testid="timeline-tail-gap"]');
      return { header: rr(header), card: rr(card), title: rr(title), prevBtnBottom: btns.length ? Math.max(...btns.map((b) => b.b)) : null, bar: rr(bar), nav: rr(nav), gap: rr(gap), scrollW: document.documentElement.scrollWidth };
    });
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(550);
      await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await p.waitForTimeout(450);
      const B = await bottomGeo();
      await shot(p, `02-map-multi-${w}`);
      record(
        `②-${w} 03-map-multi 맨 아래 — 이전 카드 버튼 줄 헤더 뒤로 숨음(버튼 bottom ${B.prevBtnBottom} ≤ 헤더 bottom ${B.header?.b}) · 지도 카드 top ${B.card?.t} ≥ 헤더 ${B.header?.b}−2 · 제목 top ${B.title?.t} ≥ 헤더+2 · 하단 액션 바 ${B.bar?.t}~${B.bar?.b} 탭바 ${B.nav?.t} 위 간격 ${(B.nav?.t ?? 0) - (B.bar?.b ?? 0)}px(≥8) · tail-gap h ${B.gap?.h}(28) · 넘침 ${B.scrollW}`,
        Boolean(B.header && B.card && B.title && B.bar && B.nav) && (B.prevBtnBottom ?? 999) <= B.header.b && B.card.t >= B.header.b - 2 && B.title.t >= B.header.b + 2 && B.nav.t - B.bar.b >= 8 && B.gap?.h === 28 && B.scrollW <= w,
        JSON.stringify(B),
      );
    }
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(450);
    await p.locator('[data-testid="route-map-seg"]').first().scrollIntoViewIfNeeded().catch(() => undefined);
    await p.waitForTimeout(600);
    const pinCount = await p.locator('.mp-pin').count();
    if (pinCount >= 2) await p.locator('.mp-pin').nth(1).click({ force: true }).catch(() => undefined);
    await p.waitForTimeout(700);
    await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await p.waitForTimeout(300);
    const read = () => p.evaluate(() => {
      const q = (s) => document.querySelector(s);
      const rect = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) }; };
      const pop = q('.leaflet-popup');
      const wrapR = pop?.querySelector('.leaflet-popup-content-wrapper')?.getBoundingClientRect() ?? null;
      const wrapEl = pop?.querySelector('.leaflet-popup-content-wrapper') ?? null;
      const wrap = rect(wrapEl);
      const map = rect(q('.leaflet-container'));
      const actions = rect(q('[data-testid="map-selected-actions"]'));
      const attr = rect(q('.leaflet-control-attribution'));
      const hit = (a, b) => Boolean(a && b && a.r > b.l && a.l < b.r && a.b > b.t && a.t < b.b);
      const pins = [...document.querySelectorAll('.mp-pin')].map((el) => {
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return { state: el.getAttribute('data-pin-state'), l: r.left, r: r.right, t: r.top, b: r.bottom, opacity: cs.opacity, transform: cs.transform, boxShadow: cs.boxShadow, bg: cs.backgroundColor, color: cs.color, gap: wrapR ? Math.round(Math.max(Math.max(r.left - wrapR.right, wrapR.left - r.right), Math.max(r.top - wrapR.bottom, wrapR.top - r.bottom))) : null };
      });
      const others = pins.filter((x) => x.state !== 'selected');
      const faded = others.filter((x) => x.state === 'dimmed').sort((a, b) => (a.t + a.b) - (b.t + b.b))[0];
      const detail = q('[data-testid="map-transit-limit"]');
      const ctxEl = q('[data-testid="map-selected-google-context"]');
      const ctaEl = q('[data-testid="map-selected-card-cta"]');
      const gEl2 = q('[data-testid="map-selected-google"]');
      const ctx = ctxEl ? { text: (ctxEl.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(ctxEl.getBoundingClientRect().height), fs: getComputedStyle(ctxEl).fontSize, before: ctxEl.getBoundingClientRect().bottom <= (ctaEl?.getBoundingClientRect().top ?? 0) + 1, ctaTop: ctaEl ? Math.round(ctaEl.getBoundingClientRect().top) : null, googleTop: gEl2 ? Math.round(gEl2.getBoundingClientRect().top) : null, ctaH: ctaEl ? Math.round(ctaEl.getBoundingClientRect().height) : null, googleH: gEl2 ? Math.round(gEl2.getBoundingClientRect().height) : null } : null;
      return {
        ctx,
        map, attr, actions, placement: q('[data-testid="map-selected-actions"]')?.getAttribute('data-placement') ?? null,
        hitAttr: hit(actions, attr), gapActionsTopAttrBottom: actions && attr ? actions.t - attr.b : null, actionsAboveMap: Boolean(actions && map && actions.t >= map.b),
        pop: { present: Boolean(pop), pos: pop?.getAttribute('data-mp-popup-pos') ?? null, overlapAttr: pop?.getAttribute('data-mp-popup-overlap') ?? null, wrap, wrapShadow: wrapEl ? getComputedStyle(wrapEl).boxShadow : null, overlapPins: others.filter((x) => (x.gap ?? 0) < 0).length, minGap: others.length && others.every((x) => x.gap != null) ? Math.min(...others.map((x) => x.gap ?? 0)) : null, fadedGap: faded?.gap ?? null, hitAct: hit(wrap, actions), inside: Boolean(wrap && map && wrap.l >= map.l && wrap.r <= map.r && wrap.t >= map.t && wrap.b <= map.b) },
        legPins: pins.filter((x) => x.state === 'leg').length, selPins: pins.filter((x) => x.state === 'selected').length, dimPins: pins.filter((x) => x.state === 'dimmed').length,
        faded: faded ? { opacity: faded.opacity, transform: faded.transform, boxShadow: faded.boxShadow, gap: faded.gap, bg: faded.bg, color: faded.color, contrast: (() => { const m = (faded.bg.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number).map((v) => v / 255); const a = Number(faded.opacity); const mapBg = [0.95, 0.94, 0.91]; const bg = m.map((v, i) => a * v + (1 - a) * mapBg[i]); const f = (x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4); const L = 0.2126 * f(bg[0]) + 0.7152 * f(bg[1]) + 0.0722 * f(bg[2]); return Math.round((1.05 / (L + 0.05)) * 100) / 100; })() } : null,
        dock: { text: (detail?.innerText ?? '').trim() },
        activeLeg: q('[data-active-leg]')?.getAttribute('data-active-leg') ?? null,
        actionsN: document.querySelectorAll('[data-testid="map-selected-actions"]').length,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    /* 390 — 선택 */
    let G = await read();
    await shot(p, '01-map-selected-390');
    record(
      `①-390 선택 — 말풍선 present ${G.pop.present} · 자리 '${G.pop.pos}'(overlap ${G.pop.overlapAttr}) · 그림자 '${G.pop.wrapShadow}' · 다른 핀 교차 ${G.pop.overlapPins} · 흐린 핀 여유 ${G.pop.fadedGap}px(≥5) · 흐린 핀 bg ${G.faded?.bg} · opacity ${G.faded?.opacity} · 대비 ${G.faded?.contrast}:1 · transform ${G.faded?.transform} · 알약행 지도 밖 ${G.actionsAboveMap}(${G.actions?.t} ≥ ${G.map?.b}) · attr 교차 ${G.hitAttr} · 위 여백 ${G.gapActionsTopAttrBottom}px · 넘침 ${G.scrollW}`,
      Boolean(seeded) && pinCount === 3 && G.pop.present === true && G.pop.pos === 'above' && G.pop.overlapAttr === '0' && G.pop.overlapPins === 0 && (G.pop.fadedGap ?? 0) >= 5 && (G.pop.minGap ?? 0) >= 5 && G.faded?.opacity === '0.92' && G.faded?.bg === 'rgb(91, 107, 128)' && (G.faded?.contrast ?? 0) >= 4.5 && /matrix\(0\.9,/.test(G.faded?.transform ?? '') && /0px 2px 10px/.test(G.pop.wrapShadow ?? '') && G.pop.hitAct === false && G.pop.inside === true && G.actionsAboveMap === true && G.hitAttr === false && G.gapActionsTopAttrBottom >= 12 && G.scrollW <= 390,
      JSON.stringify(G),
    );
    /* 390 — 구간 칩 첫 탭(강조): 말풍선이 닫힌다 */
    await p.locator('[data-testid="route-map-seg"]').first().click().catch(() => undefined);
    await p.waitForTimeout(650);
    await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await p.waitForTimeout(250);
    G = await read();
    await shot(p, '01-map-leg-390');
    record(
      `①-390b 구간 강조 — 말풍선 닫힘(present ${G.pop.present}) · activeLeg ${G.activeLeg ? '있음' : '없음'} · leg 핀 ${G.legPins} · selected 핀 ${G.selPins} · 흐린 핀 ${G.dimPins} · 도크 '${G.dock.text}' · 알약 행 ${G.actionsN}개(지도 밖 ${G.actionsAboveMap} · attr 교차 ${G.hitAttr}) · 넘침 ${G.scrollW}`,
      G.pop.present === false && Boolean(G.activeLeg) && G.legPins === 1 && G.selPins === 1 && G.dimPins === 1 && G.dock.text === '강조 중 · 한 번 더 누르면 길찾기' && G.actionsN === 1 && G.actionsAboveMap === true && G.hitAttr === false && G.scrollW <= 390,
      JSON.stringify({ pop: G.pop, legPins: G.legPins, selPins: G.selPins, dimPins: G.dimPins, dock: G.dock, actionsN: G.actionsN, hitAttr: G.hitAttr, activeLeg: G.activeLeg }),
    );
    /* 360 — 같은 강조 상태 */
    await p.setViewportSize({ width: 360, height: 800 });
    await p.waitForTimeout(650);
    await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await p.waitForTimeout(250);
    G = await read();
    await shot(p, '01-map-leg-360');
    record(
      `①-360 구간 강조 — 말풍선 닫힘(present ${G.pop.present}) · leg 핀 ${G.legPins} · selected 핀 ${G.selPins} · 흐린 핀 ${G.dimPins} · 도크 '${G.dock.text}' · 알약 행 지도 밖(${G.actions?.t} ≥ ${G.map?.b}) · h ${G.actions?.h} · attr 189×16 교차 ${G.hitAttr} · 위 여백 ${G.gapActionsTopAttrBottom}px · 넘침 ${G.scrollW}`,
      G.pop.present === false && G.legPins === 1 && G.selPins === 1 && G.dimPins === 1 && G.dock.text === '강조 중 · 한 번 더 누르면 길찾기' && G.actionsAboveMap === true && G.hitAttr === false && G.gapActionsTopAttrBottom >= 12 && G.actions?.h === 42 && G.scrollW <= 360,
      JSON.stringify(G),
    );
    /* 360 — 핀을 다시 눌러 선택 상태 말풍선 기하 재확인(말풍선 above · 흐린 핀 여유 ≥5) */
    await p.locator('.mp-pin').nth(1).click({ force: true }).catch(() => undefined);
    await p.waitForTimeout(700);
    await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await p.waitForTimeout(250);
    G = await read();
    await shot(p, '01-map-selected-360');
    record(
      `①-360b 선택 — 말풍선 present ${G.pop.present} · 자리 '${G.pop.pos}' · 다른 핀 교차 ${G.pop.overlapPins} · 흐린 핀 여유 ${G.pop.fadedGap}px(≥5) · bg ${G.faded?.bg} · opacity ${G.faded?.opacity} · 대비 ${G.faded?.contrast}:1 · 그림자 '${G.pop.wrapShadow}' · 지도 안 ${G.pop.inside} · attr 교차 ${G.hitAttr} · 넘침 ${G.scrollW}`,
      G.pop.present === true && G.pop.pos === 'above' && G.pop.overlapPins === 0 && (G.pop.fadedGap ?? 0) >= 5 && G.faded?.opacity === '0.92' && G.faded?.bg === 'rgb(91, 107, 128)' && (G.faded?.contrast ?? 0) >= 4.5 && /matrix\(0\.9,/.test(G.faded?.transform ?? '') && /0px 2px 10px/.test(G.pop.wrapShadow ?? '') && G.pop.inside === true && G.hitAttr === false && G.scrollW <= 360,
      JSON.stringify(G),
    );
    await ctx.close();
  }

  /* ───────── B: 05h 슬림 띠 — 밤 '흐림'(밤 라벨·알약 여백) · 낮 '흐림'(회청색 칩) · 낮 '강한 비'(띄어쓰기 복원) ───────── */
  const readBar = (pg) => pg.evaluate(() => {
    const q = (id) => document.querySelector(`[data-testid="${id}"]`);
    const el = q('travelbar'); const row = q('travelbar-row'); const dest = q('travelbar-destination'); const fx = q('travelbar-fx');
    const now = q('travelbar-weather-now'); const emoji = q('travelbar-weather-emoji'); const glyph = q('travelbar-weather-glyph'); const nightLabel = q('travelbar-weather-night-label'); const txt = q('travelbar-weather-text'); const out = q('travelbar-weather-out');
    if (!el || !row) return null;
    const db = dest?.getBoundingClientRect(); const fb = fx?.getBoundingClientRect(); const nb = now?.getBoundingClientRect(); const eb = emoji?.getBoundingClientRect(); const ob = out?.getBoundingClientRect();
    return {
      compact: el.getAttribute('data-compact'), h: Math.round(el.getBoundingClientRect().height), rowSW: row.scrollWidth, rowCW: row.clientWidth,
      text: (row.innerText ?? '').replace(/\s+/g, ' ').trim(), gapNowEmoji: nb && eb ? Math.round(eb.left - nb.right) : null, gapFx: db && fb ? Math.round(fb.left - db.right) : null,
      now: now ? (now.innerText ?? '').trim() : null, out: out ? { text: (out.innerText ?? '').trim(), display: getComputedStyle(out).display, right: ob ? Math.round(ob.right) : null } : null,
      wtext: txt ? { text: (txt.innerText ?? '').trim(), sw: txt.scrollWidth, cw: txt.clientWidth, title: txt.getAttribute('title') ?? '', aria: txt.getAttribute('aria-label') ?? '' } : null, cardGoogle: (() => { const a = q('item-data-source-google'); const p0 = a?.closest('[data-testid="item-data-source"]'); return a ? { text: (a.innerText ?? '').trim(), rects: a.getClientRects().length, srcSW: p0?.scrollWidth ?? null, srcCW: p0?.clientWidth ?? null, srcText: (p0?.innerText ?? '').replace(/\s+/g, ' ').trim() } : null; })(),
      emoji: emoji ? { night: emoji.getAttribute('data-night'), cloudChip: emoji.getAttribute('data-cloud-chip'), wetChip: emoji.getAttribute('data-wet-chip'), glyphFilter: glyph ? getComputedStyle(glyph).filter : null, bg: getComputedStyle(emoji).backgroundColor, w: eb ? Math.round(eb.width) : null, padL: eb && glyph ? Math.round(glyph.getBoundingClientRect().left - eb.left) : null, glyph: glyph ? (glyph.innerText ?? '').trim() : null, nightLabel: nightLabel ? (nightLabel.innerText ?? '').trim() : null, nightLabelFs: nightLabel ? getComputedStyle(nightLabel).fontSize : null } : null,
      scrollW: document.documentElement.scrollWidth,
    };
  });
  const slimFixtures = [
    { key: 'night-cloudy', code: 3, day: 0, widths: [[390, 844], [360, 800], [320, 568]] },
    { key: 'day-cloudy', code: 3, day: 1, widths: [[390, 844]] },
    { key: 'heavy-rain', code: 65, day: 1, widths: [[390, 844], [360, 800]] },
    { key: 'heavy-snow', code: 75, day: 1, widths: [[390, 844], [360, 800]] },
  ];
  for (const sf of slimFixtures) {
    const { ctx, p } = await makeCtx({ width: 390, height: 844 }, meteoBody(sf.code, sf.day));
    await enterGuest(p);
    await createOsakaPlan(p, '오사카 2박 3일 먹방 & 감성 여행');
    for (const [w, h] of sf.widths) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      await p.evaluate(() => window.scrollTo(0, 0));
      await p.waitForTimeout(250);
      const F = await readBar(p);
      await shot(p, `02-05h-${sf.key}-${w}`);
      const wide = w >= 360;
      if (sf.key === 'night-cloudy') {
        record(
          `②-05h 밤 '흐림' ${w} — 글리프 '${F?.emoji?.glyph}' · night '${F?.emoji?.night}' · 밤 라벨 '${F?.emoji?.nightLabel}'(${F?.emoji?.nightLabelFs}) · 알약 좌우 여백 ${F?.emoji?.padL}px(≥2) · 알약 bg ${F?.emoji?.bg} · '현재'↔아이콘 ${F?.gapNowEmoji}px(≥3) · 날씨→환율 여백 ${F?.gapFx}px(≥8) · 문구 '${F?.wtext?.text}' sw≤cw ${F?.wtext?.sw}≤${F?.wtext?.cw} · title '${F?.wtext?.title}' · h ${F?.h} · 한 줄 ${F?.rowSW}/${F?.rowCW} · 넘침 ${F?.scrollW} · ${F?.text}`,
          Boolean(F) && F.compact === '1' && F.h === 34 && F.rowSW <= F.rowCW && F.scrollW <= w && F.cardGoogle?.text === '구글맵 평점·영업시간 보기' && F.cardGoogle?.rects === 1 && (F.cardGoogle?.srcSW ?? 999) <= (F.cardGoogle?.srcCW ?? 0) && /^OSM · 구글맵 평점·영업시간 보기$/.test(F.cardGoogle?.srcText ?? '') && (w >= 380 ? (F.gapNowEmoji ?? 0) >= 4 : (F.gapNowEmoji ?? 0) >= 5) && (F.gapFx ?? 0) >= 8 && F.now === '현재' && F.wtext?.text === '흐림' && F.wtext?.sw <= F.wtext?.cw && F.wtext?.title === '흐림' && F.emoji?.night === '1' && F.emoji?.glyph === '☁️' && F.emoji?.nightLabel === '밤' && F.emoji?.nightLabelFs === '12px' && F.emoji?.bg === 'rgb(38, 54, 77)' && /brightness\(1\.8\)/.test(F.emoji?.glyphFilter ?? '') && (w >= 380 ? (F.emoji?.padL ?? 0) >= 2 : (F.emoji?.padL ?? 0) >= 3) && (wide ? F.out?.display !== 'none' && F.out?.text === '예보 밖' && /현재 ☁️ 밤 ?4° 흐림 ?예보 밖/.test(F.text) : F.out?.display === 'none' && /현재 ☁️ 밤 ?4° 흐림/.test(F.text)),
          JSON.stringify(F),
        );
      } else if (sf.key === 'day-cloudy') {
        record(
          `②-05h 낮 '흐림' ${w} — 글리프 '${F?.emoji?.glyph}' · night '${F?.emoji?.night}' · cloudChip '${F?.emoji?.cloudChip}' · 칩 bg ${F?.emoji?.bg}(밤 #26364D 와 분리) · 밤 라벨 ${F?.emoji?.nightLabel ?? '없음'} · 날씨→환율 여백 ${F?.gapFx}px(≥8) · 문구 '${F?.wtext?.text}' · 말줄임 ${F?.wtext?.sw}/${F?.wtext?.cw} · 넘침 ${F?.scrollW} · ${F?.text}`,
          Boolean(F) && F.compact === '1' && F.emoji?.night === '0' && F.emoji?.glyph === '☁️' && F.emoji?.cloudChip === '1' && F.emoji?.wetChip === '0' && F.emoji?.bg === 'rgb(100, 116, 139)' && (F.emoji?.nightLabel ?? null) === null && (F.gapFx ?? 0) >= 8 && F.wtext?.text === '흐림' && F.wtext?.sw <= F.wtext?.cw && F.scrollW <= 390,
          JSON.stringify(F),
        );
      } else if (sf.key === 'heavy-rain') {
        record(
          `②-05h 낮 '강한 비' ${w} — 문구 '${F?.wtext?.text}'(sw≤cw ${F?.wtext?.sw}≤${F?.wtext?.cw}) · title '${F?.wtext?.title}' · aria '${F?.wtext?.aria}' · 비 칩 wetChip '${F?.emoji?.wetChip}' bg ${F?.emoji?.bg}(#3D6EA8) · 날씨→환율 여백 ${F?.gapFx}px(≥8) · 한 줄 ${F?.rowSW}/${F?.rowCW} · 넘침 ${F?.scrollW} · ${F?.text}`,
          Boolean(F) && F.compact === '1' && F.wtext?.text === '강한 비' && F.wtext?.sw <= F.wtext?.cw && F.wtext?.title === '강한 비' && (F.wtext?.aria ?? '') === '' && (F.gapFx ?? 0) >= 8 && F.rowSW <= F.rowCW && F.scrollW <= w && F.emoji?.glyph === '🌧️' && F.emoji?.wetChip === '1' && F.emoji?.bg === 'rgb(61, 110, 168)',
          JSON.stringify(F),
        );
      } else {
        record(
          `②-05h 낮 '많은 눈' ${w} — 문구 '${F?.wtext?.text}'(sw≤cw ${F?.wtext?.sw}≤${F?.wtext?.cw}) · title '${F?.wtext?.title}' · 눈 칩 wetChip '${F?.emoji?.wetChip}' bg ${F?.emoji?.bg} · 날씨→환율 여백 ${F?.gapFx}px(≥8) · 한 줄 ${F?.rowSW}/${F?.rowCW} · 넘침 ${F?.scrollW} · ${F?.text}`,
          Boolean(F) && F.compact === '1' && F.wtext?.text === '많은 눈' && F.wtext?.sw <= F.wtext?.cw && F.wtext?.title === '많은 눈' && (F.gapFx ?? 0) >= 8 && F.rowSW <= F.rowCW && F.scrollW <= w && F.emoji?.glyph === '❄️' && F.emoji?.wetChip === '1' && F.emoji?.bg === 'rgb(61, 110, 168)',
          JSON.stringify(F),
        );
      }
    }
    await ctx.close();
  }

  /* ───────── C: 05b 페이월 상태 띠 — 앞점 1개(불릿 중복 정리) ───────── */
  {
    const { ctx, p } = await makeCtx({ width: 390, height: 844 }, null);
    await enterGuest(p);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1500);
    await p.getByText(/팀 패스/).first().click().catch(() => undefined);
    await p.waitForTimeout(1300);
    for (const [w, h] of [[390, 844], [360, 800], [320, 568]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(400);
      const D = await p.evaluate(() => {
        const dlg = document.querySelector('[role="dialog"]');
        if (!dlg) return null;
        const row = dlg.querySelector('[data-testid="pro-status-now-row"]');
        if (!row) return null;
        const dots = [...row.querySelectorAll('span.rounded-full.h-1\\.5, span[class*="h-1.5"]')].map((d) => ({ bg: getComputedStyle(d).backgroundColor, display: getComputedStyle(d).display, w: Math.round(d.getBoundingClientRect().width) }));
        const now = dlg.querySelector('[data-testid="pro-status-now"]'); const launch = dlg.querySelector('[data-testid="pro-status-launch"]');
        return { text: (row.innerText ?? '').replace(/\s+/g, ' ').trim(), dots, nowText: (now?.innerText ?? '').trim(), launchText: (launch?.innerText ?? '').trim(), rowH: Math.round(row.getBoundingClientRect().height), scrollW: document.documentElement.scrollWidth, dlgSW: dlg.scrollWidth, dlgCW: dlg.clientWidth };
      });
      if (w === 390) await shot(p, '03-paywall-status-390');
      if (w === 320) await shot(p, '03-paywall-status-320');
      record(
        `③ 05b 상태 띠 ${w} — '${D?.text}' · 앞점 ${D?.dots?.length}개(${JSON.stringify(D?.dots)}) · now '${D?.nowText}' · launch '${D?.launchText}' · rowH ${D?.rowH} · 넘침 ${D?.scrollW}/${D?.dlgSW}≤${D?.dlgCW}`,
        Boolean(D) && D.dots.length === 1 && D.dots[0].bg === 'rgb(58, 123, 100)' && D.dots[0].display !== 'none' && D.dots[0].w >= 6 && D.nowText.includes('지금 베타 · 이 기기만') && D.launchText === '출시 후 1명 결제 · 최대 10명' && D.scrollW <= w && D.dlgSW <= D.dlgCW,
        JSON.stringify(D),
      );
    }
    await ctx.close();
  }

  /* ───────── E: 05b 320 힌트 한 번 누름 — 상단 '계속 무료' 줄 잔상 0 · 공정 사용 어미 한 줄 ───────── */
  {
    const { ctx, p } = await makeCtx({ width: 320, height: 568 }, null);
    await enterGuest(p);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1500);
    await p.getByText(/팀 패스/).first().click().catch(() => undefined);
    await p.waitForTimeout(1300);
    await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
    await p.waitForTimeout(300);
    const hb = p.getByTestId('pro-scroll-hint');
    if (await hb.count()) { await hb.click().catch(() => undefined); await p.waitForTimeout(1000); }
    const E = await p.evaluate(() => {
      const rr = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { t: Math.round(b.top), b: Math.round(b.bottom), h: Math.round(b.height) }; };
      const dlg = document.querySelector('[role="dialog"]');
      const hdr = document.querySelector('[data-testid="pro-sticky-header"]');
      const acc = document.querySelector('[data-testid="pro-terms-accordion"]');
      const sum = acc?.querySelector('summary');
      const free = document.querySelector('[data-testid="pro-pass-free-box"]');
      const fair = document.querySelector('[data-testid="pro-fair-use"]');
      const spans = fair ? [...fair.querySelectorAll('span')].map((s) => ({ t: (s.innerText ?? '').trim(), rects: s.getClientRects().length, top: Math.round(s.getBoundingClientRect().top), b: Math.round(s.getBoundingClientRect().bottom) })) : [];
      const foot = document.querySelector('[data-testid="pro-trial-start"]')?.closest('div.sticky');
      return { open: acc?.open ?? null, scrollTop: dlg ? Math.round(dlg.scrollTop) : null, header: rr(hdr), acc: rr(acc), sum: rr(sum), free: rr(free), fair: rr(fair), fairSpans: spans, fairText: fair ? (fair.innerText ?? '').replace(/\s+/g, ' ').trim() : null, foot: rr(foot), cuts: (() => { const arr = []; if (!dlg || !foot) return arr; const fr = foot.getBoundingClientRect(); const walker = document.createTreeWalker(dlg, NodeFilter.SHOW_TEXT); let n = walker.nextNode(); while (n) { const t = (n.textContent ?? '').trim(); const par = n.parentElement; if (t && par && !foot.contains(par)) { const rg = document.createRange(); rg.selectNodeContents(n); for (const rc of Array.from(rg.getClientRects())) { if (rc.height > 0 && rc.top < fr.top - 1 && rc.bottom > fr.top + 1) arr.push(t.slice(0, 20)); } rg.detach?.(); } n = walker.nextNode(); } return arr; })(), scrollW: document.documentElement.scrollWidth };
    });
    await shot(p, '04-paywall-320-expanded');
    record(
      `⑤ 05b 320 힌트 한 번 누름 — 접이식 열림(${E.open}) · 맞춤: 헤더 bottom ${E.header?.b} ≤ 접이식 top ${E.acc?.t} · '계속 무료' 줄은 헤더 뒤로 숨음(free bottom ${E.free?.b} ≤ 헤더 bottom ${E.header?.b}) · 공정 사용 어미 한 줄: '${E.fairSpans?.[1]?.t}'(rects ${E.fairSpans?.[1]?.rects} · 자체 줄 top ${E.fairSpans?.[1]?.top} > 앞말 top ${E.fairSpans?.[0]?.top}) · 고정 CTA 경계 걸친 글줄 ${E.cuts?.length} · 넘침 ${E.scrollW}`,
      E.open === true && Boolean(E.header && E.acc) && E.acc.t >= E.header.b + 2 && (E.free?.b ?? 0) <= E.header.b && E.fairSpans?.[1]?.t === '제한될 수 있어요' && E.fairSpans?.[1]?.rects === 1 && E.fairSpans?.[1]?.top > (E.fairSpans?.[0]?.top ?? 0) && E.fairText === "'무제한'은 한 사람이 직접 쓰는 공정 사용 기준 안에서 제공돼요 · 자동화·대량 사용은 제한될 수 있어요" && Array.isArray(E.cuts) && E.cuts.length === 0 && E.scrollW <= 320,
      JSON.stringify(E),
    );
    await ctx.close();
  }

  /* ───────── D: 마이 버전 ───────── */
  {
    const { ctx, p } = await makeCtx({ width: 390, height: 844 }, null);
    await enterGuest(p);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1500);
    const adv = p.getByTestId('me-advanced-toggle').first();
    if (await adv.count()) { await adv.click().catch(() => undefined); await p.waitForTimeout(600); }
    const has = await p.evaluate((label) => document.body.innerText.includes(label), LABEL);
    record(`④ 마이 버전 — ${LABEL} 노출 · pageerror ${errors.length}`, has && errors.length === 0, `has=${has} errors=${errors.length} ${errors.slice(0, 2).join(' | ')}`);
    await ctx.close();
  }
} finally {
  await browser.close();
  if (server) await server.httpServer?.close?.();
}

const pass = results.filter((r) => r.ok).length;
const fail = results.length - pass;
console.log(`\n==== v23.189 화면 ${results.length}건 · 통과 ${pass} · 실패 ${fail} ====`);
if (fail > 0) process.exit(1);
