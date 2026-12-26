/** v23.135 디자인 3탄 프로브 — 05b 페이월 아코디언(구분 카드) · 05 노란 상자 · 03 지도 상단 툴바 · 05h 위치 공유 알약(on/off) */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const TAG = process.env.PROBE_TAG ?? 'after';
const OUT = path.join(ROOT, 'qa-results', `_v23135_probe_${TAG}`);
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
  /* 1) 페이월 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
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
      const closed = await p.evaluate(() => {
        const d = document.querySelector('[data-testid="pro-terms-accordion"]');
        const dlg = document.querySelector('[role="dialog"]');
        const row = document.querySelector('[data-testid="pro-cta-note-row"]');
        const r = (el) => (el ? Math.round(el.getBoundingClientRect().height) : null);
        const cs = (el) => (el ? getComputedStyle(el) : null);
        return { terms: r(d), dlgH: r(dlg), rowH: r(row), rowBg: cs(row)?.backgroundColor, dlgScrollH: dlg?.scrollHeight };
      });
      log(`paywall closed ${w}`, JSON.stringify(closed));
      await p.screenshot({ path: path.join(OUT, `paywall-closed-${w}.png`) });
      await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && d.tagName === 'DETAILS' && !d.open) d.querySelector('summary')?.click(); });
      await p.waitForTimeout(350);
      await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = d.scrollHeight; });
      await p.waitForTimeout(400);
      const open = await p.evaluate(() => {
        const d = document.querySelector('[data-testid="pro-terms-accordion"]');
        const dlg = document.querySelector('[role="dialog"]');
        const g = [...d.querySelectorAll('[data-testid^="pro-terms-group-"]')].map((el) => ({ id: el.getAttribute('data-testid'), h: Math.round(el.getBoundingClientRect().height), bg: getComputedStyle(el).backgroundColor, r: getComputedStyle(el).borderTopLeftRadius }));
        return { termsH: Math.round(d.getBoundingClientRect().height), groups: g, chips: [...d.querySelectorAll('[data-testid="pro-terms-chips"] span')].map((s) => (s.innerText ?? '').trim()), scrollW: document.documentElement.scrollWidth, dlgTop: Math.round(dlg.getBoundingClientRect().top) };
      });
      log(`paywall open ${w}`, JSON.stringify(open));
      await p.screenshot({ path: path.join(OUT, `paywall-open-${w}.png`) });
    }
    log('pageerrors', errs.length, errs.slice(0, 2));
    await ctx.close();
  }

  /* 2) 지도 + 헤더 알약 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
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
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
      await p.waitForTimeout(350);
      const m = await p.evaluate(() => {
        const box = (s) => { const el = document.querySelector(s); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { w: Math.round(r.width), h: Math.round(r.height), l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), bg: cs.backgroundColor, fs: parseFloat(cs.fontSize), text: (el.innerText ?? '').replace(/\s+/g, ' ').trim() }; };
        const title = document.querySelector('[data-testid="route-map-title"]');
        return {
          bar: box('[data-testid="map-controls-bar"]'), switchRow: box('[data-testid="map-switch-row"]'), imm: box('[data-testid="map-immersive"]'), lock: box('[data-testid="map-drag-toggle"]'), label: box('[data-testid="map-immersive-label"]'),
          title: box('[data-testid="route-map-title"]'), titleParent: (title?.parentElement?.innerText ?? '').replace(/\s+/g, ' ').trim(), add: box('[data-testid="map-add-place"]'), header: box('[data-testid="route-map-title"]')?.h,
          hint: box('[data-testid="map-switch-fallback-hint"]'), scrollW: document.documentElement.scrollWidth,
        };
      });
      log(`map ${w}`, JSON.stringify(m));
      await p.screenshot({ path: path.join(OUT, `map-${w}.png`) });
    }
    /* 헤더 알약 on/off */
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(500);
    await p.screenshot({ path: path.join(OUT, 'header-off-390.png') });
    const live = p.getByTestId('plan-live-toggle').first();
    await live.click().catch(() => undefined);
    await p.waitForTimeout(700);
    const pill = await p.evaluate(() => {
      const el = document.querySelector('[data-testid="plan-live-toggle"]');
      const st = document.querySelector('[data-testid="plan-live-toggle-state"]');
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return { w: Math.round(r.width), h: Math.round(r.height), bg: cs.backgroundColor, labelColor: getComputedStyle(document.querySelector('[data-testid="plan-live-toggle-label"]')).color, stateColor: getComputedStyle(st).color, pressed: el.getAttribute('aria-pressed'), dest: Math.round(document.querySelector('[data-testid="plan-destination-open"]')?.getBoundingClientRect().width ?? 0) };
    });
    log('pill on', JSON.stringify(pill));
    await p.screenshot({ path: path.join(OUT, 'header-on-390.png') });
    log('pageerrors', errs.length, errs.slice(0, 2));
    await ctx.close();
  }
} catch (e) {
  console.error('PROBE ERROR', e);
} finally {
  await browser.close().catch(() => undefined);
  await server.close().catch(() => undefined);
}
