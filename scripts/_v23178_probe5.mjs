import { chromium } from 'playwright';
import { existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
const deps = ['/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu','/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu','/workspace/.tools/chromedeps/lib/x86_64-linux-gnu','/workspace/.tools/libs/usr/lib/x86_64-linux-gnu','/workspace/.tools/libs/lib_x86_64-linux-gnu'].filter(existsSync);
process.env.LD_LIBRARY_PATH = [...deps, process.env.LD_LIBRARY_PATH ?? ''].join(':');
const BASE = process.env.LIVE_BASE ?? 'https://moaplan-app.vercel.app';
const OUT = path.join(process.cwd(), 'qa-results', 'v23178-probe'); mkdirSync(OUT, { recursive: true });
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
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1800); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2400); }
  for (let i = 0; i < 25; i += 1) { if (await p.evaluate(() => Boolean(document.querySelector('[data-testid="home-purpose"]')) && !document.querySelector('[data-testid="guest-entering"]'))) break; await p.waitForTimeout(600); }
  await p.waitForTimeout(1500);
  const exToggle = p.getByTestId('home-example-toggle').first();
  if (await exToggle.count()) { const openState = await p.getByTestId('home-example-group').first().getAttribute('data-open'); if (openState !== '1') { await exToggle.click().catch(() => undefined); await p.waitForTimeout(600); } }
  const exCards = p.locator('#home-example-list [data-testid="plan-card"]');
  for (let i = 0; i < await exCards.count(); i += 1) { const t = (await exCards.nth(i).innerText().catch(() => '')) ?? ''; if (/오사카 2박 3일/.test(t)) { await exCards.nth(i).click().catch(() => undefined); break; } }
  await p.waitForTimeout(2500);
  for (let i = 0; i < 30; i += 1) { if (await p.getByTestId('plan-subtab-map').count()) break; await p.waitForTimeout(400); }
  const tab = p.getByTestId('plan-subtab-map');
  if (await tab.count()) { await tab.click().catch(() => undefined); await p.waitForTimeout(1300); }
  for (let i = 0; i < 30; i += 1) { if (await p.getByTestId('route-map-title').count()) break; await p.waitForTimeout(400); }
  for (let i = 0; i < 12; i += 1) { if (await p.getByTestId('route-map-title').count()) break; await p.evaluate(() => window.scrollBy(0, 320)); await p.waitForTimeout(300); }
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(450);
    await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await p.waitForTimeout(700);
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(400);
  await p.locator('[data-testid="route-map-seg"]').first().scrollIntoViewIfNeeded().catch(() => undefined);
  await p.waitForTimeout(600);
  await p.locator('.mp-pin').nth(1).click({ force: true }).catch(() => undefined);
  await p.waitForTimeout(600);
  const info = await p.evaluate(() => {
    const pop = document.querySelector('.leaflet-popup');
    const wrap = pop?.querySelector('.leaflet-popup-content-wrapper');
    const pins = [...document.querySelectorAll('.mp-pin')].map((el) => { const r = el.getBoundingClientRect(); return { id: el.getAttribute('data-pin-id'), state: el.getAttribute('data-pin-state'), l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom) }; });
    const map = document.querySelector('.leaflet-container');
    const mr = map?.getBoundingClientRect();
    const wr = wrap?.getBoundingClientRect();
    return { pos: pop?.getAttribute('data-mp-popup-pos'), overlap: pop?.getAttribute('data-mp-popup-overlap'), bottomInset: pop?.getAttribute('data-mp-popup-bottom-inset'),
      popup: wr ? { l: Math.round(wr.left), r: Math.round(wr.right), t: Math.round(wr.top), b: Math.round(wr.bottom) } : null,
      map: mr ? { l: Math.round(mr.left), r: Math.round(mr.right), t: Math.round(mr.top), b: Math.round(mr.bottom) } : null, pins, popHtml: pop ? pop.innerText.replace(/\s+/g, ' ').trim().slice(0, 80) : null };
  });
  console.log(JSON.stringify(info, null, 1));
  await p.screenshot({ path: path.join(OUT, 'q2_live.png') });
} finally { await browser.close(); }
