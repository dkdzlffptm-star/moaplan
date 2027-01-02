/**
 * v23.206 탐색 프로브 — ① 03-map 3곳 fixture(흐린 핀 bg·opacity·숫자 대비·말풍선 여유)
 * ② 05h 슬림 띠: 밤 '흐림'(알약 여백·'밤' 라벨) · 낮 '흐림'(회청색 칩) · 낮 '강한 비'/'많은 눈'(띄어쓰기 복원 여백).
 * 데모 빌드(dist)를 vite preview(4173) 로 띄워 잰다.
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23184-probe');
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
      const pop = q('.leaflet-popup');
      const wrapR = pop?.querySelector('.leaflet-popup-content-wrapper')?.getBoundingClientRect() ?? null;
      const wrap = pop?.querySelector('.leaflet-popup-content-wrapper')?.getBoundingClientRect() ?? null;
      const mapR = q('.leaflet-container')?.getBoundingClientRect() ?? null;
      const actionsR = q('[data-testid="map-selected-actions"]')?.getBoundingClientRect() ?? null;
      const attrR = q('.leaflet-control-attribution')?.getBoundingClientRect() ?? null;
      const hit = (a, b) => Boolean(a && b && a.right > b.left && a.left < b.right && a.bottom > b.top && a.top < b.bottom);
      const pins = [...document.querySelectorAll('.mp-pin')].map((el) => {
        const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
        const gap = wrapR ? Math.round(Math.max(Math.max(r.left - wrapR.right, wrapR.left - r.right), Math.max(r.top - wrapR.bottom, wrapR.top - r.bottom))) : null;
        return { state: el.getAttribute('data-pin-state'), text: (el.textContent ?? '').trim(), gap, opacity: cs.opacity, bg: cs.backgroundColor, color: cs.color, transform: cs.transform, boxShadow: cs.boxShadow, w: Math.round(r.width) };
      });
      const others = pins.filter((x) => x.state !== 'selected');
      const parse = (c) => (c.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number).map((v, i) => (c.includes('rgba') || c.includes('rgb(') ? v : v)).map((v) => v / 255);
      const lum = ([r, g, b]) => { const f = (x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4); return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
      const dim = pins.find((x) => x.state === 'dimmed');
      let contrast = null;
      if (dim) {
        const bgc = parse(dim.bg); const a = Number(dim.opacity);
        /* 지도 배경(밝은 회색 #f2efe9 가정) 위에 합성한 흐린 핀 바탕과 흰 글자의 명목 대비 */
        const bg = bgc.map((v, i) => a * v + (1 - a) * ([0.95, 0.94, 0.91][i]));
        const l1 = Math.max(lum(bg), lum([1, 1, 1])); const l2 = Math.min(lum(bg), lum([1, 1, 1]));
        contrast = Math.round(((l1 + 0.05) / (l2 + 0.05)) * 100) / 100;
      }
      const rect = (r) => (r ? { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) } : null);
      return {
        pop: { present: Boolean(pop), pos: pop?.getAttribute('data-mp-popup-pos') ?? null, wrap: rect(wrap), overlapPins: others.filter((x) => (x.gap ?? 0) < 0).length, minGap: others.length ? Math.min(...others.map((x) => x.gap ?? 0)) : null, fadedGap: dim?.gap ?? null, hitAct: hit(wrap, actionsR), inside: Boolean(wrap && mapR && wrap.left >= mapR.left && wrap.right <= mapR.right && wrap.top >= mapR.top && wrap.bottom <= mapR.bottom) },
        pins, dimContrast: contrast, attrHitActions: hit(actionsR, attrR), scrollW: document.documentElement.scrollWidth,
      };
    });
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(650);
      await p.locator('[data-testid="route-map-seg"]').first().scrollIntoViewIfNeeded().catch(() => undefined);
      await p.waitForTimeout(450);
      if (!(await p.locator('.leaflet-popup').count()) && (await p.locator('.mp-pin').count()) >= 2) {
        await p.locator('.mp-pin').nth(1).click({ force: true }).catch(() => undefined);
        await p.waitForTimeout(650);
      }
      console.log(`A-${w} selected`, JSON.stringify(await read()));
      await p.screenshot({ path: path.join(OUT, `map-selected-${w}.png`) });
      if (w === 390) {
        await p.locator('.mp-pin').nth(1).click({ force: true }).catch(() => undefined);
        await p.waitForTimeout(300);
      }
    }
    await ctx.close();
  }
  /* B: 05h 슬림 띠 3가지 날씨 */
  const slimFixtures = [
    { key: 'night-cloudy', code: 3, day: 0, widths: [[390, 844], [360, 800], [320, 568]] },
    { key: 'day-cloudy', code: 3, day: 1, widths: [[390, 844], [360, 800]] },
    { key: 'heavy-rain', code: 65, day: 1, widths: [[390, 844], [360, 800], [320, 568]] },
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
      const F = await p.evaluate(() => {
        const q = (id) => document.querySelector(`[data-testid="${id}"]`);
        const row = q('travelbar-row'); const dest = q('travelbar-destination'); const fx = q('travelbar-fx');
        const now = q('travelbar-weather-now'); const emoji = q('travelbar-weather-emoji'); const glyph = q('travelbar-weather-glyph'); const nightLabel = q('travelbar-weather-night-label'); const txt = q('travelbar-weather-text');
        const db = dest?.getBoundingClientRect(); const fb = fx?.getBoundingClientRect(); const nb = now?.getBoundingClientRect(); const eb = emoji?.getBoundingClientRect();
        return {
          compact: q('travelbar')?.getAttribute('data-compact'), h: Math.round(q('travelbar')?.getBoundingClientRect().height ?? 0),
          text: (row?.innerText ?? '').replace(/\s+/g, ' ').trim(), gapNowEmoji: nb && eb ? Math.round(eb.left - nb.right) : null, gapFx: db && fb ? Math.round(fb.left - db.right) : null,
          emoji: emoji ? { night: emoji.getAttribute('data-night'), cloudChip: emoji.getAttribute('data-cloud-chip'), wetChip: emoji.getAttribute('data-wet-chip'), bg: getComputedStyle(emoji).backgroundColor, w: eb ? Math.round(eb.width) : null, padL: eb && glyph ? Math.round(glyph.getBoundingClientRect().left - eb.left) : null, glyph: glyph ? (glyph.innerText ?? '').trim() : null, glyphRect: glyph ? (() => { const r = glyph.getBoundingClientRect(); return { l: Math.round(r.left), t: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }; })() : null, glyphFilter: glyph ? getComputedStyle(glyph).filter : null, nightLabel: nightLabel ? (nightLabel.innerText ?? '').trim() : null, padR: eb && nightLabel ? Math.round(eb.right - nightLabel.getBoundingClientRect().right) : null } : null,
          wtext: txt ? { t: (txt.innerText ?? '').trim(), sw: txt.scrollWidth, cw: txt.clientWidth, title: txt.getAttribute('title') ?? '', aria: txt.getAttribute('aria-label') ?? '' } : null,
          rowSW: row?.scrollWidth, rowCW: row?.clientWidth, scrollW: document.documentElement.scrollWidth,
        };
      });
      console.log(`B-${sf.key}-${w}`, JSON.stringify(F));
      await p.screenshot({ path: path.join(OUT, `05h-${sf.key}-${w}.png`) });
    }
    await ctx.close();
  }

  /* C: map bottom geometry — 이전 카드 버튼 잔상 측정 */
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
    for (let i = 0; i < 30; i += 1) { if (await p.getByTestId('route-map-title').count()) break; await p.waitForTimeout(400); }
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(600);
      await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await p.waitForTimeout(500);
      const M = await p.evaluate(() => {
        const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { t: Math.round(b.top), b: Math.round(b.bottom), h: Math.round(b.height) }; };
        const header = document.querySelector('header.sticky');
        const card = document.querySelector('[data-testid="route-map-card"]');
        const btns = [...document.querySelectorAll('[data-testid="item-map-open"], [data-testid="item-directions"]')].map(r);
        const main = document.querySelector('main');
        const bar = document.querySelector('.timeline-action-bar');
        const nav = document.querySelector('nav.fixed.inset-x-0.bottom-0') ?? document.querySelector('nav.fixed');
        const sc = document.scrollingElement;
        return { header: r(header), card: r(card), btns: btns.slice(-2), mainPb: main ? getComputedStyle(main).paddingBottom : null, bar: r(bar), nav: r(nav), scrollH: sc.scrollHeight, clientH: sc.clientHeight, scrollY: Math.round(sc.scrollTop), maxScroll: sc.scrollHeight - sc.clientHeight };
      });
      console.log(`C-map-${w}`, JSON.stringify(M));
      await p.screenshot({ path: path.join(OUT, `map-bottom-${w}.png`) });
    }
    await ctx.close();
  }
  /* D: 320 paywall expanded — 힌트 한 번 누름 뒤 상단에 이전 줄(계속 무료)이 보이는지 */
  {
    const { ctx, p } = await makeCtx({ width: 320, height: 568 }, null);
    await enterGuest(p);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1500);
    await p.getByText(/팀 패스/).first().click().catch(() => undefined);
    await p.waitForTimeout(1300);
    await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
    await p.waitForTimeout(300);
    const before = await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); return d ? Math.round(d.scrollTop) : null; });
    const hb = p.getByTestId('pro-scroll-hint');
    if (await hb.count()) { await hb.click().catch(() => undefined); await p.waitForTimeout(1000); }
    const D = await p.evaluate(() => {
      const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { t: Math.round(b.top), b: Math.round(b.bottom), h: Math.round(b.height) }; };
      const dlg = document.querySelector('[role="dialog"]');
      const hdr = document.querySelector('[data-testid="pro-sticky-header"]');
      const acc = document.querySelector('[data-testid="pro-terms-accordion"]');
      const sum = acc?.querySelector('summary');
      const free = document.querySelector('[data-testid="pro-pass-free-box"]');
      const fair = document.querySelector('[data-testid="pro-fair-use"]');
      const foot = document.querySelector('[data-testid="pro-trial-start"]')?.closest('div.sticky');
      const fr = fair ? [...fair.childNodes].map((n) => (n.textContent ?? '').trim()).filter(Boolean) : [];
      const fairLines = fair ? [...fair.querySelectorAll('span')].map((s) => ({ t: s.innerText, rects: s.getClientRects().length, top: Math.round(s.getBoundingClientRect().top) })) : [];
      return { scrollTop: dlg ? Math.round(dlg.scrollTop) : null, maxScroll: dlg ? dlg.scrollHeight - dlg.clientHeight : null, header: r(hdr), acc: r(acc), sum: r(sum), free: r(free), freeText: free?.innerText ?? null, fair: r(fair), fairHTML: fair ? fair.innerHTML.slice(0, 400) : null, fairSpans: fairLines, foot: r(foot), cuts: (() => { const arr = []; if (!dlg || !foot) return arr; const fr2 = foot.getBoundingClientRect(); const walker = document.createTreeWalker(dlg, NodeFilter.SHOW_TEXT); let n = walker.nextNode(); while (n) { const t = (n.textContent ?? '').trim(); const par = n.parentElement; if (t && par && !foot.contains(par)) { const rg = document.createRange(); rg.selectNodeContents(n); for (const rc of Array.from(rg.getClientRects())) { if (rc.height > 0 && rc.top < fr2.top - 1 && rc.bottom > fr2.top + 1) arr.push(t.slice(0, 20)); } rg.detach?.(); } n = walker.nextNode(); } return arr; })(), scrollW: document.documentElement.scrollWidth };
    });
    console.log('D-320', JSON.stringify({ before, ...D }));
    await p.screenshot({ path: path.join(OUT, 'paywall-320-expanded.png') });
    await ctx.close();
  }

} finally {
  await browser.close();
  if (server) server.httpServer?.close?.();
}
