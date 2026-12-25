/** v23.131 라이브 기준선 프로브 — 홈 하단(390/360 scroll 0·끝) · 05h 알약 · 페이월 본문 색 · 외부 API 상태 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', '_v23131_probe');
mkdirSync(OUT, { recursive: true });
const BASE = 'https://moaplan-app.vercel.app';
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  const p = await ctx.newPage();
  const consoleMsgs = [];
  const weather = [];
  p.on('console', (m) => { const t = m.text(); if (/limit reached|Demo Key|Google Maps/i.test(t)) consoleMsgs.push(t.slice(0, 160)); });
  p.on('response', (r) => { if (/open-meteo/.test(r.url())) weather.push(`${r.status()} ${r.url().slice(0, 80)}`); });
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1200);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험|로그인 없이/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1400); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2000); }
  await p.waitForTimeout(1500);
  const home = async (w, h) => {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(500);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(300);
    const snap = () => p.evaluate(() => {
      const box = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height) }; };
      const nav = [...document.querySelectorAll('nav')].map((n) => { const r = n.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom) }; })[0];
      const main = document.querySelector('main');
      return { vh: window.innerHeight, scrollH: document.documentElement.scrollHeight, scrollY: Math.round(window.scrollY), ex: box('[data-testid="home-example-toggle"]'), row: box('[data-testid="home-footer-row"]'), store: box('[data-testid="home-store-footer"]'), pwa: box('[data-testid="home-pwa-hint"]'), fab: box('[data-testid="home-new-plan"]'), nav, mainPb: main ? getComputedStyle(main).paddingBottom : null, scrollW: document.documentElement.scrollWidth };
    });
    const top = await snap();
    await p.screenshot({ path: path.join(OUT, `live-home-${w}.png`) });
    await p.evaluate(() => window.scrollTo(0, 99999));
    await p.waitForTimeout(450);
    const end = await snap();
    await p.screenshot({ path: path.join(OUT, `live-home-bottom-${w}.png`) });
    console.log(`①-live-${w} top`, JSON.stringify(top));
    console.log(`①-live-${w} end`, JSON.stringify(end));
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(300);
  };
  await home(390, 844);
  await home(360, 800);
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(400);
  await p.getByRole('button', { name: /성수동/ }).first().click().catch(() => undefined);
  await p.waitForTimeout(2500);
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(400);
    const H = await p.evaluate(() => {
      const rect = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { l: Math.round(r.left * 10) / 10, r: Math.round(r.right * 10) / 10, t: Math.round(r.top * 10) / 10, b: Math.round(r.bottom * 10) / 10, w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10 }; };
      const live = document.querySelector('[data-testid="plan-live-toggle"]');
      const st = document.querySelector('[data-testid="plan-live-toggle-state"]');
      const lb = document.querySelector('[data-testid="plan-live-toggle-label"]');
      const icon = document.querySelector('[data-testid="plan-live-state-icon"]');
      const group = document.querySelector('[data-testid="plan-top-controls"]');
      const dest = document.querySelector('[data-testid="plan-destination-open"]');
      const travel = document.querySelector('[data-testid="plan-travel-toggle"]');
      const row = st?.parentElement;
      const lr = rect(live); const ir = rect(icon); const sr = rect(st); const br = rect(lb); const rr = rect(row);
      return { live: lr, dest: rect(dest), group: rect(group), travel: rect(travel), label: br, state: sr, icon: ir, row: rr, iconToRight: lr && ir ? Math.round((lr.r - ir.r) * 10) / 10 : null, labelToRight: lr && br ? Math.round((lr.r - br.r) * 10) / 10 : null, stateLeft: lr && sr ? Math.round((sr.l - lr.l) * 10) / 10 : null, stateToIcon: sr && ir ? Math.round((ir.l - sr.r) * 10) / 10 : null, iconToBottom: lr && ir ? Math.round((lr.b - ir.b) * 10) / 10 : null, scrollW: document.documentElement.scrollWidth };
    });
    console.log(`②-live-${w} 05h`, JSON.stringify(H));
    await p.screenshot({ path: path.join(OUT, `live-h-${w}.png`), clip: { x: 0, y: 0, width: w, height: 120 } });
  }
  /* 지도 상태 확인 */
  await p.setViewportSize({ width: 390, height: 844 });
  const mapTab = p.getByTestId('plan-subtab-map');
  if (await mapTab.count()) { await mapTab.click().catch(() => undefined); await p.waitForTimeout(2500); }
  const mapState = await p.evaluate(() => { const s = document.querySelector('[data-map-scope]'); return s ? { active: s.getAttribute('data-map-active'), text: (s.innerText ?? '').slice(0, 80) } : null; });
  console.log('mapState', JSON.stringify(mapState), 'console', JSON.stringify(consoleMsgs.slice(0, 5)), 'weather', JSON.stringify(weather.slice(0, 5)));
  /* 페이월 아코디언 색 */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
  await p.locator('header button').first().click().catch(() => undefined);
  await p.waitForTimeout(1000);
  await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && d.tagName === 'DETAILS' && !d.open) d.querySelector('summary')?.click(); });
  await p.waitForTimeout(400);
  const T = await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (!d) return null; const li = d.querySelector('li'); const g = d.querySelector('[data-testid="pro-terms-groups"]'); const r = d.getBoundingClientRect(); return { open: d.open, h: Math.round(r.height), liColor: li ? getComputedStyle(li).color : null, groupColor: g ? getComputedStyle(g).color : null, fs: li ? getComputedStyle(li).fontSize : null }; });
  console.log('③-live paywall', JSON.stringify(T));
  await ctx.close();
} finally {
  await browser.close();
}
