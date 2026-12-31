/**
 * v23.181 화면 검증 (데모, 390×844 · 360×800 · 320×568) — 디자인·UI 개편 49탄(무료·웹 · 새벽 집중 회차).
 *   ① [최우선·신규 회귀] 03-map 3곳 fixture — 핀 2 선택: 알약 행(map-selected-actions)이 지도 밖 도크 상단
 *      (actions.top ≥ map.bottom) · 알약 컨테이너 h 42(알약 34) · `.leaflet-control-attribution`(16px)과 교차 0 ·
 *      말풍선 자리 above · 다른 핀(흐린 3번 핀 포함) 교차 0 · 흐린 3번 핀 여유 실측 ≥4px · 말풍선 지도 안 · 넘침 0
 *      (390/360 · 선택/구간 강조 두 상태 · 캡처 4장)
 *   ② 체감 UX — 도크 문구 2탭 정합('구간 칩 두 번 탭 시 길찾기' → '강조 중 · 한 번 더 누르면 길찾기') 각 한 줄 ·
 *      CTA 화살표 lucide-arrow-up(↑ · 타임라인 카드는 지도 위 · chevron-down 0) · 05h 슬림 띠 '현재'↔밤 달 간격 ≥3px(390 4 · 360 3) ·
 *      날씨→환율 여백 ≥8px(390 27 · 360 23) · 말줄임 0 · '구름 조금' title · 한 줄(h 34) · 넘침 0 (390/360/320)
 *   ③ 명칭 정합 — 홈 카드 'AI 10초 코스' · 빈 일정 버튼 보이는 라벨 'AI 코스' + title/aria 'AI 10초 코스로 빈 날 채우기'
 *   ④ 마이 버전 0.8.181 (v23.181) · pageerror 0
 *
 *   npm run build:demo && npm run verify:v23181
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23181');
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

try {
  /* ───────── A: 03-map 3곳 fixture — 알약 행 지도 밖 · attribution 교차 0 · 말풍선·흐린 3번 핀 ───────── */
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
    await p.locator('[data-testid="route-map-seg"]').first().scrollIntoViewIfNeeded().catch(() => undefined);
    await p.waitForTimeout(600);
    const pinCount = await p.locator('.mp-pin').count();
    if (pinCount >= 2) await p.locator('.mp-pin').nth(1).click({ force: true }).catch(() => undefined);
    await p.waitForTimeout(700);
    /* v23.181 — 선택 알약 줄(42px)이 나타나며 아래 내용이 내려가므로 맨 아래까지 스크롤해 캡처한다(하단 액션 바가 탭바 위 온전히). */
    await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await p.waitForTimeout(300);
    const read = () => p.evaluate(() => {
      const q = (s) => document.querySelector(s);
      const rect = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) }; };
      const pop = q('.leaflet-popup');
      const wrapR = pop?.querySelector('.leaflet-popup-content-wrapper')?.getBoundingClientRect() ?? null;
      const wrap = rect(pop?.querySelector('.leaflet-popup-content-wrapper'));
      const map = rect(q('.leaflet-container'));
      const actions = rect(q('[data-testid="map-selected-actions"]'));
      const attr = rect(q('.leaflet-control-attribution'));
      const cta = q('[data-testid="map-selected-card-cta"]');
      const gEl = q('[data-testid="map-selected-google"]');
      const hit = (a, b) => Boolean(a && b && a.r > b.l && a.l < b.r && a.b > b.t && a.t < b.b);
      const pins2 = [...document.querySelectorAll('.mp-pin')].filter((el) => el.getAttribute('data-pin-state') !== 'selected').map((el) => {
        const r = el.getBoundingClientRect();
        const y = r.top + r.height / 2;
        return { state: el.getAttribute('data-pin-state'), l: r.left, r: r.right, t: r.top, b: r.bottom, cy: y, gap: wrapR ? Math.round(Math.max(Math.max(r.left - wrapR.right, wrapR.left - r.right), Math.max(r.top - wrapR.bottom, wrapR.top - r.bottom))) : null };
      });
      const faded = [...pins2].sort((a, b) => a.cy - b.cy)[0];
      const detail = q('[data-testid="map-transit-limit"]');
      const dirBtn = q('[data-testid="map-external-directions"]');
      const range = document.createRange(); if (detail) range.selectNodeContents(detail);
      const ctaSvgs = cta ? [...cta.querySelectorAll('svg')].map((s) => String(s.getAttribute('class') ?? '')) : [];
      const actRow = q('[data-testid="map-selected-actions"]');
      return {
        map, attr, actions, cta: rect(cta), google: rect(gEl), placement: actRow?.getAttribute('data-placement') ?? null,
        hitAttr: hit(actions, attr), gapActionsTopAttrBottom: actions && attr ? actions.t - attr.b : null, actionsAboveMap: Boolean(actions && map && actions.t >= map.b),
        pop: { pos: pop?.getAttribute('data-mp-popup-pos') ?? null, overlapAttr: pop?.getAttribute('data-mp-popup-overlap') ?? null, wrap, overlapPins: pins2.filter((x) => (x.gap ?? 0) < 0).length, minGap: pins2.length ? Math.min(...pins2.map((x) => x.gap ?? 0)) : null, fadedGap: faded?.gap ?? null, fadedCy: faded ? Math.round(faded.cy) : null, hitAct: hit(wrap, actions), inside: Boolean(wrap && map && wrap.l >= map.l && wrap.r <= map.r && wrap.t >= map.t && wrap.b <= map.b), pinsN: pins2.length },
        dock: { text: (detail?.innerText ?? '').trim(), lines: detail ? range.getClientRects().length : null, h: detail ? Math.round(detail.getBoundingClientRect().height) : null, r: detail ? Math.round(detail.getBoundingClientRect().right) : null, btnL: dirBtn ? Math.round(dirBtn.getBoundingClientRect().left) : null, title: detail?.getAttribute('title') ?? '' },
        ctaText: cta ? (cta.innerText ?? '').replace(/\s+/g, ' ').trim() : null, ctaAria: cta?.getAttribute('aria-label') ?? '', arrowUp: ctaSvgs.some((c) => /lucide-arrow-up/.test(c)), chevronDown: ctaSvgs.some((c) => /lucide-chevron-down/.test(c)),
        googleText: gEl ? (gEl.innerText ?? '').replace(/\s+/g, ' ').trim() : null, googleHref: gEl?.getAttribute('href') ?? null, googleAria: gEl?.getAttribute('aria-label') ?? '', googleTarget: gEl?.getAttribute('target') ?? '',
        legPins: [...document.querySelectorAll('.mp-pin')].filter((el) => el.getAttribute('data-pin-state') === 'leg').length, scrollW: document.documentElement.scrollWidth,
      };
    });
    /* 390 — 선택 */
    let G = await read();
    await shot(p, '01-map-selected-390');
    record(
      `①-390 선택 · 알약 행 지도 밖(도크 상단 ${G.actions?.t} ≥ 지도 ${G.map?.b}) · placement '${G.placement}' · 컨테이너 h ${G.actions?.h}(CTA ${G.cta?.h} · google ${G.google?.h}) · attribution ${G.attr?.w}×${G.attr?.h} @${G.attr?.l},${G.attr?.t}~${G.attr?.r},${G.attr?.b} · 교차 ${G.hitAttr} · 위 여백 ${G.gapActionsTopAttrBottom}px · 말풍선 '${G.pop.pos}'(overlap ${G.pop.overlapAttr}) · 다른 핀 교차 ${G.pop.overlapPins} · 흐린 3번 핀 여유 ${G.pop.fadedGap}px(cy ${G.pop.fadedCy}) · 말풍선∩알약 ${G.pop.hitAct} · 말풍선 지도 안 ${G.pop.inside} · 넘침 ${G.scrollW}`,
      Boolean(seeded) && pinCount === 3 && G.placement === 'dock-top' && G.actionsAboveMap === true && G.hitAttr === false && G.gapActionsTopAttrBottom >= 12 && G.attr?.h === 16 && G.attr?.w >= 180 && G.cta?.h === 34 && G.google?.h === 34 && G.actions?.h === 42 && G.pop.pos === 'above' && G.pop.overlapAttr === '0' && G.pop.overlapPins === 0 && (G.pop.fadedGap ?? 0) >= 4 && G.pop.hitAct === false && G.pop.inside === true && G.scrollW <= 390,
      JSON.stringify(G),
    );
    record(
      `②-390a 도크 기본 문구·CTA 화살표 — '${G.dock.text}'(한 줄 ${G.dock.lines} · r ${G.dock.r} < 버튼 ${G.dock.btnL}) · title 2탭 안내 포함 ${/한 번 누르면 지도에 강조 · 한 번 더 누르면 외부 지도 길찾기/.test(G.dock.title)} · CTA '${G.ctaText}' · arrow-up ${G.arrowUp} · chevron-down ${G.chevronDown} · aria '${G.ctaAria}' · 딥링크 '${G.googleText}' 34px · ${/^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=.+/.test(G.googleHref ?? '')}`,
      G.dock.text === '구간 칩 두 번 탭 시 길찾기' && G.dock.lines === 1 && G.dock.h === 14 && G.dock.r < G.dock.btnL && /한 번 누르면 지도에 강조 · 한 번 더 누르면 외부 지도 길찾기/.test(G.dock.title) && G.ctaText === '2번 장소 카드 보기' && G.arrowUp === true && G.chevronDown === false && /타임라인 카드로 이동/.test(G.ctaAria) && G.googleText === '구글맵에서 열기' && G.google?.h === 34 && /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=.+/.test(G.googleHref ?? ''),
      JSON.stringify({ dock: G.dock, ctaText: G.ctaText, ctaAria: G.ctaAria, arrowUp: G.arrowUp, google: G.google }),
    );
    /* 390 — 구간 칩 첫 탭(강조) */
    await p.locator('[data-testid="route-map-seg"]').first().click().catch(() => undefined);
    await p.waitForTimeout(550);
    await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await p.waitForTimeout(200);
    G = await read();
    await shot(p, '01-map-active-390');
    record(
      `②-390b 구간 강조 문구 — '${G.dock.text}'(한 줄 ${G.dock.lines} · r ${G.dock.r} < 버튼 ${G.dock.btnL}) · leg 핀 ${G.legPins} · 말풍선 유지 '${G.pop.pos}' · 흐린 3번 핀 여유 ${G.pop.fadedGap}px · 알약∩attr ${G.hitAttr} · 말풍선 지도 안 ${G.pop.inside}`,
      G.dock.text === '강조 중 · 한 번 더 누르면 길찾기' && G.dock.lines === 1 && G.dock.h === 14 && G.dock.r < G.dock.btnL && G.legPins >= 1 && G.pop.pos === 'above' && G.pop.overlapPins === 0 && (G.pop.fadedGap ?? 0) >= 4 && G.pop.hitAct === false && G.pop.inside === true && G.hitAttr === false && G.actionsAboveMap === true,
      JSON.stringify({ dock: G.dock, pop: G.pop, hitAttr: G.hitAttr }),
    );
    /* 360 — 같은 상태에서 폭이 줄어도: 알약 행 한 줄 · attribution 교차 0 · 말풍선 지도 안·여유 ≥4 */
    await p.setViewportSize({ width: 360, height: 800 });
    await p.waitForTimeout(650);
    await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await p.waitForTimeout(250);
    G = await read();
    if (!G.pop.wrap && (await p.locator('.mp-pin').count()) >= 2) {
      await p.locator('.mp-pin').nth(1).click({ force: true }).catch(() => undefined);
      await p.waitForTimeout(650);
      await p.locator('[data-testid="route-map-seg"]').first().click().catch(() => undefined);
      await p.waitForTimeout(500);
      await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await p.waitForTimeout(200);
      G = await read();
    }
    await shot(p, '01-map-active-360');
    record(
      `①-360 구간 강조 · 알약 행 지도 밖(${G.actions?.t} ≥ 지도 ${G.map?.b}) · h ${G.actions?.h}(CTA ${G.cta?.h}) · 한 줄(r ${G.actions?.r} ≤ 지도 ${G.map?.r}) · attribution ${G.attr?.w}×${G.attr?.h} @${G.attr?.l},${G.attr?.t}~${G.attr?.r},${G.attr?.b} · 교차 ${G.hitAttr} · 위 여백 ${G.gapActionsTopAttrBottom}px · 말풍선 '${G.pop.pos}'(overlap ${G.pop.overlapAttr}) · 다른 핀 교차 ${G.pop.overlapPins} · 흐린 3번 핀 여유 ${G.pop.fadedGap}px · 말풍선∩알약 ${G.pop.hitAct} · 지도 안 ${G.pop.inside} · 도크 '${G.dock.text}'(한 줄 ${G.dock.lines}) · 넘침 ${G.scrollW}`,
      G.placement === 'dock-top' && G.actionsAboveMap === true && G.hitAttr === false && G.gapActionsTopAttrBottom >= 12 && G.actions?.h === 42 && G.cta?.h === 34 && (G.actions?.r ?? 9999) <= (G.map?.r ?? 0) && G.pop.pos === 'above' && G.pop.overlapAttr === '0' && G.pop.overlapPins === 0 && (G.pop.fadedGap ?? 0) >= 4 && G.pop.hitAct === false && G.pop.inside === true && G.dock.text === '강조 중 · 한 번 더 누르면 길찾기' && G.dock.lines === 1 && G.scrollW <= 360,
      JSON.stringify(G),
    );
    await ctx.close();
  }

  /* ───────── B: 05h 슬림 띠 '구름 조금' 야간 — '현재'↔달 간격 · 날씨→환율 여백 ───────── */
  {
    const { ctx, p } = await makeCtx({ width: 390, height: 844 }, meteoBody(2, 0));
    await enterGuest(p);
    const newBtn = (await p.getByTestId('home-new-plan').count()) ? p.getByTestId('home-new-plan').first() : p.getByTestId('home-start-new').first();
    if (await newBtn.count()) {
      await newBtn.click().catch(() => undefined);
      await p.waitForSelector('[data-testid="newplan-quickcity-osaka"]', { timeout: 8000 }).catch(() => undefined);
      if (await p.getByTestId('newplan-quickcity-osaka').count()) await p.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined);
      await p.waitForSelector('[data-testid="newplan-submit"]', { timeout: 10000 }).catch(() => undefined);
      if (await p.locator('#plan-title').count()) { await p.locator('#plan-title').fill('오사카 2박 3일 먹방 & 감성 여행').catch(() => undefined); await p.waitForTimeout(200); }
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
    for (const [w, h] of [[390, 844], [360, 800], [320, 568]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      await p.evaluate(() => window.scrollTo(0, 0));
      await p.waitForTimeout(250);
      const F = await p.evaluate(() => {
        const q = (id) => document.querySelector(`[data-testid="${id}"]`);
        const el = q('travelbar'); const row = q('travelbar-row'); const dest = q('travelbar-destination'); const fx = q('travelbar-fx');
        const now = q('travelbar-weather-now'); const emoji = q('travelbar-weather-emoji'); const txt = q('travelbar-weather-text'); const out = q('travelbar-weather-out');
        if (!el || !row) return null;
        const db = dest?.getBoundingClientRect(); const fb = fx?.getBoundingClientRect(); const nb = now?.getBoundingClientRect(); const eb = emoji?.getBoundingClientRect(); const ob = out?.getBoundingClientRect();
        return {
          compact: el.getAttribute('data-compact'), h: Math.round(el.getBoundingClientRect().height), rowSW: row.scrollWidth, rowCW: row.clientWidth,
          text: (row.innerText ?? '').replace(/\s+/g, ' ').trim(), gapNowEmoji: nb && eb ? Math.round(eb.left - nb.right) : null, gapFx: db && fb ? Math.round(fb.left - db.right) : null,
          now: now ? (now.innerText ?? '').trim() : null, out: out ? { text: (out.innerText ?? '').trim(), display: getComputedStyle(out).display, right: ob ? Math.round(ob.right) : null } : null,
          wtext: txt ? { text: (txt.innerText ?? '').trim(), sw: txt.scrollWidth, cw: txt.clientWidth, title: txt.getAttribute('title') ?? '', aria: txt.getAttribute('aria-label') ?? '' } : null,
          emoji: emoji ? { night: emoji.getAttribute('data-night'), bg: getComputedStyle(emoji).backgroundColor, l: eb ? Math.round(eb.left) : null } : null,
          scrollW: document.documentElement.scrollWidth,
        };
      });
      await shot(p, `02-05h-cloudy-${w}`);
      const wide = w >= 360;
      record(
        `②-05h ${w} '구름 조금' 야간 — '현재'↔달 간격 ${F?.gapNowEmoji}px(≥3) · 날씨→환율 여백 ${F?.gapFx}px(≥8) · 문구 '${F?.wtext?.text}' sw≤cw ${F?.wtext?.sw}≤${F?.wtext?.cw} · title '${F?.wtext?.title}' aria '${F?.wtext?.aria}' · 한 줄 h ${F?.h} · 넘침 ${F?.rowSW}/${F?.rowCW} · '예보 밖' ${F?.out?.display}${wide ? `(r ${F?.out?.right} ≤ 환율 l ${F?.gapFx != null && F?.out?.right != null ? F.out.right + F.gapFx : '—'})` : ''} · ${F?.text}`,
        Boolean(F) && F.compact === '1' && F.h === 34 && F.rowSW <= F.rowCW && F.scrollW <= w && (F.gapNowEmoji ?? 0) >= 3 && (F.gapFx ?? 0) >= 8 && F.now === '현재' && F.wtext?.text === '구름' && F.wtext?.sw <= F.wtext?.cw && F.wtext?.title === '구름 조금' && F.wtext?.aria === '구름 조금' && F.emoji?.night === '1' && F.emoji?.bg === 'rgb(38, 54, 77)' && (wide ? F.out?.display !== 'none' && F.out?.text === '예보 밖' && /현재 .+° .+ ?예보 밖/.test(F.text) : F.out?.display === 'none' && /현재 .+° .+/.test(F.text)),
        JSON.stringify(F),
      );
    }
    await ctx.close();
  }

  /* ───────── C: 명칭 정합 — 홈 'AI 10초 코스' · 빈 일정 'AI 코스' + title/aria 'AI 10초 코스로 빈 날 채우기' ───────── */
  {
    const { ctx, p } = await makeCtx({ width: 390, height: 844 }, null);
    await enterGuest(p);
    const homeAi = await p.evaluate(() => {
      const el = document.querySelector('[data-testid="home-quick-ai"]');
      return el ? (el.innerText ?? '').replace(/\s+/g, ' ').trim() : null;
    });
    const newBtn = (await p.getByTestId('home-new-plan').count()) ? p.getByTestId('home-new-plan').first() : p.getByTestId('home-start-new').first();
    if (await newBtn.count()) {
      await newBtn.click().catch(() => undefined);
      await p.waitForSelector('[data-testid="newplan-quickcity-osaka"]', { timeout: 8000 }).catch(() => undefined);
      if (await p.getByTestId('newplan-quickcity-osaka').count()) await p.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined);
      await p.waitForSelector('[data-testid="newplan-submit"]', { timeout: 10000 }).catch(() => undefined);
      if (await p.locator('#plan-title').count()) { await p.locator('#plan-title').fill('부산 당일치기').catch(() => undefined); await p.waitForTimeout(200); }
      if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
      await p.waitForTimeout(1200);
      for (const label of ['건너뛰기', '나중에', '닫기']) {
        const b = p.getByRole('button', { name: label, exact: true }).first();
        if (await b.count()) { await b.click().catch(() => undefined); await p.waitForTimeout(300); }
      }
    }
    for (let i = 0; i < 30; i += 1) { if (await p.getByTestId('empty-ai-fill').count()) break; await p.waitForTimeout(400); }
    await p.waitForTimeout(400);
    const emptyAi = await p.evaluate(() => {
      const el = document.querySelector('[data-testid="empty-ai-fill"]');
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), title: el.getAttribute('title') ?? '', aria: el.getAttribute('aria-label') ?? '', h: Math.round(r.height), lines: el.getClientRects().length, sw: el.scrollWidth, cw: el.clientWidth, scrollW: document.documentElement.scrollWidth };
    });
    await shot(p, '03-empty-ai-label-390');
    record(
      `③ 명칭 정합 — 홈 '${homeAi}' · 빈 일정 버튼 보이는 라벨 '${emptyAi?.text}'(h ${emptyAi?.h} · 한 줄) · title '${emptyAi?.title}' · aria '${emptyAi?.aria}' · 넘침 ${emptyAi?.scrollW}`,
      Boolean(homeAi) && /AI 10초 코스/.test(homeAi) && Boolean(emptyAi) && /^✨ AI 코스/.test(emptyAi.text) && /무료 \d\/\d회/.test(emptyAi.text) && emptyAi.title === 'AI 10초 코스로 빈 날 채우기' && emptyAi.aria === 'AI 10초 코스로 빈 날 채우기' && emptyAi.h === 44 && emptyAi.sw <= emptyAi.cw && emptyAi.scrollW <= 390,
      JSON.stringify({ homeAi, emptyAi }),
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
console.log(`\n==== v23.181 화면 ${results.length}건 · 통과 ${pass} · 실패 ${fail} ====`);
if (fail > 0) process.exit(1);
