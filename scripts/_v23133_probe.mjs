/** v23.134 디자인 개편 로컬 확인 프로브 — 홈·지도·마이·페이월 스크린샷 + 주요 박스 실측 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', '_v23133_probe');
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
};
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(String(e)));
  await enterGuest(p);
  await p.waitForTimeout(1300);
  await p.screenshot({ path: path.join(OUT, '00-home.png') });
  const home = await p.evaluate(() => {
    const b = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width) }; };
    return { head: b('[data-testid="home-head"]'), hero: b('[data-testid="home-hero"]'), ai: b('[data-testid="home-quick-ai"]'), card: b('[data-testid="plan-card"]'), fab: b('[data-testid="home-new-plan"]'), scrollH: document.documentElement.scrollHeight, scrollW: document.documentElement.scrollWidth,
      seg: b('[data-testid="home-head"] + div .seg') };
  });
  console.log('HOME', JSON.stringify(home));
  await p.evaluate(() => window.scrollTo(0, 99999)); await p.waitForTimeout(400);
  await p.screenshot({ path: path.join(OUT, '00-home-bottom.png') });
  await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(300);
  /* 일정 열기 → 지도 */
  await p.getByTestId('home-hero').click().catch(() => undefined);
  await p.waitForTimeout(2200);
  await p.screenshot({ path: path.join(OUT, '05-plan-top.png') });
  for (let i = 0; i < 12; i += 1) {
    if (await p.getByTestId('map-note').count()) break;
    const ob = p.locator('[aria-label="지도 열기"]').first();
    if (await ob.count()) { await ob.click().catch(() => undefined); await p.waitForTimeout(700); }
    await p.evaluate(() => window.scrollBy(0, 300)); await p.waitForTimeout(250);
  }
  await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
  await p.waitForTimeout(900);
  await p.screenshot({ path: path.join(OUT, '03-map.png') });
  const map = await p.evaluate(() => {
    const b = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width) }; };
    const note = document.querySelector('[data-testid="map-note"]');
    return { note: b('[data-testid="map-note"]'), noteH: note ? Math.round(note.getBoundingClientRect().height) : null, dock: b('[data-testid="map-directions-dock"]'), ext: b('[data-testid="map-external-directions"]'), apps: b('[data-testid="map-directions-apps"]'), seg: b('[data-testid="route-map-segments"]'), scrollW: document.documentElement.scrollWidth };
  });
  console.log('MAP', JSON.stringify(map));
  await p.getByTestId('map-meta-toggle').first().click().catch(() => undefined);
  await p.waitForTimeout(500);
  await p.screenshot({ path: path.join(OUT, '03c-map-open.png') });
  console.log('MAP OPEN noteH', await p.evaluate(() => Math.round(document.querySelector('[data-testid="map-note"]').getBoundingClientRect().height)));
  /* 마이 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
  await p.screenshot({ path: path.join(OUT, '06-me.png') });
  /* 페이월 */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1200);
  const badge = p.getByRole('button', { name: /팀 패스/ }).first();
  if (await badge.count()) await badge.click().catch(() => undefined);
  await p.waitForTimeout(900);
  await p.screenshot({ path: path.join(OUT, '05b-paywall.png') });
  /* 게스트 시트 */
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(500);
  const chip = p.getByTestId('home-store-chip').first();
  if (await chip.count()) await chip.click().catch(() => undefined);
  await p.waitForTimeout(900);
  await p.screenshot({ path: path.join(OUT, '05-guest-sheet.png') });
  console.log('pageerrors', errs.length, errs.slice(0, 3));
} finally {
  await browser.close().catch(() => undefined);
  await server.close().catch(() => undefined);
}
