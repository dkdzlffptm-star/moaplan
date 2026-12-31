/**
 * v23.181 화면 검증 (데모, 390×844 · 360×800) — 디자인·UI 개편 47탄(무료·웹).
 *   ① 핀 말풍선 자동 자리 완성 — 라이브 예시와 같은 3곳(구로몬 → 난바 호텔 → 도톤보리) fixture:
 *      핀 2 선택 → 말풍선 자리 above · 다른 핀 교차 0 · 3번 핀 여유 ≥4px · 선택 알약 행 교차 0 · 지도 안 ·
 *      구간 칩 첫 탭(강조) 상태에서도 같음 · 390/360 캡처
 *   ② '구글맵에서 보기' 딥링크(OSM 폴백 해외) — 선택 핀 알약 행에 34px 알약 · google 검색 URL · aria 평점·리뷰·영업시간 ·
 *      한 줄 · 지도 안 · 넘침 0 · 390/360
 *   ③ 12곳 fixture(390/360) — 빠짐 안내가 뜻 단위 두 줄: '좌표 있는 12곳 중 11곳만 구글맵에 연결 —' /
 *      '11번 빠짐 · 그 구간은 구간 칩으로' · 각 한 줄 · 고아 단어 0 · innerText(정규화) 동일 · 캡처
 *   ④ 마이 버전 0.8.181 (v23.181) · pageerror 0
 *
 *   npm run build:demo && npm run verify:v23179
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23179');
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
const meteoBody = JSON.stringify({
  current: { temperature_2m: 4.2, weather_code: 51, is_day: 1 },
  daily: { time: ['2026-12-31'], weather_code: [51], temperature_2m_max: [6], temperature_2m_min: [1], precipitation_probability_max: [30] },
});
const makeCtx = async (viewport = { width: 390, height: 844 }) => {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
  await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
  await ctx.route('**://api.open-meteo.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: meteoBody })).catch(() => undefined);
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
const geo = (p) => p.evaluate(() => {
  const q = (s) => document.querySelector(s);
  const rect = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) }; };
  const pop = q('.leaflet-popup');
  const wrap = pop?.querySelector('.leaflet-popup-content-wrapper')?.getBoundingClientRect() ?? null;
  const map = q('.leaflet-container')?.getBoundingClientRect() ?? null;
  const actions = rect(q('[data-testid="map-selected-actions"]'));
  const attr = rect(q('.leaflet-control-attribution'));
  const cta = rect(q('[data-testid="map-selected-card-cta"]'));
  const gEl = q('[data-testid="map-selected-google"]');
  const pins2 = [...document.querySelectorAll('.mp-pin')].filter((el) => el.getAttribute('data-pin-state') !== 'selected').map((el) => { const r = el.getBoundingClientRect(); return { state: el.getAttribute('data-pin-state'), l: r.left, r: r.right, t: r.top, b: r.bottom }; });
  const gaps = wrap ? pins2.map((x) => { const dx = Math.max(x.l - wrap.right, wrap.left - x.r); const dy = Math.max(x.t - wrap.bottom, wrap.top - x.b); return Math.round(Math.max(dx, dy)); }) : [];
  const overlapPins = gaps.filter((g) => g < 0).length;
  const minGap = gaps.length ? Math.min(...gaps) : null;
  const hitAct = wrap && actions ? (wrap.right > actions.l && wrap.left < actions.r && wrap.bottom > actions.t && wrap.top < actions.b) : null;
  const hitAttr = actions && attr ? (actions.r > attr.l && actions.l < attr.r && actions.b > attr.t && actions.t < attr.b) : null;
  const inside = Boolean(wrap && map && wrap.left >= map.left && wrap.right <= map.right && wrap.top >= map.top && wrap.bottom <= map.bottom);
  return {
    pos: pop?.getAttribute('data-mp-popup-pos') ?? null, overlapAttr: pop?.getAttribute('data-mp-popup-overlap') ?? null,
    wrap: rect(pop?.querySelector('.leaflet-popup-content-wrapper')), map: rect(q('.leaflet-container')), actions, attr, cta, google: rect(gEl), hitAttr, placement: q('[data-testid="map-selected-actions"]')?.getAttribute('data-placement') ?? null,
    googleText: gEl ? (gEl.innerText ?? '').replace(/\s+/g, ' ').trim() : null, googleHref: gEl?.getAttribute('href') ?? null, googleAria: gEl?.getAttribute('aria-label') ?? '', googleTarget: gEl?.getAttribute('target') ?? '',
    overlapPins, minGap, hitAct, inside, pinsN: pins2.length, scrollW: document.documentElement.scrollWidth,
    ctaText: q('[data-testid="map-selected-card-cta"]') ? (q('[data-testid="map-selected-card-cta"]').innerText ?? '').replace(/\s+/g, ' ').trim() : null,
  };
});

try {
  /* ───────── A: 3곳 fixture(라이브 예시와 같은 좌표) — 핀 선택 말풍선 · 구글맵에서 보기 · 구간 강조 ───────── */
  {
    const { ctx, p } = await makeCtx({ width: 390, height: 844 });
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
    await p.locator('[data-testid="route-map-seg"]').first().scrollIntoViewIfNeeded().catch(() => undefined);
    await p.waitForTimeout(600);
    const pinCount = await p.locator('.mp-pin').count();
    if (pinCount >= 2) await p.locator('.mp-pin').nth(1).click({ force: true }).catch(() => undefined);
    await p.waitForTimeout(700);
    const G390 = await geo(p);
    await shot(p, '01-map-selected-390');
    record(
      `①-390 핀 선택 말풍선 — 자리 '${G390.pos}' · data-mp-popup-overlap ${G390.overlapAttr} · 다른 핀 교차 ${G390.overlapPins} · 3번 핀 여유 ${G390.minGap}px(≥4) · 선택 알약 행 교차 ${G390.hitAct} · 알약 행 지도 밖(도크 상단 ${G390.actions?.t} ≥ 지도 ${G390.map?.b}) · attribution 교차 ${G390.hitAttr} · 지도 안 · 넘침 0`,
      Boolean(seeded) && pinCount === 3 && Boolean(G390.wrap) && G390.pos === 'above' && G390.overlapAttr === '0' && G390.overlapPins === 0 && (G390.minGap ?? 0) >= 4 && G390.hitAct === false && G390.hitAttr === false && G390.placement === 'dock-top' && (G390.actions?.t ?? 0) >= (G390.map?.b ?? 0) && G390.inside === true && G390.scrollW <= 390,
      JSON.stringify(G390),
    );
    record(
      `②-390 '구글맵에서 열기' 딥링크 — '${G390.googleText}' · google maps search · aria 평점·리뷰·영업시간 · 34px · 알약 행 한 줄(컨테이너 h ${G390.actions?.h} · CTA h ${G390.cta?.h} · google h ${G390.google?.h}) · 지도 밖 · attribution 교차 ${G390.hitAttr} (attr ${G390.attr?.l},${G390.attr?.t}~${G390.attr?.r},${G390.attr?.b}) · CTA '${G390.ctaText}' · 넘침 0`,
      G390.googleText === '구글맵에서 열기' && /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=.+/.test(G390.googleHref ?? '') && /평점·리뷰·영업시간/.test(G390.googleAria) && G390.googleTarget === '_blank' && G390.google?.h === 34 && G390.cta?.h === 34 && (G390.actions?.h ?? 999) <= 42 && G390.hitAttr === false && G390.actions?.t >= G390.map?.b && G390.attr?.h === 16 && /^2번 장소 카드 보기$/.test(G390.ctaText ?? '') && G390.scrollW <= 390,
      JSON.stringify({ googleText: G390.googleText, href: G390.googleHref, aria: G390.googleAria, actions: G390.actions, attr: G390.attr, cta: G390.cta, google: G390.google, hitAttr: G390.hitAttr }),
    );
    /* 구간 칩 첫 탭(강조) — 말풍선 유지 + 같은 기하 */
    await p.locator('[data-testid="route-map-seg"]').first().click();
    await p.waitForTimeout(600);
    const GLEG = await geo(p);
    await shot(p, '01-map-leg-390');
    record(
      `①-390b 구간 강조 상태 — 말풍선 유지 · 자리 '${GLEG.pos}' · 다른 핀 교차 ${GLEG.overlapPins} · 3번 핀 여유 ${GLEG.minGap}px(≥4) · 선택 알약 행 교차 ${GLEG.hitAct} · attribution 교차 ${GLEG.hitAttr} · 지도 안`,
      Boolean(GLEG.wrap) && GLEG.overlapPins === 0 && (GLEG.minGap ?? 0) >= 4 && GLEG.hitAct === false && GLEG.hitAttr === false && GLEG.inside === true,
      JSON.stringify(GLEG),
    );
    /* 360 — 폭이 줄면 지도가 잘리며 말풍선이 밖으로 나가던 것 → 재배치로 지도 안·여유 유지 */
    await p.setViewportSize({ width: 360, height: 800 });
    await p.waitForTimeout(700);
    const G360 = await geo(p);
    await shot(p, '01-map-leg-360');
    record(
      `①-360 구간 강조 — 자리 '${G360.pos}' · 다른 핀 교차 ${G360.overlapPins} · 3번 핀 여유 ${G360.minGap}px(≥4) · 선택 알약 행 교차 ${G360.hitAct} · 알약 행 지도 밖(${G360.actions?.t} ≥ ${G360.map?.b}) · attribution 교차 ${G360.hitAttr} · 지도 안(왼쪽 ${G360.wrap?.l} ≥ 지도 ${G360.map?.l}) · 알약 행 한 줄(h ${G360.actions?.h} · r ${G360.actions?.r} ≤ 지도 ${G360.map?.r}) · 넘침 0`,
      Boolean(G360.wrap) && G360.overlapPins === 0 && (G360.minGap ?? 0) >= 4 && G360.hitAct === false && G360.hitAttr === false && (G360.actions?.t ?? 0) >= (G360.map?.b ?? 0) && G360.inside === true && G360.actions?.h === 42 && (G360.actions?.r ?? 9999) <= (G360.map?.r ?? 0) && G360.scrollW <= 360,
      JSON.stringify(G360),
    );
    await ctx.close();
  }

  /* ───────── B: 12곳 fixture — 빠짐 안내 두 줄(390/360) ───────── */
  {
    const { ctx, p } = await makeCtx({ width: 390, height: 844 });
    await enterGuest(p);
    const seeded = await p.evaluate(() => {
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
    await p.goto(`${BASE}/#/plan/plan_twelve`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1800);
    for (let i = 0; i < 30; i += 1) { if (await p.getByTestId('plan-subtab-map').count()) break; await p.waitForTimeout(400); }
    const tab = p.getByTestId('plan-subtab-map');
    if (await tab.count()) { await tab.click().catch(() => undefined); await p.waitForTimeout(1200); }
    for (let i = 0; i < 30; i += 1) { if (await p.getByTestId('route-map-title').count()) break; await p.waitForTimeout(400); }
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await p.waitForTimeout(600);
      const O = await p.evaluate(() => {
        const q = (id) => document.querySelector(`[data-testid="${id}"]`);
        const omitted = q('map-route-omitted');
        const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { l: Math.round(b.left), r: Math.round(b.right), t: Math.round(b.top), b: Math.round(b.bottom), h: Math.round(b.height) }; };
        const lines = omitted ? [...omitted.querySelectorAll('span[data-omitted-line]')].map((s) => ({ line: s.getAttribute('data-omitted-line'), text: (s.innerText ?? '').trim(), rects: s.getClientRects().length, h: Math.round(s.getBoundingClientRect().height), sw: s.scrollWidth, cw: s.clientWidth })) : [];
        return { text: omitted ? (omitted.innerText ?? '').replace(/\s+/g, ' ').trim() : null, nums: omitted?.getAttribute('data-omitted-numbers') ?? null, lines, rect: r(omitted), wrap: omitted ? getComputedStyle(omitted).wordBreak : null, segs: document.querySelectorAll('[data-testid="route-map-seg"]').length, scrollW: document.documentElement.scrollWidth };
      });
      await shot(p, `03-map-12places-${w}`);
      const L1 = O.lines.find((x) => x.line === '1');
      const L2 = O.lines.find((x) => x.line === '2');
      record(
        `③-${w} 12곳 빠짐 안내 두 줄 — 1줄 '${L1?.text}'(${L1?.rects}줄) · 2줄 '${L2?.text}'(${L2?.rects}줄 · 고아 단어 0) · 정규화 문장 동일 · 상자 ${O.rect?.h}px(≤36) · 구간 칩 ${O.segs} · 넘침 0`,
        Boolean(seeded) && O.nums === '11' && O.text === '좌표 있는 12곳 중 11곳만 구글맵에 연결 — 11번 빠짐 · 그 구간은 구간 칩으로' &&
          Boolean(L1) && L1?.text === '좌표 있는 12곳 중 11곳만 구글맵에 연결 —' && L1?.rects === 1 && L1?.sw <= L1?.cw + 1 &&
          Boolean(L2) && L2?.text === '11번 빠짐 · 그 구간은 구간 칩으로' && L2?.rects === 1 && L2?.sw <= L2?.cw + 1 && (L2?.text ?? '').split(' ').length >= 4 &&
          (O.rect?.h ?? 999) <= 36 && O.segs === 11 && O.scrollW <= w,
        JSON.stringify(O),
      );
    }
    await ctx.close();
  }

  /* ───────── C: 버전 · pageerror ───────── */
  {
    const { ctx, p } = await makeCtx({ width: 390, height: 844 });
    await enterGuest(p);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1300);
    await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight)).catch(() => undefined);
    await p.waitForTimeout(400);
    let bodyText = await p.evaluate(() => document.body.innerText);
    if (!bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`)) {
      const adv = p.getByTestId('me-advanced-toggle').first();
      if (await adv.count()) { await adv.click().catch(() => undefined); await p.waitForTimeout(700); bodyText = await p.evaluate(() => document.body.innerText); }
    }
    record(`④ 마이 버전 — ${LABEL} 노출 · pageerror 0`, bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`) && errors.length === 0, `has=${bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`)} errors=${errors.length} ${errors.slice(0, 2).join(' | ')}`);
    await ctx.close();
  }

  const pass = results.filter((r) => r.ok).length;
  console.log(`\n==== v23.181 화면 ${results.length}건 · 통과 ${pass} · 실패 ${results.length - pass} ====`);
  process.exitCode = results.length === pass ? 0 : 1;
} finally {
  await browser.close();
  if (server) server.httpServer?.close?.();
}
