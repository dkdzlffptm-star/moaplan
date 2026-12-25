/** v23.132 후보 측정 프로브 — ① 03c 지도 안내(접힘/펼침 높이·추정 칩 중복·자동 접힘) · ② '상태만' 첫 토스트 · ③ 00-home 예시 접기 시 하단 간격 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', '_v23132_probe');
mkdirSync(OUT, { recursive: true });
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
};

const boxF = (sel) => `(() => { const el = document.querySelector('${sel}'); if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width) }; })()`;

try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  const p = await ctx.newPage();
  await enterGuest(p);
  await p.waitForTimeout(1200);

  /* ③ 홈: 예시 묶음 접기 전후 하단 간격 */
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(450);
    const read = () => p.evaluate(() => {
      const b = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height) }; };
      const row = b('[data-testid="home-footer-row"]'); const store = b('[data-testid="home-store-footer"]'); const pwa = b('[data-testid="home-pwa-hint"]'); const fab = b('[data-testid="home-new-plan"]');
      const last = Math.max(pwa?.b ?? 0, store?.b ?? 0, row?.b ?? 0);
      return { scrollY: Math.round(window.scrollY), scrollH: document.documentElement.scrollHeight, vh: innerHeight, row, last, fab, clearance: fab ? fab.t - last : null, open: document.querySelector('[data-testid="home-example-group"]')?.getAttribute('data-open'), tog: (document.querySelector('[data-testid="home-example-toggle"]')?.innerText ?? '').trim() };
    });
    const before = await read();
    await p.evaluate(() => window.scrollTo(0, 99999)); await p.waitForTimeout(350);
    const beforeEnd = await read();
    await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(250);
    await p.getByTestId('home-example-toggle').click().catch(() => undefined);
    await p.waitForTimeout(450);
    const after = await read();
    await p.evaluate(() => window.scrollTo(0, 99999)); await p.waitForTimeout(350);
    const afterEnd = await read();
    console.log(`③-${w} 펼침:`, JSON.stringify({ open: before.open, tog: before.tog, top: { sy: before.scrollY, sh: before.scrollH, last: before.last, fab: before.fab, clr: before.clearance }, end: { sy: beforeEnd.scrollY, last: beforeEnd.last, clr: beforeEnd.clearance } }));
    console.log(`③-${w} 접힘:`, JSON.stringify({ open: after.open, tog: after.tog, top: { sy: after.scrollY, sh: after.scrollH, last: after.last, fab: after.fab, clr: after.clearance }, end: { sy: afterEnd.scrollY, last: afterEnd.last, clr: afterEnd.clearance }, rowTop: after.row?.t, exTog: null }));
    await p.screenshot({ path: path.join(OUT, `home-folded-${w}.png`) });
    await p.getByTestId('home-example-toggle').click().catch(() => undefined);
    await p.waitForTimeout(350);
    await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(200);
  }

  /* ① 지도 안내(성수동 → 지도) */
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(350);
  await p.getByRole('button', { name: /성수동/ }).first().click().catch(() => undefined);
  await p.waitForTimeout(2400);
  await p.getByTestId('plan-subtab-map').first().click().catch(() => undefined);
  await p.waitForTimeout(1400);
  for (let i = 0; i < 10; i += 1) { if (await p.getByTestId('map-note').count()) break; const ob = p.locator('[aria-label="지도 열기"]').first(); if (await ob.count()) { await ob.click().catch(() => undefined); await p.waitForTimeout(700); } await p.evaluate(() => window.scrollBy(0, 300)); await p.waitForTimeout(250); }
  await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
  await p.waitForTimeout(800);
  const readMap = () => p.evaluate(() => {
    const b = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width) }; };
    return {
      open: document.querySelector('[data-testid="map-meta-toggle"]')?.getAttribute('aria-expanded'),
      toggle: b('[data-testid="map-meta-toggle"]'), block: b('[data-testid="map-fallback-block"]'), estimate: b('[data-testid="map-fallback-estimate"]'), source: b('[data-testid="map-source-badge"]'),
      metaBody: b('[data-testid="map-meta-body"]'), badges: b('[data-testid="map-badges"]'), detail: b('[data-testid="map-badge-detail"]'), defLine: b('[data-testid="map-note-default-line"]'),
      note: b('[data-testid="map-note"]'), noteDetail: b('[data-testid="map-note-detail"]'), ext: b('[data-testid="map-external-directions"]'), apps: b('[data-testid="map-directions-apps"]'), segs: b('[data-testid="route-map-segments"]'),
      mapBox: (() => { const bar = document.querySelector('[data-testid="map-controls-bar"]'); const n = bar?.nextElementSibling; const m = n && n.getAttribute('data-testid') === 'map-switch-fallback-hint' ? n.nextElementSibling : n; const r = m?.getBoundingClientRect(); return r ? { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height) } : null; })(),
      drag: (document.querySelector('[data-testid="map-drag-toggle"]')?.innerText ?? '').trim(),
      active: document.querySelector('[data-map-scope]')?.getAttribute('data-map-active'),
      scrollY: Math.round(window.scrollY),
    };
  });
  console.log('① 접힘:', JSON.stringify(await readMap()));
  await p.screenshot({ path: path.join(OUT, 'map-collapsed.png') });
  await p.getByTestId('map-meta-toggle').first().click().catch(() => undefined);
  await p.waitForTimeout(500);
  console.log('① 펼침:', JSON.stringify(await readMap()));
  await p.screenshot({ path: path.join(OUT, 'map-open.png') });
  await p.getByTestId('map-badge-eta').first().click().catch(() => undefined);
  await p.waitForTimeout(400);
  console.log('① 펼침+eta:', JSON.stringify(await readMap()));
  await p.screenshot({ path: path.join(OUT, 'map-open-eta.png') });
  /* 지도 조작(잠금 해제) 누른 뒤 안내가 자동으로 접히는지 */
  await p.getByTestId('map-drag-toggle').first().click().catch(() => undefined);
  await p.waitForTimeout(450);
  console.log('① 지도조작 후:', JSON.stringify(await readMap()));
  await p.screenshot({ path: path.join(OUT, 'map-after-drag-toggle.png') });
  await p.getByTestId('map-drag-toggle').first().click().catch(() => undefined);
  await p.waitForTimeout(300);
  /* 다시 펼치고 크게 보기 */
  if ((await p.getByTestId('map-meta-toggle').first().getAttribute('aria-expanded')) === 'false') { await p.getByTestId('map-meta-toggle').first().click().catch(() => undefined); await p.waitForTimeout(400); }
  await p.getByTestId('map-immersive').first().click().catch(() => undefined);
  await p.waitForTimeout(500);
  console.log('① 크게보기 후:', JSON.stringify(await readMap()));
  await p.getByTestId('map-immersive').first().click().catch(() => undefined);
  await p.waitForTimeout(400);
  /* 다시 펼치고 핀 클릭 */
  if ((await p.getByTestId('map-meta-toggle').first().getAttribute('aria-expanded')) === 'false') { await p.getByTestId('map-meta-toggle').first().click().catch(() => undefined); await p.waitForTimeout(400); }
  const pin = p.locator('.mp-pin-wrap').first();
  if (await pin.count()) { await pin.click({ force: true }).catch(() => undefined); await p.waitForTimeout(500); }
  console.log('① 핀 탭 후:', JSON.stringify(await readMap()));
  await p.screenshot({ path: path.join(OUT, 'map-after-pin.png') });

  /* ② '상태만' 첫 탭 토스트(성수동 일정 · 타임라인) */
  await p.getByTestId('plan-subtab-timeline').first().click().catch(() => undefined);
  await p.waitForTimeout(900);
  await p.evaluate(() => { try { localStorage.removeItem('moaplan.liveStatusNote.v1'); localStorage.removeItem('moaplan.liveHint.v1'); } catch { /* ignore */ } });
  const pressedBefore = await p.getByTestId('plan-live-toggle').first().getAttribute('aria-pressed');
  if (pressedBefore !== 'true') { await p.getByTestId('plan-live-toggle').first().click().catch(() => undefined); await p.waitForTimeout(800); }
  const toast = await p.evaluate(() => ({ text: (document.querySelector('[data-testid="toast"]')?.innerText ?? '').replace(/\s+/g, ' ').trim() || null, flag: localStorage.getItem('moaplan.liveStatusNote.v1'), pressed: document.querySelector('[data-testid="plan-live-toggle"]')?.getAttribute('aria-pressed'), hint: Boolean(document.querySelector('[data-testid="live-hint"]')) }));
  console.log('② 상태만 첫 탭:', JSON.stringify(toast));
  await ctx.close();
} finally {
  await browser.close();
  await server.close();
}
