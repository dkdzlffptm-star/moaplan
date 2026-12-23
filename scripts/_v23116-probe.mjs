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
const BASE = 'http://127.0.0.1:4173';
const OUT = 'qa-results/v23116-probe';
mkdirSync(OUT, { recursive: true });
const server = await preview({ root: process.cwd(), preview: { host: '127.0.0.1', port: 4173, strictPort: false }, logLevel: 'error' });
const url = server.resolvedUrls?.local?.[0]?.replace(/\/$/, '') ?? BASE;
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => { try { for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v); } catch {} });
await ctx.route(/maps\.googleapis\.com/, (r) => r.abort());
const p = await ctx.newPage();
await p.goto(`${url}/`, { waitUntil: 'networkidle' });
await p.waitForTimeout(900);
const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
if (await enter.count()) { await enter.click().catch(() => {}); await p.waitForTimeout(1500); }
if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => {}); await p.waitForTimeout(2200); }
await p.goto(`${url}/#/`, { waitUntil: 'networkidle' }).catch(() => {});
await p.waitForTimeout(1300);

/* home head measure 390 / 360 */
for (const [w, h] of [[390, 844], [360, 800]]) {
  await p.setViewportSize({ width: w, height: h });
  await p.waitForTimeout(450);
  const H = await p.evaluate(() => {
    const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width), right: Math.round(r.right), fs: parseFloat(cs.fontSize), color: cs.color }; };
    return { purpose: one('home-purpose'), flow: one('home-flow-guide'), nudge: one('home-guest-backup-nudge'), hero: one('home-hero'), filter: document.querySelector('.seg')?.getBoundingClientRect().top ?? null, scrollW: document.documentElement.scrollWidth };
  });
  console.log(`HOME@${w}`, JSON.stringify(H));
  await p.screenshot({ path: `${OUT}/home-${w}.png` });
}

/* map note + app links */
await p.setViewportSize({ width: 390, height: 844 });
await p.waitForTimeout(300);
await p.getByRole('button', { name: /성수동/ }).first().click().catch(() => {});
await p.waitForTimeout(2400);
const mt = p.getByTestId('plan-subtab-map');
if (await mt.count()) { await mt.click().catch(() => {}); await p.waitForTimeout(1400); }
for (let i = 0; i < 12; i += 1) { if (await p.getByTestId('map-note').count()) break; await p.evaluate(() => window.scrollBy(0, 320)); await p.waitForTimeout(300); }
await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => {});
await p.waitForTimeout(900);
const dumpMap = () => p.evaluate(() => {
  const box = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(r.width), h: Math.round(r.height), right: Math.round(r.right), fs: parseFloat(cs.fontSize), href: el.getAttribute('href') ?? '' }; };
  const note = document.querySelector('[data-testid="map-note"]');
  return { noteH: note ? Math.round(note.getBoundingClientRect().height) : null, apps: box('map-directions-apps'), naver: box('map-directions-app-naver'), kakao: box('map-directions-app-kakao'), google: box('map-directions-app-google'), ext: box('map-external-directions'), detail: box('map-note-detail'), toggle: box('map-meta-toggle'), scrollW: document.documentElement.scrollWidth };
});
console.log('MAP-CLOSED', JSON.stringify(await dumpMap()));
await p.screenshot({ path: `${OUT}/map-closed.png` });
const t = p.getByTestId('map-meta-toggle').first();
if (await t.count()) { await t.click().catch(() => {}); await p.waitForTimeout(500); }
console.log('MAP-OPEN', JSON.stringify(await dumpMap()));
await p.screenshot({ path: `${OUT}/map-open.png` });
for (const [w, h] of [[360, 800]]) {
  await p.setViewportSize({ width: w, height: h });
  await p.waitForTimeout(400);
  console.log(`MAP-OPEN@${w}`, JSON.stringify(await dumpMap()));
  await p.screenshot({ path: `${OUT}/map-open-${w}.png` });
}

/* me storage note */
await p.setViewportSize({ width: 390, height: 844 });
await p.goto(`${url}/#/me`, { waitUntil: 'networkidle' }).catch(() => {});
await p.waitForTimeout(1400);
for (const [w, h] of [[390, 844], [360, 800]]) {
  await p.setViewportSize({ width: w, height: h });
  await p.waitForTimeout(350);
  const N = await p.evaluate(() => { const el = document.querySelector('[data-testid="me-storage-note"]'); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), fs: parseFloat(cs.fontSize), lh: cs.lineHeight, h: Math.round(r.height), w: Math.round(r.width), color: cs.color, scrollW: document.documentElement.scrollWidth }; });
  console.log(`ME@${w}`, JSON.stringify(N));
  await p.screenshot({ path: `${OUT}/me-${w}.png` });
}
/* PlaceFullMap fallback hint */
await p.goto(`${url}/#/stash`, { waitUntil: 'networkidle' }).catch(() => {});
await p.waitForTimeout(1400);
const addOpen = p.getByTestId('stash-add-open');
if (await addOpen.count()) {
  await addOpen.first().click().catch(() => {});
  await p.waitForTimeout(900);
  const srch = p.getByTestId('stash-add-search');
  if (await srch.count()) await srch.fill('성수').catch(() => {});
  await p.waitForTimeout(1000);
  const body = p.getByTestId('stash-add-result-body').first();
  if (await body.count()) { await body.click().catch(() => {}); await p.waitForTimeout(900); }
  const exp = p.getByTestId('place-detail-map-expand');
  if (await exp.count()) { await exp.first().click().catch(() => {}); await p.waitForTimeout(1500); }
  const P = await p.evaluate(() => {
    const fm = document.querySelector('[data-testid="place-detail-full-map"]');
    const h = document.querySelector('[data-testid="place-detail-full-map-fallback-hint"]');
    const tab = document.querySelector('[data-testid="place-detail-full-map-provider-google"]');
    const sw = document.querySelector('[data-testid="place-detail-full-map-provider-switch"]');
    const r = h?.getBoundingClientRect(); const cs = h ? getComputedStyle(h) : null;
    return { full: Boolean(fm), hint: h ? { text: (h.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), top: Math.round(r.top), fs: parseFloat(cs.fontSize), color: cs.color, role: h.getAttribute('role') } : null, tab: tab ? { state: tab.getAttribute('data-map-tab-state'), title: tab.getAttribute('title') } : null, swTop: sw ? Math.round(sw.getBoundingClientRect().top) : null, scrollW: document.documentElement.scrollWidth };
  });
  console.log('PLACE-FULLMAP', JSON.stringify(P));
  await p.screenshot({ path: `${OUT}/place-fullmap.png` });
  const cl = p.getByTestId('place-detail-full-map-close');
  if (await cl.count()) await cl.first().click().catch(() => {});
  await p.waitForTimeout(300);
  await p.keyboard.press('Escape').catch(() => {});
  await p.waitForTimeout(300);
  await p.keyboard.press('Escape').catch(() => {});
}
await browser.close();
await server.close().catch(() => {});
