/** v23.113 사전 실측 — ① 360 홈 하단 버튼과 FAB 겹침 · ② 지도 하단 폴백 상자(간결) + 힌트 13px · ③ 페이월 띠 톤 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';

const ROOT = process.cwd();
{
  const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib/x86_64-linux-gnu'];
  const extra = ['/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu', ...deps].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({
      'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done',
      'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2',
    })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
const enterGuest = async (p) => {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
};
const boxOf = `(id) => {
  const el = document.querySelector('[data-testid="'+id+'"]');
  if (!el) return null;
  const r = el.getBoundingClientRect();
  const cs = getComputedStyle(el);
  return { text: (el.innerText ?? '').replace(/\\s+/g, ' ').trim(), l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height), fs: parseFloat(cs.fontSize), lh: cs.lineHeight, bg: cs.backgroundColor, color: cs.color, weight: cs.fontWeight, sw: el.scrollWidth, cw: el.clientWidth };
}`;
try {
  /* A. 홈 360/390 하단 버튼 ↔ FAB */
  const ctxA = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctxA.addInitScript(initScript);
  const pa = await ctxA.newPage();
  await enterGuest(pa);
  await pa.waitForTimeout(1200);
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await pa.setViewportSize({ width: w, height: h });
    await pa.waitForTimeout(500);
    await pa.evaluate(() => window.scrollTo(0, 0));
    await pa.waitForTimeout(300);
    const out = await pa.evaluate(`(() => { const one = ${boxOf}; const fab = one('home-new-plan'), pwa = one('home-pwa-hint'), ft = one('home-store-footer'), row = one('home-footer-row');
      const overlap = (a, b) => a && b ? Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t)) : 0;
      return { scrollY: Math.round(window.scrollY), docH: document.documentElement.scrollHeight, innerH: window.innerHeight, fab, pwa, ft, row, overlapPx: overlap(fab, pwa), overlapFt: overlap(fab, ft), scrollW: document.documentElement.scrollWidth }; })()`);
    console.log(`\n== home ${w} top ==`);
    console.log(JSON.stringify(out, null, 1));
    await pa.screenshot({ path: `qa-results/_v23111_probe_home_${w}.png` });
    await pa.evaluate(() => window.scrollTo(0, 99999));
    await pa.waitForTimeout(400);
    const bot = await pa.evaluate(`(() => { const one = ${boxOf}; const fab = one('home-new-plan'), pwa = one('home-pwa-hint'), ft = one('home-store-footer');
      const lastBottom = Math.max(pwa?.b ?? 0, ft?.b ?? 0);
      return { scrollY: Math.round(window.scrollY), fabTop: fab?.t, lastBottom, gap: fab && lastBottom ? fab.t - lastBottom : null, pwa, ft }; })()`);
    console.log(`== home ${w} bottom ==`);
    console.log(JSON.stringify(bot, null, 1));
  }
  await ctxA.close();

  /* B. 지도 폴백 — 하단 상자 간결 · 힌트 13px */
  const ctxB = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctxB.addInitScript(initScript);
  await ctxB.route(/maps\.googleapis\.com|maps\.gstatic\.com/, (route) => route.abort());
  const pb = await ctxB.newPage();
  await enterGuest(pb);
  await pb.waitForTimeout(1500);
  await pb.getByTestId('home-hero').first().click().catch(() => undefined);
  await pb.waitForTimeout(2400);
  const mapTab = pb.getByTestId('plan-subtab-map');
  if (await mapTab.count()) { await mapTab.click().catch(() => undefined); await pb.waitForTimeout(1200); }
  for (let i = 0; i < 10; i += 1) {
    if (await pb.getByTestId('map-note').count()) break;
    const ob = pb.locator('[aria-label="지도 열기"]').first();
    if (await ob.count()) { await ob.click().catch(() => undefined); await pb.waitForTimeout(800); }
    await pb.evaluate(() => window.scrollBy(0, 320));
    await pb.waitForTimeout(300);
  }
  await pb.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
  await pb.waitForTimeout(900);
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await pb.setViewportSize({ width: w, height: h });
    await pb.waitForTimeout(500);
    const out = await pb.evaluate(`(() => { const one = ${boxOf}; const block = one('map-fallback-block'), hint = one('map-switch-fallback-hint'), toggle = one('map-meta-toggle'), source = one('map-source-badge'), note = one('map-note'), notice = one('map-route-fallback-notice');
      const hintSpan = document.querySelector('[data-testid="map-switch-fallback-hint"] span');
      const hr = hintSpan ? hintSpan.getBoundingClientRect() : null;
      return { block, hint, hintSpanW: hr ? Math.round(hr.width) : null, hintSpanSW: hintSpan ? hintSpan.scrollWidth : null, hintSpanCW: hintSpan ? hintSpan.clientWidth : null, toggle, source, note, notice, noteText: (document.querySelector('[data-testid="map-note"]')?.innerText ?? '').replace(/\\s+/g, ' '), hasBasicInNote: /기본 지도로 보는 중/.test(document.querySelector('[data-testid="map-note"]')?.innerText ?? ''), scrollW: document.documentElement.scrollWidth }; })()`);
    console.log(`\n== map ${w} ==`);
    console.log(JSON.stringify(out, null, 1));
    await pb.screenshot({ path: `qa-results/_v23111_probe_map_${w}.png` });
  }
  await ctxB.close();

  /* C. 페이월 띠 */
  const ctxC = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctxC.addInitScript(initScript);
  const pc = await ctxC.newPage();
  await enterGuest(pc);
  await pc.waitForTimeout(1200);
  await pc.getByText(/팀 패스/).first().click().catch(() => undefined);
  await pc.waitForTimeout(1300);
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await pc.setViewportSize({ width: w, height: h });
    await pc.waitForTimeout(450);
    await pc.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
    await pc.waitForTimeout(350);
    const out = await pc.evaluate(`(() => { const one = ${boxOf}; return { now: one('pro-status-now'), launch: one('pro-status-launch'), nowRow: one('pro-status-now-row'), launchRow: one('pro-status-launch-row'), baseline: one('pro-free-baseline'), scrollW: document.documentElement.scrollWidth }; })()`);
    console.log(`\n== paywall ${w} ==`);
    console.log(JSON.stringify(out, null, 1));
    await pc.screenshot({ path: `qa-results/_v23111_probe_paywall_${w}.png` });
  }
  await ctxC.close();
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
