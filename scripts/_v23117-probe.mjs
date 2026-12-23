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
const OUT = 'qa-results/v23117-probe';
mkdirSync(OUT, { recursive: true });
const server = await preview({ root: process.cwd(), preview: { host: '127.0.0.1', port: 4173, strictPort: false }, logLevel: 'error' });
const url = server.resolvedUrls?.local?.[0]?.replace(/\/$/, '') ?? BASE;
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => { try { for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v); } catch {} });
await ctx.route(/maps\.googleapis\.com/, (r) => r.abort());
const p = await ctx.newPage();
p.on('pageerror', (e) => console.log('PAGEERROR', String(e?.message ?? e).slice(0, 200)));
await p.goto(`${url}/`, { waitUntil: 'networkidle' });
await p.waitForTimeout(900);
const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
if (await enter.count()) { await enter.click().catch(() => {}); await p.waitForTimeout(1500); }
if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => {}); await p.waitForTimeout(2200); }
await p.goto(`${url}/#/`, { waitUntil: 'networkidle' }).catch(() => {});
await p.waitForTimeout(1300);

/* ② home flow guide + ⑤ footer */
for (const [w, h] of [[390, 844], [360, 800]]) {
  await p.setViewportSize({ width: w, height: h });
  await p.waitForTimeout(450);
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(300);
  const H = await p.evaluate(() => {
    const box = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), fs: parseFloat(cs.fontSize), dir: cs.flexDirection, jc: cs.justifyContent, pr: cs.paddingRight }; };
    const row = document.querySelector('[data-testid="home-footer-row"]');
    return { purpose: box('home-purpose'), flow: box('home-flow-guide'), hero: box('home-hero'), ft: box('home-store-footer'), pwa: box('home-pwa-hint'), fab: box('home-new-plan'), row: box('home-footer-row'), rowClass: row?.className ?? '', navTop: Math.round(document.querySelector('nav')?.getBoundingClientRect().top ?? 0), scrollW: document.documentElement.scrollWidth, scrollY: Math.round(window.scrollY), sh: document.documentElement.scrollHeight, ih: window.innerHeight };
  });
  console.log(`HOME@${w}`, JSON.stringify(H));
  await p.screenshot({ path: `${OUT}/home-${w}.png` });
  await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await p.waitForTimeout(400);
  const B = await p.evaluate(() => {
    const box = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom) }; };
    return { ft: box('home-store-footer'), pwa: box('home-pwa-hint'), fab: box('home-new-plan'), scrollY: Math.round(window.scrollY) };
  });
  console.log(`HOME-BOTTOM@${w}`, JSON.stringify(B));
}

/* ① / ③ map */
await p.setViewportSize({ width: 390, height: 844 });
await p.waitForTimeout(300);
await p.evaluate(() => window.scrollTo(0, 0));
await p.waitForTimeout(200);
await p.getByRole('button', { name: /성수동/ }).first().click().catch(() => {});
await p.waitForTimeout(2400);
const mt = p.getByTestId('plan-subtab-map');
if (await mt.count()) { await mt.click().catch(() => {}); await p.waitForTimeout(1400); }
for (let i = 0; i < 12; i += 1) { if (await p.getByTestId('map-note').count()) break; await p.evaluate(() => window.scrollBy(0, 320)); await p.waitForTimeout(300); }
await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => {});
await p.waitForTimeout(900);
const geom = () => p.evaluate(() => {
  const box = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), r: Math.round(r.right), h: Math.round(r.height) }; };
  const header = document.querySelector('header.sticky');
  const card = document.querySelector('[data-testid="map-note"]')?.closest('.card, [class*="rounded"]') ?? null;
  const nav = document.querySelector('nav.fixed.inset-x-0.bottom-0') ?? document.querySelector('nav.fixed');
  return { scrollY: Math.round(window.scrollY), headerB: header ? Math.round(header.getBoundingClientRect().bottom) : null, card: card ? (() => { const r = card.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height) }; })() : null, mapScope: box('[data-map-scope]'), note: box('[data-testid="map-note"]'), segs: box('[data-testid="route-map-segments"]'), action: box('.timeline-action-bar'), addBtn: box('[data-testid="timeline-add-place"]'), navTop: nav ? Math.round(nav.getBoundingClientRect().top) : null, mapCardHead: document.querySelector('[data-map-scope]')?.parentElement?.querySelector('button')?.innerText?.slice(0, 20) ?? null };
});
const apps = () => p.evaluate(() => {
  const box = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), r: Math.round(r.right), href: (el.getAttribute('href') ?? '').slice(0, 70) }; };
  const scope = document.querySelector('[data-map-scope]')?.getAttribute('data-map-scope') ?? null;
  return { scope, row: box('map-directions-apps'), naver: box('map-directions-app-naver'), kakao: box('map-directions-app-kakao'), google: box('map-directions-app-google'), ext: box('map-external-directions'), scrollW: document.documentElement.scrollWidth };
});
console.log('MAP-CLOSED', JSON.stringify(await apps()));
await p.getByTestId('map-meta-toggle').first().click().catch(() => {});
await p.waitForTimeout(700);
console.log('MAP-OPEN-GEOM', JSON.stringify(await geom()));
console.log('MAP-OPEN-APPS', JSON.stringify(await apps()));
await p.screenshot({ path: `${OUT}/map-open-390.png` });
await p.setViewportSize({ width: 360, height: 800 });
await p.waitForTimeout(500);
console.log('MAP-OPEN-GEOM-360', JSON.stringify(await geom()));
console.log('MAP-OPEN-APPS-360', JSON.stringify(await apps()));
await p.screenshot({ path: `${OUT}/map-open-360.png` });
await p.setViewportSize({ width: 390, height: 844 });
await p.getByTestId('map-meta-toggle').first().click().catch(() => {});
await p.waitForTimeout(400);

/* overseas */
await p.evaluate(() => window.scrollTo(0, 0));
await p.waitForTimeout(200);
await p.goto(`${url}/#/`, { waitUntil: 'networkidle' }).catch(() => {});
await p.waitForTimeout(1200);
await p.getByRole('button', { name: /오사카/ }).first().click().catch(() => {});
await p.waitForTimeout(2400);
const mt2 = p.getByTestId('plan-subtab-map');
if (await mt2.count()) { await mt2.click().catch(() => {}); await p.waitForTimeout(1400); }
for (let i = 0; i < 12; i += 1) { if (await p.getByTestId('map-note').count()) break; await p.evaluate(() => window.scrollBy(0, 320)); await p.waitForTimeout(300); }
await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => {});
await p.waitForTimeout(900);
console.log('OVERSEAS-CLOSED', JSON.stringify(await apps()));
await p.getByTestId('map-meta-toggle').first().click().catch(() => {});
await p.waitForTimeout(600);
console.log('OVERSEAS-OPEN', JSON.stringify(await apps()));
await p.screenshot({ path: `${OUT}/map-overseas-open-390.png` });

/* ④ receipt */
await p.goto(`${url}/#/`, { waitUntil: 'networkidle' }).catch(() => {});
await p.waitForTimeout(1200);
await p.getByRole('button', { name: /성수동/ }).first().click().catch(() => {});
await p.waitForTimeout(2300);
const planId = await p.evaluate(() => (location.hash.match(/plan\/([^/?]+)/) ?? [])[1] ?? '');
await p.evaluate((id) => { try { localStorage.setItem(`moaplan.free.receipt.v1.${id}`, '3'); } catch {} }, planId);
await p.reload({ waitUntil: 'networkidle' }).catch(() => {});
await p.waitForTimeout(1900);
const splitTab = p.getByTestId('plan-subtab-split');
if (await splitTab.count()) { await splitTab.click().catch(() => {}); await p.waitForTimeout(1400); }
const cta = p.getByTestId('receipt-scan-cta').first();
if (await cta.count()) { await cta.click().catch(() => {}); await p.waitForTimeout(1100); }
for (const [w, h] of [[390, 844], [360, 800]]) {
  await p.setViewportSize({ width: w, height: h });
  await p.waitForTimeout(400);
  const R = await p.evaluate(() => {
    const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), r: Math.round(r.right), fs: parseFloat(cs.fontSize) }; };
    return { limit: one('receipt-limit-reached'), beta: one('receipt-limit-beta'), btn: one('receipt-photo-button'), free: one('receipt-free-limit'), when: one('receipt-free-limit-when'), scrollW: document.documentElement.scrollWidth, dlgH: Math.round(document.querySelector('[role="dialog"]')?.getBoundingClientRect().height ?? 0) };
  });
  console.log(`RECEIPT@${w}`, JSON.stringify(R));
  await p.screenshot({ path: `${OUT}/receipt-${w}.png` });
}
await p.keyboard.press('Escape').catch(() => {});
await p.waitForTimeout(300);

/* ⑥ paywall */
await p.goto(`${url}/#/me`, { waitUntil: 'networkidle' }).catch(() => {});
await p.waitForTimeout(1300);
await p.getByText(/팀 패스/).first().click().catch(() => {});
await p.waitForTimeout(1300);
for (const [w, h] of [[390, 844], [360, 800]]) {
  await p.setViewportSize({ width: w, height: h });
  await p.waitForTimeout(450);
  await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
  await p.waitForTimeout(300);
  const P = await p.evaluate(() => {
    const box = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), fs: parseFloat(cs.fontSize), r: Math.round(r.right) }; };
    const dlg = document.querySelector('[role="dialog"]');
    const price = [...(dlg?.querySelectorAll('*') ?? [])].find((el) => (el.textContent ?? '').trim() === '출시 후 3,900원');
    const pr = price?.getBoundingClientRect();
    return { price: price ? { t: Math.round(pr.top), b: Math.round(pr.bottom) } : null, now: box('pro-status-now'), chip: box('pro-cta-beta-chip'), cta: box('pro-trial-start'), hint: box('pro-iphone-webapp-hint'), restore: box('pro-restore'), noteRow: box('pro-cta-note-row'), vh: window.innerHeight, dlgH: Math.round(dlg?.getBoundingClientRect().height ?? 0), dlgTop: Math.round(dlg?.getBoundingClientRect().top ?? 0), scrollW: document.documentElement.scrollWidth };
  });
  console.log(`PAYWALL@${w}`, JSON.stringify(P));
  await p.screenshot({ path: `${OUT}/paywall-${w}.png` });
}
await browser.close();
await server.close();
