import { chromium } from 'playwright';
import { existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
const deps = ['/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu','/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu','/workspace/.tools/chromedeps/lib/x86_64-linux-gnu','/workspace/.tools/libs/usr/lib/x86_64-linux-gnu','/workspace/.tools/libs/lib_x86_64-linux-gnu'].filter(existsSync);
process.env.LD_LIBRARY_PATH = [...deps, process.env.LD_LIBRARY_PATH ?? ''].join(':');
const BASE = process.env.LIVE_BASE ?? 'https://moaplan-app.vercel.app';
const OUT = path.join(process.cwd(), 'qa-results', 'v23179-probe'); mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(() => { try { for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v); } catch {} });
  await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
  await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
  const p = await ctx.newPage();
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1200);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); }
  for (let i = 0; i < 40; i += 1) { if (await p.getByTestId('plan-card').count()) break; await p.waitForTimeout(500); }
  console.log('home ready plan-cards:', await p.getByTestId('plan-card').count());
  const exToggle = p.getByTestId('home-example-toggle').first();
  if (await exToggle.count()) { const openState = await p.getByTestId('home-example-group').first().getAttribute('data-open'); if (openState !== '1') { await exToggle.click().catch(() => undefined); await p.waitForTimeout(700); } }
  const exCards = p.locator('#home-example-list [data-testid="plan-card"]');
  const n = await exCards.count();
  for (let i = 0; i < n; i += 1) { console.log('ex card', i, (await exCards.nth(i).innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 60)); }
  for (let i = 0; i < n; i += 1) { const t = (await exCards.nth(i).innerText().catch(() => '')) ?? ''; if (/오사카 2박 3일/.test(t)) { await exCards.nth(i).click().catch(() => undefined); break; } }
  await p.waitForTimeout(2500);
  for (let i = 0; i < 30; i += 1) { if (await p.getByTestId('plan-subtab-map').count()) break; await p.waitForTimeout(400); }
  const tab = p.getByTestId('plan-subtab-map');
  if (await tab.count()) { await tab.click().catch(() => undefined); await p.waitForTimeout(1300); }
  for (let i = 0; i < 30; i += 1) { if (await p.getByTestId('route-map-title').count()) break; await p.waitForTimeout(400); }
  console.log('title:', await p.getByTestId('route-map-title').innerText().catch(() => 'none'));
  await p.locator('[data-testid="route-map-seg"]').first().scrollIntoViewIfNeeded().catch(() => undefined);
  await p.waitForTimeout(700);
  console.log('pin count', await p.locator('.mp-pin').count());
  await p.locator('.mp-pin').nth(1).click({ force: true }).catch(() => undefined);
  await p.waitForTimeout(700);
  const measure = (tag) => p.evaluate((tag) => {
    const pop = document.querySelector('.leaflet-popup');
    const wrap = pop?.querySelector('.leaflet-popup-content-wrapper');
    const pins = [...document.querySelectorAll('.mp-pin')].map((el) => { const r = el.getBoundingClientRect(); return { id: el.getAttribute('data-pin-id'), state: el.getAttribute('data-pin-state'), l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), cx: Math.round(r.left + r.width / 2), cy: Math.round(r.top + r.height / 2), w: Math.round(r.width) }; });
    const map = document.querySelector('.leaflet-container');
    const mr = map?.getBoundingClientRect();
    const wr = wrap?.getBoundingClientRect();
    const cta = document.querySelector('[data-testid="map-selected-card-cta"]');
    const cr = cta?.getBoundingClientRect();
    return { tag, pos: pop?.getAttribute('data-mp-popup-pos'), overlap: pop?.getAttribute('data-mp-popup-overlap'), bottomInset: pop?.getAttribute('data-mp-popup-bottom-inset'),
      popup: wr ? { l: Math.round(wr.left), r: Math.round(wr.right), t: Math.round(wr.top), b: Math.round(wr.bottom) } : null,
      map: mr ? { l: Math.round(mr.left), r: Math.round(mr.right), t: Math.round(mr.top), b: Math.round(mr.bottom) } : null,
      cta: cr ? { l: Math.round(cr.left), r: Math.round(cr.right), t: Math.round(cr.top), b: Math.round(cr.bottom) } : null,
      pins, popText: pop ? pop.innerText.replace(/\s+/g, ' ').trim().slice(0, 80) : null };
  }, tag);
  console.log(JSON.stringify(await measure('after-select')));
  await p.screenshot({ path: path.join(OUT, 'sel_live.png') });
  await p.locator('[data-testid="route-map-seg"]').first().click();
  await p.waitForTimeout(600);
  console.log(JSON.stringify(await measure('after-leg')));
  await p.screenshot({ path: path.join(OUT, 'leg_live.png') });
  // cleanup guest
  const token = await p.evaluate(() => { try { const raw = Object.keys(localStorage).find((k) => k.includes('auth-token')); const v = raw ? JSON.parse(localStorage.getItem(raw) ?? '{}') : null; return v?.access_token ?? v?.currentSession?.access_token ?? null; } catch { return null; } });
  console.log('TOKEN?', Boolean(token));
} finally { await browser.close(); }
