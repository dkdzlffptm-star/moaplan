/** v23.140 디자인 7탄 프로브 — 03c 팝업 ↔ 저작권 바(Leaflet|OSM) 겹침 · 05-guest-save-sheet 레이어 수/높이 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const TAG = process.env.PROBE_TAG ?? 'before';
const OUT = path.join(ROOT, 'qa-results', `_v23139_probe_${TAG}`);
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
const openSampleMap = async (p) => {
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
};
const readPopup = (p) => p.evaluate(() => {
  const el = document.querySelector('.leaflet-popup');
  if (!el) return null;
  const w = el.querySelector('.leaflet-popup-content-wrapper');
  const wr = w.getBoundingClientRect();
  const mapEl = document.querySelector('.mp-leaflet');
  const mr = mapEl?.getBoundingClientRect();
  const attr = mapEl?.querySelector('.leaflet-control-attribution');
  const ar = attr?.getBoundingClientRect();
  const zoom = mapEl?.querySelector('.leaflet-control-zoom');
  const zr = zoom?.getBoundingClientRect();
  const pins = [...document.querySelectorAll('.mp-pin-wrap')].map((pin) => { const r = pin.getBoundingClientRect(); return { l: r.left + 3, r: r.right - 3, t: r.top + 3, b: r.bottom - 3 }; });
  const areas = pins.map((b) => Math.max(0, Math.min(wr.right, b.r) - Math.max(wr.left, b.l)) * Math.max(0, Math.min(wr.bottom, b.b) - Math.max(wr.top, b.t)));
  const anchor = areas.some((a) => a > 0) ? areas.indexOf(Math.max(...areas)) : -1;
  const hits = pins.filter((b, i) => i !== anchor && wr.right > b.l + 2 && wr.left < b.r - 2 && wr.bottom > b.t + 2 && wr.top < b.b - 2).length;
  const ov = (a, b) => (a && b ? !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom) : null);
  const R = (r) => (r ? { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) } : null);
  return {
    pos: el.getAttribute('data-mp-popup-pos'), overlap: el.getAttribute('data-mp-popup-overlap'), below: el.classList.contains('mp-popup-below'),
    wrap: R(wr), map: R(mr), attr: R(ar), attrText: (attr?.innerText ?? '').replace(/\s+/g, ' ').trim(), zoom: R(zr),
    attrHit: ov(wr, ar), zoomHit: ov(wr, zr), pinHits: hits, pinCount: pins.length,
    inMap: mr ? wr.left >= mr.left + 1 && wr.right <= mr.right - 1 && wr.top >= mr.top - 1 && wr.bottom <= mr.bottom + 1 : null,
    attrGap: ar ? Math.round(ar.top - wr.bottom) : null,
    text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(),
  };
});

const log = (...a) => console.log(...a);

try {
  /* 1) 03c 지도 팝업 ↔ 저작권 바 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    const errs = [];
    p.on('pageerror', (e) => errs.push(String(e?.message ?? e).slice(0, 160)));
    await enterGuest(p);
    await openSampleMap(p);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(500);
      await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
      await p.waitForTimeout(400);
      const n = await p.locator('.mp-pin-wrap').count();
      const order = (process.env.PROBE_ORDER ?? '4,2,0').split(',').map(Number);
      for (const i of order) {
        if (i >= n) continue;
        const pin = p.locator('.mp-pin-wrap').nth(i);
        await pin.scrollIntoViewIfNeeded().catch(() => undefined);
        await pin.click({ force: true }).catch(() => undefined);
        await p.waitForTimeout(800);
        const s = await readPopup(p);
        log(`popup ${w} pin#${i + 1}`, JSON.stringify(s));
        await p.screenshot({ path: path.join(OUT, `popup-pin${i + 1}-${w}.png`) });
        await p.evaluate(async () => { const b = document.querySelector('.mp-popup-close'); b?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); await new Promise((r) => setTimeout(r, 250)); });
      }
    }
    log('pageerrors', errs.length, errs.slice(0, 3).join(' | '));
    await ctx.close();
  }

  /* 2) 05-guest-save-sheet 레이어 계측 */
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
        const root = document.querySelector('[data-testid="guest-save-sheet"]');
        if (!dlg || !root) return null;
        const R = (r) => ({ t: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height) });
        const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { ...R(r), bg: cs.backgroundColor, br: cs.borderTopLeftRadius, ring: cs.boxShadow !== 'none', text: (el.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 70) }; };
        /* 시각적 '박스' = 둥근 모서리(>6px) + 배경/테두리/그림자 있음 · 높이 24px 이상 */
        const boxes = [...root.querySelectorAll('*')].filter((el) => {
          const cs = getComputedStyle(el); const r = el.getBoundingClientRect();
          if (r.height < 24 || r.width < 60) return false;
          const rad = parseFloat(cs.borderTopLeftRadius) || 0;
          const hasBg = cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent';
          const hasBorder = parseFloat(cs.borderTopWidth) > 0 && cs.borderTopStyle !== 'none';
          const hasShadow = cs.boxShadow !== 'none';
          return rad >= 10 && (hasBg || hasBorder || hasShadow) && el.children.length > 0;
        }).map((el) => ({ tag: el.tagName, testid: el.getAttribute('data-testid'), cls: (el.className ?? '').toString().slice(0, 70), ...R(el.getBoundingClientRect()), bg: getComputedStyle(el).backgroundColor }));
        return {
          dlg: R(dlg.getBoundingClientRect()), scrollH: dlg.scrollHeight, clientH: dlg.clientHeight,
          ids: ['guest-sheet-progress', 'guest-save-summary', 'guest-sheet-more', 'guest-sheet-safe-card', 'guest-sheet-steps', 'guest-sheet-steps-note', 'guest-sheet-next-step', 'guest-sheet-backup-path', 'guest-sheet-backup', 'guest-sheet-login-fold'].map((id) => [id, one(id)]),
          boxes, scrollW: document.documentElement.scrollWidth,
        };
      });
      log(`guest-sheet ${w}`, JSON.stringify(S, null, 1));
      await p.screenshot({ path: path.join(OUT, `guest-sheet-${w}.png`) });
    }
    await p.keyboard.press('Escape').catch(() => undefined);
    await ctx.close();
  }
} finally {
  await browser.close();
  await server.close().catch(() => undefined);
}
