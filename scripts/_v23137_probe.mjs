/** v23.137 디자인 5탄 프로브 — 03c 펼침 묶음 · 05b 패스 복원 링크 · 05-guest-save-sheet 슬림 · 지도 폴백 한 줄 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const TAG = process.env.PROBE_TAG ?? 'before';
const OUT = path.join(ROOT, 'qa-results', `_v23137_probe_${TAG}`);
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
const log = (...a) => console.log(...a);

try {
  /* 1) 페이월 하단 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    await enterGuest(p);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1400);
    await p.getByText(/팀 패스/).first().click().catch(() => undefined);
    await p.waitForTimeout(1400);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
      await p.waitForTimeout(250);
      const m = await p.evaluate(() => {
        const box = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { t: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height), fs: parseFloat(cs.fontSize), color: cs.color, bg: cs.backgroundColor, fw: cs.fontWeight, deco: cs.textDecorationLine, text: (el.innerText ?? '').replace(/\s+/g, ' ').trim() }; };
        const dlg = document.querySelector('[role="dialog"]');
        const sticky = dlg?.querySelector('.sticky');
        return { dlgH: dlg ? Math.round(dlg.getBoundingClientRect().height) : null, stickyH: sticky ? Math.round(sticky.getBoundingClientRect().height) : null, meta: box('pro-footer-meta'), hint: box('pro-iphone-webapp-hint'), restore: box('pro-restore'), scrollW: document.documentElement.scrollWidth };
      });
      log(`paywall ${w}`, JSON.stringify(m));
      await p.screenshot({ path: path.join(OUT, `paywall-${w}.png`) });
    }
    await ctx.close();
  }

  /* 2) 지도 펼침 — 세부 rect */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    await enterGuest(p);
    await p.getByRole('button', { name: /성수동/ }).first().click().catch(() => undefined);
    await p.waitForTimeout(2300);
    const mapTab = p.getByTestId('plan-subtab-map');
    if (await mapTab.count()) { await mapTab.click().catch(() => undefined); await p.waitForTimeout(1400); }
    for (let i = 0; i < 10; i += 1) {
      if (await p.getByTestId('map-note').count()) break;
      const ob = p.locator('[aria-label="지도 열기"]').first();
      if (await ob.count()) { await ob.click().catch(() => undefined); await p.waitForTimeout(700); }
      await p.evaluate(() => window.scrollBy(0, 300));
      await p.waitForTimeout(250);
    }
    await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
    await p.waitForTimeout(700);
    const read = () => p.evaluate(() => {
      const box = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { t: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height), pl: parseFloat(cs.paddingLeft), pt: parseFloat(cs.paddingTop), bg: cs.backgroundColor, mt: cs.marginTop, text: (el.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 60) }; };
      const note = document.querySelector('[data-testid="map-note"]');
      const kids = note ? [...note.children].map((c) => ({ id: c.getAttribute('data-testid') ?? c.tagName, h: Math.round(c.getBoundingClientRect().height), t: Math.round(c.getBoundingClientRect().top) })) : [];
      const badges = [...document.querySelectorAll('[data-testid="map-badges"] button')].map((b) => { const r = b.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }; });
      return { note: box('map-note'), kids, body: box('map-meta-body'), badges: box('map-badges'), badgeKids: badges, detail: box('map-badge-detail'), dock: box('map-directions-dock'), foot: box('map-note-footnotes'), line: box('map-note-default-line'), apps: box('map-directions-apps'), ext: box('map-external-directions'), segs: box('route-map-segments') };
    });
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
      await p.waitForTimeout(350);
      const closed = await read();
      await p.screenshot({ path: path.join(OUT, `map-closed-${w}.png`) });
      await p.getByTestId('map-meta-toggle').click().catch(() => undefined);
      await p.waitForTimeout(500);
      const open = await read();
      log(`map ${w} closed`, JSON.stringify(closed.kids), 'note h', closed.note?.h, 'note', closed.note?.l, closed.note?.r, closed.note?.w);
      log(`map ${w} open  `, JSON.stringify(open));
      await p.screenshot({ path: path.join(OUT, `map-open-${w}.png`) });
      await p.getByTestId('map-badge-eta').click().catch(() => undefined);
      await p.waitForTimeout(450);
      const det = await read();
      log(`map ${w} detail noteH`, det.note?.h, 'detail', JSON.stringify(det.detail));
      await p.screenshot({ path: path.join(OUT, `map-detail-${w}.png`) });
      await p.getByTestId('map-meta-toggle').click().catch(() => undefined);
      await p.waitForTimeout(300);
    }
    await ctx.close();
  }

  /* 3) 게스트 저장 시트 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    await enterGuest(p);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1400);
    const warn = p.getByTestId('guest-warning-toggle');
    if (await warn.count()) { await warn.first().click().catch(() => undefined); await p.waitForTimeout(500); }
    const info = p.getByTestId('me-guest-save-info');
    if (await info.count()) { await info.first().click().catch(() => undefined); await p.waitForTimeout(900); }
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      const S = await p.evaluate(() => {
        const dlg = document.querySelector('[role="dialog"]');
        const box = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), text: (el.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 50) }; };
        return { dlgH: dlg ? Math.round(dlg.getBoundingClientRect().height) : null, sheet: box('guest-save-sheet'), summary: box('guest-save-summary'), more: box('guest-sheet-more'), safe: box('guest-sheet-safe-card'), progress: box('guest-sheet-progress'), steps: box('guest-sheet-steps'), note: box('guest-sheet-steps-note'), next: box('guest-sheet-next-step'), path: box('guest-sheet-backup-path'), backup: box('guest-sheet-backup'), fold: box('guest-sheet-login-fold'), h2: (document.querySelector('[data-testid="guest-save-sheet"] h2')?.innerText ?? '').trim() };
      });
      log(`guest ${w}`, JSON.stringify(S));
      await p.screenshot({ path: path.join(OUT, `guest-${w}.png`) });
    }
    await ctx.close();
  }

  /* 4) 지도 폴백 한 줄 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    await enterGuest(p);
    await p.getByRole('button', { name: /성수동/ }).first().click().catch(() => undefined);
    await p.waitForTimeout(2300);
    const mapTab = p.getByTestId('plan-subtab-map');
    if (await mapTab.count()) { await mapTab.click().catch(() => undefined); await p.waitForTimeout(1400); }
    for (let i = 0; i < 10; i += 1) {
      if (await p.getByTestId('map-note').count()) break;
      const ob = p.locator('[aria-label="지도 열기"]').first();
      if (ob.count()) { await ob.click().catch(() => undefined); await p.waitForTimeout(700); }
      await p.evaluate(() => window.scrollBy(0, 300));
      await p.waitForTimeout(250);
    }
    for (const w of [390, 360]) {
      await p.setViewportSize({ width: w, height: 844 });
      await p.waitForTimeout(400);
      const H = await p.evaluate(() => {
        const el = document.querySelector('[data-testid="map-switch-fallback-hint"]');
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), w: Math.round(r.width), fs: parseFloat(cs.fontSize), lines: Math.round(r.height / parseFloat(cs.lineHeight || '18')) };
      });
      log(`fallback ${w}`, JSON.stringify(H));
    }
    await ctx.close();
  }
} finally {
  await browser.close();
  await server.close().catch(() => undefined);
}
