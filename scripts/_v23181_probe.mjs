/**
 * v23.204 탐색 프로브 — ① 03-map 3곳 fixture(알약 행 ↔ attribution · 말풍선 · 도크 문구 한 줄 · CTA 화살표)
 * ② 05h 슬림 띠 '현재' ↔ 밤 달 간격. 데모 빌드(dist)를 vite preview(4173) 로 띄워 잰다.
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23181-probe');
mkdirSync(OUT, { recursive: true });
{
  const deps = ['/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib_x86_64-linux-gnu'].filter(existsSync);
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = deps.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({
      'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done',
      'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2',
    })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
const meteoBody = JSON.stringify({
  current: { temperature_2m: 4.2, weather_code: 2, is_day: 0 },
  daily: { time: ['2026-12-31'], weather_code: [2], temperature_2m_max: [6], temperature_2m_min: [1], precipitation_probability_max: [30] },
});
const makeCtx = async (viewport, meteo) => {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
  await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
  if (meteo) await ctx.route('**://api.open-meteo.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: meteo })).catch(() => undefined);
  const p = await ctx.newPage();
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
  /* A: 3곳 fixture */
  {
    const { ctx, p } = await makeCtx({ width: 390, height: 844 }, null);
    await enterGuest(p);
    await p.evaluate(() => {
      const key = 'moaplan.demo.state.v2';
      const st = JSON.parse(localStorage.getItem(key) ?? '{}');
      const base = st.plans?.[0];
      const plan = { ...base, id: 'plan_live3', title: '오사카 2박 3일 먹방 여행', start_date: '2027-01-21', end_date: '2027-01-23', share_slug: 'osaka-live3', is_public: false, photos: [], polls: [] };
      const rows = [
        ['구로몬 시장 먹거리 투어', '11:30', 'food', '참치 초밥·타코야키', 34.665, 135.506],
        ['난바 호텔 체크인', '15:00', 'stay', '짐 보관 후 산책', 34.666, 135.5012],
        ['도톤보리 & 글리코상', '18:30', 'sight', '해질 무렵 네온', 34.6687, 135.5013],
      ];
      const items = rows.map((r, i) => ({ id: `itm_plan_live3_1_${i}`, plan_id: 'plan_live3', day_index: 1, sort_order: i, time: r[1], title: r[0], category: r[2], memo: r[3], address: '일본 오사카', cost: 0, is_custom_place: true, likes: 0, lat: r[4], lng: r[5], open_hours: '', closed_day: '', voucher: null }));
      st.plans.push(plan); st.items.push(...items); st.members.push({ id: 'mem_live3_me', plan_id: 'plan_live3', name: '나', is_me: true, is_owner: true });
      localStorage.setItem(key, JSON.stringify(st));
    });
    await p.goto(`${BASE}/#/plan/plan_live3`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1800);
    for (let i = 0; i < 30; i += 1) { if (await p.getByTestId('plan-subtab-map').count()) break; await p.waitForTimeout(400); }
    const tab = p.getByTestId('plan-subtab-map');
    if (await tab.count()) { await tab.click().catch(() => undefined); await p.waitForTimeout(1200); }
    for (let i = 0; i < 30; i += 1) { if (await p.getByTestId('route-map-title').count()) break; await p.waitForTimeout(400); }
    await p.locator('[data-testid="route-map-seg"]').first().scrollIntoViewIfNeeded().catch(() => undefined);
    await p.waitForTimeout(600);
    if (await p.locator('.mp-pin').count() >= 2) await p.locator('.mp-pin').nth(1).click({ force: true }).catch(() => undefined);
    await p.waitForTimeout(700);
    const read = () => p.evaluate(() => {
      const q = (s) => document.querySelector(s);
      const rect = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) }; };
      const pop = q('.leaflet-popup');
      const wrapR = pop?.querySelector('.leaflet-popup-content-wrapper')?.getBoundingClientRect() ?? null;
      const wrap = rect(pop?.querySelector('.leaflet-popup-content-wrapper'));
      const mapR = q('.leaflet-container')?.getBoundingClientRect() ?? null;
      const map = rect(q('.leaflet-container'));
      const actions = rect(q('[data-testid="map-selected-actions"]'));
      const attr = rect(q('.leaflet-control-attribution'));
      const cta = q('[data-testid="map-selected-card-cta"]');
      const hit = (a, b) => Boolean(a && b && a.r > b.l && a.l < b.r && a.b > b.t && a.t < b.b);
      const pins2 = [...document.querySelectorAll('.mp-pin')].filter((el) => el.getAttribute('data-pin-state') !== 'selected').map((el) => { const r = el.getBoundingClientRect(); return { state: el.getAttribute('data-pin-state'), l: r.left, r: r.right, t: r.top, b: r.bottom }; });
      const gaps = wrapR ? pins2.map((x) => { const dx = Math.max(x.l - wrapR.right, wrapR.left - x.r); const dy = Math.max(x.t - wrapR.bottom, wrapR.top - x.b); return Math.round(Math.max(dx, dy)); }) : [];
      const detail = q('[data-testid="map-note-detail"]');
      const detSpan = q('[data-testid="map-transit-limit"]');
      const dirBtn = q('[data-testid="map-external-directions"]');
      const dRange = document.createRange(); dRange.selectNodeContents(detSpan);
      const detRects = dRange.getClientRects().length;
      const ctaSvg = cta ? [...cta.querySelectorAll('svg')].map((s) => String(s.getAttribute('class') ?? '')) : [];
      return {
        map, attr, actions, cta: rect(cta), attrHitActions: hit(actions, attr), gapActAttr: actions && attr ? attr.t - actions.b : null,
        actionsInsideMap: Boolean(actions && map && actions.l >= map.l && actions.r <= map.r && actions.b <= map.b),
        pop: { pos: pop?.getAttribute('data-mp-popup-pos') ?? null, overlapAttr: pop?.getAttribute('data-mp-popup-overlap') ?? null, wrap, minGap: gaps.length ? Math.min(...gaps) : null, overlapPins: gaps.filter((g) => g < 0).length, hitAct: hit(wrap, actions), inside: Boolean(wrap && map && wrap.l >= map.l && wrap.r <= map.r && wrap.t >= map.t && wrap.b <= map.b), pins: pins2.map((x) => ({ st: x.state, gap: wrapR ? Math.round(Math.max(Math.max(x.l - wrapR.right, wrapR.left - x.r), Math.max(x.t - wrapR.bottom, wrapR.top - x.b))) : null })) },
        dock: { text: (detSpan?.innerText ?? '').trim(), lines: detRects, h: detSpan ? Math.round(detSpan.getBoundingClientRect().height) : null, sw: detSpan?.scrollWidth ?? null, cw: detSpan?.clientWidth ?? null, l: detSpan ? Math.round(detSpan.getBoundingClientRect().left) : null, r: detSpan ? Math.round(detSpan.getBoundingClientRect().right) : null, btnL: dirBtn ? Math.round(dirBtn.getBoundingClientRect().left) : null, title: detSpan?.getAttribute('title') ?? '' },
        ctaSvg, arrowDown: ctaSvg.some((c) => /arrow-down/.test(c)), chevronDown: ctaSvg.some((c) => /chevron-down/.test(c)), scrollW: document.documentElement.scrollWidth,
      };
    });
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(650);
      await p.evaluate(() => window.scrollTo(0, document.getElementById('route-map-seg')?.getBoundingClientRect().top ? 0 : 0));
      await p.locator('[data-testid="route-map-seg"]').first().scrollIntoViewIfNeeded().catch(() => undefined);
      await p.waitForTimeout(450);
      if (!(await p.locator('.leaflet-popup').count()) && (await p.locator('.mp-pin').count()) >= 2) {
        await p.locator('.mp-pin').nth(1).click({ force: true }).catch(() => undefined);
        await p.waitForTimeout(650);
      }
      console.log(`A-${w} selected`, JSON.stringify(await read()));
      await p.screenshot({ path: path.join(OUT, `map-selected-${w}.png`) });
      /* 첫 탭 → 강조 상태 */
      await p.locator('[data-testid="route-map-seg"]').first().click().catch(() => undefined);
      await p.waitForTimeout(550);
      console.log(`A-${w} active`, JSON.stringify(await read()));
      await p.screenshot({ path: path.join(OUT, `map-active-${w}.png`) });
      /* 한 번 더 누르면 다음 반복을 위해 선택 해제(다시 탭하면 외부 창이 열리므로 상태만 초기화) */
      if (w === 390) {
        await p.locator('.mp-pin').nth(1).click({ force: true }).catch(() => undefined);
        await p.waitForTimeout(300);
      }
    }
    await ctx.close();
  }
  /* B: 05h 슬림 띠 */
  {
    const { ctx, p } = await makeCtx({ width: 390, height: 844 }, meteoBody);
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
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      await p.evaluate(() => window.scrollTo(0, 0));
      await p.waitForTimeout(250);
      const F = await p.evaluate(() => {
        const q = (id) => document.querySelector(`[data-testid="${id}"]`);
        const row = q('travelbar-row'); const dest = q('travelbar-destination'); const fx = q('travelbar-fx');
        const now = q('travelbar-weather-now'); const emoji = q('travelbar-weather-emoji'); const txt = q('travelbar-weather-text');
        const R = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return { l: Math.round(b.left), r: Math.round(b.right), w: Math.round(b.width) }; };
        const db = dest?.getBoundingClientRect(); const fb = fx?.getBoundingClientRect(); const nb = now?.getBoundingClientRect(); const eb = emoji?.getBoundingClientRect();
        return { compact: q('travelbar')?.getAttribute('data-compact'), h: Math.round(q('travelbar')?.getBoundingClientRect().height ?? 0), text: (row?.innerText ?? '').replace(/\s+/g, ' ').trim(), gapNowEmoji: nb && eb ? Math.round(eb.left - nb.right) : null, gapFx: db && fb ? Math.round(fb.left - db.right) : null, now: R(now), emoji: R(emoji), wtext: txt ? { t: (txt.innerText ?? '').trim(), sw: txt.scrollWidth, cw: txt.clientWidth, title: txt.getAttribute('title') } : null, rowSW: row?.scrollWidth, rowCW: row?.clientWidth, scrollW: document.documentElement.scrollWidth };
      });
      console.log(`B-${w}`, JSON.stringify(F));
      await p.screenshot({ path: path.join(OUT, `05h-cloudy-${w}.png`) });
    }
    await ctx.close();
  }
} finally {
  await browser.close();
  if (server) server.httpServer?.close?.();
}
