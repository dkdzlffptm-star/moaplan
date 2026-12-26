/** v23.134 디자인 2탄 측정 프로브 — 03c 펼침 구성요소 · 00-home 0값 메타 · 게스트 시트 · 페이월 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const TAG = process.env.PROBE_TAG ?? 'before';
const OUT = path.join(ROOT, 'qa-results', `_v23134_probe_${TAG}`);
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib/x86_64-linux-gnu'];
  const extra = [sysroot, ...deps].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const BASE = 'http://127.0.0.1:4177';
const server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4177, strictPort: true }, logLevel: 'error' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
const enterGuest = async (p) => {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(800);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1200); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(1800); }
  for (let i = 0; i < 10; i += 1) {
    const cards = await p.getByRole('button', { name: /성수동|오사카|제주/ }).count();
    if (cards > 0) break;
    await p.waitForTimeout(600);
  }
  await p.waitForTimeout(600);
};
const boxFn = `(el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width) }; }`;
const snapshot = async (p) => p.evaluate((bf) => {
  const box = eval(bf);
  const q = (s) => document.querySelector(s);
  const one = (id) => box(q(`[data-testid="${id}"]`));
  const cs = (el) => (el ? getComputedStyle(el) : null);
  const segs = q('[data-testid="route-map-segments"]');
  return {
    map: {
      card: box(q('[data-testid="route-map-title"]')?.closest('.card')),
      note: one('map-note'),
      block: one('map-fallback-block'),
      toggle: one('map-meta-toggle'),
      body: one('map-meta-body'),
      badges: one('map-badges'),
      badgeEls: [...document.querySelectorAll('[data-testid="map-badges"] button')].map((b) => ({ text: b.innerText.trim(), ...box(b), bg: cs(b).backgroundColor, fs: cs(b).fontSize })),
      detail: one('map-badge-detail'),
      defLine: one('map-note-default-line'),
      dock: one('map-directions-dock'),
      foot: one('map-note-footnotes'),
      footDetail: one('map-note-detail'),
      ext: one('map-external-directions'),
      apps: one('map-directions-apps'),
      appEls: [...document.querySelectorAll('[data-testid="map-directions-apps"] a')].map((a) => ({ text: a.innerText.trim(), ...box(a) })),
      segs: box(segs),
      segEls: [...document.querySelectorAll('[data-testid="route-map-seg"]')].map((a) => ({ text: a.innerText.replace(/\s+/g, ' ').trim(), ...box(a) })),
      scrollW: document.documentElement.scrollWidth,
      open: q('[data-testid="map-meta-toggle"]')?.getAttribute('aria-expanded'),
    },
  };
}, boxFn);

try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(String(e)));
  await enterGuest(p);
  await p.waitForTimeout(800);

  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(500);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(200);
    const home = await p.evaluate((bf) => {
      const box = eval(bf);
      const q = (s) => document.querySelector(s);
      const els = [...document.querySelectorAll('[data-testid$="-zero"], [data-testid="hero-poll-badge"][data-state="zero"], [data-testid="hero-people-badge"][data-state="zero"]')];
      const card = q('[data-testid="plan-card"]');
      const hero = q('[data-testid="home-hero"]');
      return {
        hero: box(hero), card: box(card),
        heroTopRow: box(hero?.firstElementChild), cardTopRow: box(card?.querySelector('button')?.firstElementChild?.firstElementChild?.nextElementSibling?.firstElementChild ?? null),
        zeros: els.map((e) => { const b = box(e); const c = getComputedStyle(e); return { id: e.getAttribute('data-testid'), text: e.innerText.replace(/\s+/g, ' ').trim(), ...b, fs: c.fontSize, color: c.color, bg: c.backgroundColor, radius: c.borderTopLeftRadius, border: c.borderTopWidth + ' ' + c.borderTopStyle + ' ' + c.borderTopColor }; }),
        heroTitleRow: box(hero?.querySelector('h3')?.closest('span')?.parentElement),
        scrollW: document.documentElement.scrollWidth, scrollH: document.documentElement.scrollHeight,
      };
    }, boxFn);
    console.log(`HOME-${w}`, JSON.stringify(home));
    await p.screenshot({ path: path.join(OUT, `00-home-${w}.png`) });
  }

  /* 일정 → 지도 */
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(400);
  await p.getByTestId('home-hero').click().catch(() => undefined);
  await p.waitForTimeout(2200);
  for (let i = 0; i < 14; i += 1) {
    if (await p.getByTestId('map-note').count()) break;
    const ob = p.locator('[aria-label="지도 열기"]').first();
    if (await ob.count()) { await ob.click().catch(() => undefined); await p.waitForTimeout(600); }
    await p.evaluate(() => window.scrollBy(0, 300)); await p.waitForTimeout(220);
  }
  await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
  await p.waitForTimeout(800);
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(500);
    await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
    await p.waitForTimeout(400);
    const closed = await snapshot(p);
    console.log(`MAP-CLOSED-${w}`, JSON.stringify(closed.map));
    await p.screenshot({ path: path.join(OUT, `03-map-closed-${w}.png`) });
    await p.getByTestId('map-meta-toggle').first().click().catch(() => undefined);
    await p.waitForTimeout(600);
    await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
    await p.waitForTimeout(400);
    const open = await snapshot(p);
    console.log(`MAP-OPEN-${w}`, JSON.stringify(open.map));
    await p.screenshot({ path: path.join(OUT, `03c-map-open-${w}.png`) });
    await p.getByTestId('map-badge-eta').click().catch(() => undefined);
    await p.waitForTimeout(450);
    await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
    await p.waitForTimeout(350);
    const openDetail = await snapshot(p);
    console.log(`MAP-OPEN-DETAIL-${w}`, JSON.stringify({ note: openDetail.map.note, detail: openDetail.map.detail, badges: openDetail.map.badges, dock: openDetail.map.dock, segs: openDetail.map.segs, segEls: openDetail.map.segEls }));
    await p.screenshot({ path: path.join(OUT, `03c-map-detail-${w}.png`) });
    await p.getByTestId('map-badge-eta').click().catch(() => undefined);
    await p.waitForTimeout(300);
    await p.getByTestId('map-meta-toggle').first().click().catch(() => undefined);
    await p.waitForTimeout(400);
  }

  /* 게스트 시트 */
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  const warn = p.getByTestId('guest-warning-toggle');
  if (await warn.count()) { await warn.first().click().catch(() => undefined); await p.waitForTimeout(500); }
  const info = p.getByTestId('me-guest-save-info');
  if (await info.count()) { await info.first().click().catch(() => undefined); await p.waitForTimeout(1000); }
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(450);
    const gs = await p.evaluate((bf) => {
      const box = eval(bf);
      const q = (s) => document.querySelector(s);
      const one = (id) => { const el = q(`[data-testid="${id}"]`); if (!el) return null; const c = getComputedStyle(el); return { ...box(el), bg: c.backgroundColor, radius: c.borderTopLeftRadius, fs: c.fontSize, color: c.color }; };
      const dlg = q('[role="dialog"]');
      return { dlg: dlg ? { ...box(dlg), scrollH: dlg.scrollHeight, clientH: dlg.clientHeight, radius: getComputedStyle(dlg).borderTopLeftRadius, pad: getComputedStyle(dlg).padding } : null, summary: one('guest-save-summary'), more: one('guest-sheet-more'), safe: one('guest-sheet-safe-card'), steps: one('guest-sheet-steps'), note: one('guest-sheet-steps-note'), next: one('guest-sheet-next-step'), path: one('guest-sheet-backup-path'), backup: one('guest-sheet-backup'), fold: one('guest-sheet-login-fold'), progress: one('guest-sheet-progress'), scrollW: document.documentElement.scrollWidth };
    }, boxFn);
    console.log(`GUEST-${w}`, JSON.stringify(gs));
    await p.screenshot({ path: path.join(OUT, `05-guest-${w}.png`) });
  }
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);

  /* 페이월 */
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1100);
  const pass = p.getByRole('button', { name: /팀 패스/ }).first();
  if (await pass.count()) { await pass.click().catch(() => undefined); await p.waitForTimeout(800); }
  const pm = await p.evaluate((bf) => {
    const box = eval(bf);
    const q = (s) => document.querySelector(s);
    const dlg = q('[role="dialog"]');
    const one = (id) => { const el = q(`[data-testid="${id}"]`); if (!el) return null; const c = getComputedStyle(el); return { ...box(el), bg: c.backgroundColor, radius: c.borderTopLeftRadius, fs: c.fontSize }; };
    return { dlg: dlg ? { ...box(dlg), scrollH: dlg.scrollHeight, clientH: dlg.clientHeight } : null, glance: one('pro-compare-glance'), baseline: one('pro-free-baseline'), boundary: one('pro-boundary-grid'), cta: one('pro-trial-start'), scrollW: document.documentElement.scrollWidth };
  }, boxFn);
  console.log('PAYWALL-390', JSON.stringify(pm));
  await p.screenshot({ path: path.join(OUT, '05-paywall-390.png') });
  console.log('pageerrors', errs.length, errs.slice(0, 3));
} finally {
  await browser.close().catch(() => undefined);
  await server.close().catch(() => undefined);
}
