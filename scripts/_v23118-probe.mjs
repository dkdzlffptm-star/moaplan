import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync, mkdirSync } from 'node:fs';
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib/x86_64-linux-gnu'];
  const extra = [sysroot, ...deps].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const OUT = 'qa-results/v23118-probe';
mkdirSync(OUT, { recursive: true });
const server = await preview({ root: process.cwd(), preview: { host: '127.0.0.1', port: 4173, strictPort: false }, logLevel: 'error' });
const url = server.resolvedUrls?.local?.[0]?.replace(/\/$/, '') ?? 'http://127.0.0.1:4173';
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => { try { for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v); } catch {} });
await ctx.route(/maps\.googleapis\.com/, (r) => r.abort());
const p = await ctx.newPage();
p.on('pageerror', (e) => console.log('PAGEERROR', String(e?.message ?? e).slice(0, 200)));
p.on('requestfailed', (r) => { const u = r.url(); if (/tile|wikimedia|wikipedia|wikidata|overpass|nominatim/i.test(u)) console.log('REQFAIL', u.slice(0, 140), r.failure()?.errorText); });
await p.goto(`${url}/`, { waitUntil: 'networkidle' });
await p.waitForTimeout(900);
const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
if (await enter.count()) { await enter.click().catch(() => {}); await p.waitForTimeout(1500); }
if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => {}); await p.waitForTimeout(2200); }
await p.goto(`${url}/#/`, { waitUntil: 'networkidle' }).catch(() => {});
await p.waitForTimeout(1300);

/* ① 09-place-detail — stash 장소 검색에서 상세 열기 */
await p.goto(`${url}/#/stash`, { waitUntil: 'networkidle' }).catch(() => {});
await p.waitForTimeout(1400);
const stashAddOpen = p.getByTestId('stash-add-open');
console.log('stashAddOpen', await stashAddOpen.count());
if (await stashAddOpen.count()) {
  await stashAddOpen.first().click().catch(() => {});
  await p.waitForTimeout(900);
  const stashSearch = p.getByTestId('stash-add-search');
  if (await stashSearch.count()) await stashSearch.fill('오사카').catch(() => {});
  await p.waitForTimeout(900);
  const stashBody = p.getByTestId('stash-add-result-body').first();
  console.log('stashBody', await stashBody.count());
  if (await stashBody.count()) { await stashBody.click().catch(() => {}); await p.waitForTimeout(900); }
}
for (const waitMs of [100, 1200, 3000, 5000]) {
  await p.waitForTimeout(waitMs === 100 ? 100 : waitMs - 0);
  const info = await p.evaluate(() => {
    const sheet = document.querySelector('[data-testid="place-detail-sheet"]');
    if (!sheet) return { sheet: false };
    const wrap = sheet.querySelector('button, span');
    const thumb = sheet.querySelector('[data-thumb]');
    const r = thumb?.getBoundingClientRect();
    const cs = thumb ? getComputedStyle(thumb) : null;
    const img = thumb?.querySelector('img'); return { imgSrc: img?.getAttribute('src')?.slice(0,120), imgComplete: img?.complete, imgNW: img?.naturalWidth, imgNH: img?.naturalHeight, sheet: true, name: (document.querySelector('[data-testid="place-detail-name"]')?.innerText ?? '').trim(), thumbKind: thumb?.getAttribute('data-thumb'), mapLoaded: thumb?.getAttribute('data-map-loaded'), text: (thumb?.innerText ?? '').trim().slice(0, 20), bg: cs?.backgroundColor, bgImg: (cs?.backgroundImage ?? '').slice(0, 90), w: Math.round(r?.width ?? 0), h: Math.round(r?.height ?? 0), pulse: thumb?.className.includes('animate-pulse') };
  });
  console.log('DETAIL@' + waitMs, JSON.stringify(info));
  if (waitMs === 3000) await p.screenshot({ path: `${OUT}/detail-3000.png` });
}
await p.keyboard.press('Escape').catch(() => {});
await p.waitForTimeout(400);

/* ② 03-map-basic 접힘 상태: 맨 끝까지 스크롤해서 action bar vs nav 측정 */
await p.goto(`${url}/#/`, { waitUntil: 'networkidle' }).catch(() => {});
await p.waitForTimeout(1200);
await p.getByRole('button', { name: /성수동/ }).first().click().catch(() => {});
await p.waitForTimeout(2400);
for (let i = 0; i < 15; i += 1) { if (await p.getByTestId('map-note').count()) break; await p.evaluate(() => window.scrollBy(0, 320)); await p.waitForTimeout(250); }
await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
await p.waitForTimeout(700);
const bottom = await p.evaluate(() => {
  const box = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height) }; };
  const nav = document.querySelector('nav.fixed.inset-x-0.bottom-0');
  const main = document.querySelector('main');
  return { scrollY: Math.round(window.scrollY), sh: document.documentElement.scrollHeight, ih: window.innerHeight, action: box('.timeline-action-bar'), addBtn: box('[data-testid="timeline-add-place"]'), note: box('[data-testid="map-note"]'), navTop: nav ? Math.round(nav.getBoundingClientRect().top) : null, mainPb: main ? getComputedStyle(main).paddingBottom : null, lastChildBottom: Math.round(main?.lastElementChild?.getBoundingClientRect().bottom ?? 0) };
});
console.log('MAP-BOTTOM-CLOSED', JSON.stringify(bottom));
await p.screenshot({ path: `${OUT}/map-bottom-closed.png` });

/* 지도 카드 활성화 토글: 지도 보기 탭? '지도' 탭 확인 */
const tabs = await p.evaluate(() => [...document.querySelectorAll('[data-testid^="plan-subtab-"]')].map((el) => ({ id: el.getAttribute('data-testid'), text: (el.innerText ?? '').trim(), active: el.className.includes('text-brand') })));
console.log('TABS', JSON.stringify(tabs));

/* ③ 05h 1곳 일정 — 오사카 일정 들어가서 Day 확인 */
await p.goto(`${url}/#/`, { waitUntil: 'networkidle' }).catch(() => {});
await p.waitForTimeout(1000);
await p.getByRole('button', { name: /오사카/ }).first().click().catch(() => {});
await p.waitForTimeout(2400);
const planInfo = await p.evaluate(() => {
  const txt = document.body.innerText;
  const q = (sel) => document.querySelector(sel)?.innerText?.replace(/\s+/g, ' ').trim().slice(0, 80) ?? null;
  return { title: q('h1'), hasLandmarkStrip: Boolean(document.querySelector('[data-testid="landmark-next-action"]')), routeTitle: q('[data-testid="route-map-title"]'), mapScope: document.querySelector('[data-map-scope]')?.getAttribute('data-map-scope') ?? null, hasSegs: Boolean(document.querySelector('[data-testid="route-map-segments"]')), hasApps: Boolean(document.querySelector('[data-testid="map-directions-apps"]')), mapNote: q('[data-testid="map-note"]') };
});
console.log('PLAN-OSAKA', JSON.stringify(planInfo));
await p.screenshot({ path: `${OUT}/osaka-top.png` });
await browser.close();
await server.close().catch(() => undefined);
