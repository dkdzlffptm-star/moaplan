import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';
const deps = ['/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu','/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu','/workspace/.tools/chromedeps/lib/x86_64-linux-gnu','/workspace/.tools/libs/usr/lib/x86_64-linux-gnu','/workspace/.tools/libs/lib_x86_64-linux-gnu'].filter(existsSync);
process.env.LD_LIBRARY_PATH = [...deps, process.env.LD_LIBRARY_PATH ?? ''].join(':');
const ROOT = process.cwd(); const OUT = path.join(ROOT, 'qa-results', 'v23179-probe'); mkdirSync(OUT, { recursive: true });
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const initScript = () => { try { for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v); } catch {} };
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
  await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
  await ctx.route('**://api.open-meteo.com/**', (r) => r.abort()).catch(() => undefined);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => console.log('PAGEERR', String(e).slice(0, 200)));
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
  for (let i = 0; i < 25; i += 1) { if (await p.getByTestId('plan-card').count()) break; await p.waitForTimeout(400); }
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
  console.log('seeded', JSON.stringify(seeded));
  await p.goto(`${BASE}/#/plan/plan_live3`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1800);
  for (let i = 0; i < 30; i += 1) { if (await p.getByTestId('plan-subtab-map').count()) break; await p.waitForTimeout(400); }
  const tab = p.getByTestId('plan-subtab-map');
  if (await tab.count()) { await tab.click().catch(() => undefined); await p.waitForTimeout(1200); }
  for (let i = 0; i < 30; i += 1) { if (await p.getByTestId('route-map-title').count()) break; await p.waitForTimeout(400); }
  await p.locator('[data-testid="route-map-seg"]').first().scrollIntoViewIfNeeded().catch(() => undefined);
  await p.waitForTimeout(700);
  const measure = (tag) => p.evaluate((tag) => {
    const q = (s) => document.querySelector(s);
    const rr = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) }; };
    const pop = q('.leaflet-popup');
    const pins = [...document.querySelectorAll('.mp-pin')].map((el) => { const r = el.getBoundingClientRect(); return { state: el.getAttribute('data-pin-state'), t: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), r: Math.round(r.right), cx: Math.round(r.left + r.width / 2), cy: Math.round(r.top + r.height / 2) }; });
    return { tag, pos: pop?.getAttribute('data-mp-popup-pos'), overlap: pop?.getAttribute('data-mp-popup-overlap'), bottomInset: pop?.getAttribute('data-mp-popup-bottom-inset'),
      popup: rr(pop?.querySelector('.leaflet-popup-content-wrapper')), map: rr(q('.leaflet-container')),
      actions: rr(q('[data-testid="map-selected-actions"]')), cta: rr(q('[data-testid="map-selected-card-cta"]')), google: rr(q('[data-testid="map-selected-google"]')),
      googleHref: q('[data-testid="map-selected-google"]')?.getAttribute('href') ?? null,
      pins, popText: pop ? pop.innerText.replace(/\s+/g, ' ').trim().slice(0, 80) : null, scrollW: document.documentElement.scrollWidth };
  }, tag);
  await p.locator('.mp-pin').nth(1).click({ force: true }).catch(() => undefined);
  await p.waitForTimeout(700);
  console.log(JSON.stringify(await measure('sel-390')));
  await p.screenshot({ path: path.join(OUT, 'sel-390.png') });
  await p.locator('[data-testid="route-map-seg"]').first().click();
  await p.waitForTimeout(600);
  console.log(JSON.stringify(await measure('leg-390')));
  await p.screenshot({ path: path.join(OUT, 'leg-390.png') });
  await p.setViewportSize({ width: 360, height: 800 });
  await p.waitForTimeout(500);
  console.log(JSON.stringify(await measure('leg-360')));
  await p.screenshot({ path: path.join(OUT, 'leg-360.png') });
} finally { await browser.close(); if (server) server.httpServer?.close?.(); }
