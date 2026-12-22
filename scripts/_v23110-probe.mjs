/** v23.110 사전 실측 — ① 페이월 압축(390/360) · ② 05i 로그인 아코디언 문구 2줄 · ③ 지도 탭 직하단 이유 힌트 (demo, google 차단) */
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
  return { text: (el.innerText ?? '').replace(/\\s+/g, ' ').trim(), l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height), fs: parseFloat(cs.fontSize), lh: cs.lineHeight };
}`;
try {
  /* A. 페이월 */
  const ctxA = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctxA.addInitScript(initScript);
  const pa = await ctxA.newPage();
  await enterGuest(pa);
  await pa.waitForTimeout(1200);
  await pa.getByText(/팀 패스/).first().click().catch(() => undefined);
  await pa.waitForTimeout(1300);
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await pa.setViewportSize({ width: w, height: h });
    await pa.waitForTimeout(450);
    await pa.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
    await pa.waitForTimeout(350);
    const out = await pa.evaluate(`(() => { const one = ${boxOf}; return {
      dialog: one('pro-compare-glance') ? document.querySelector('[role="dialog"]').getBoundingClientRect().height : null,
      price: one('pro-option-team'), freeBox: one('pro-pass-free-box'), paidBox: one('pro-pass-paid-box'),
      example: one('pro-pass-example'), forever: one('pro-free-forever'), baseline: one('pro-free-baseline'),
      now: one('pro-status-now'), launch: one('pro-status-launch'), unlocks: one('pro-pass-unlocks'), glance: one('pro-compare-glance'),
      noteRow: one('pro-cta-note-row'), chip: one('pro-cta-beta-chip'), note: one('pro-beta-note'),
      freeMentions: (document.querySelector('[role="dialog"]').innerText.match(/지금 무료/g) ?? []).length,
      scrollW: document.documentElement.scrollWidth, dlgOverflow: (() => { const d = document.querySelector('[role="dialog"]'); return d ? d.scrollWidth > d.clientWidth + 1 : null; })(),
    }; })()`);
    console.log(`\n== paywall ${w} ==`);
    console.log(JSON.stringify(out, null, 1));
    await pa.screenshot({ path: `qa-results/_v23110_probe_paywall_${w}.png` });
    await pa.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = d.scrollHeight; });
    await pa.waitForTimeout(350);
    const bot = await pa.evaluate(`(() => { const one = ${boxOf}; return { row: one('pro-cta-note-row'), chip: one('pro-cta-beta-chip'), note: one('pro-beta-note'),
      sameRow: (() => { const c = one('pro-cta-beta-chip'); const n = one('pro-beta-note'); return c && n ? Math.abs((c.t + c.b) / 2 - (n.t + n.b) / 2) <= 4 : null; })() }; })()`);
    console.log(`\n== paywall ${w} bottom ==`);
    console.log(JSON.stringify(bot, null, 1));
    await pa.screenshot({ path: `qa-results/_v23110_probe_paywall_bottom_${w}.png` });
  }
  await ctxA.close();

  /* B. 게스트 저장 시트 로그인 아코디언 */
  const ctxB = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctxB.addInitScript(initScript);
  const pb = await ctxB.newPage();
  await enterGuest(pb);
  await pb.waitForTimeout(900);
  await pb.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await pb.waitForTimeout(1400);
  const gwt = pb.getByTestId('guest-warning-toggle');
  if (await gwt.count()) { await gwt.first().click().catch(() => undefined); await pb.waitForTimeout(450); }
  const info = pb.getByTestId('me-guest-save-info');
  if (await info.count()) { await info.first().click().catch(() => undefined); await pb.waitForTimeout(1000); }
  const fold = pb.locator('[data-testid="guest-sheet-login-fold"] summary');
  if (await fold.count()) await fold.click().catch(() => undefined);
  await pb.waitForTimeout(500);
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await pb.setViewportSize({ width: w, height: h });
    await pb.waitForTimeout(450);
    const out = await pb.evaluate(`(() => { const one = ${boxOf}; const note = one('guest-sheet-login-note'); return {
      note, body: one('guest-sheet-login-fold-body'), fold: one('guest-sheet-login-fold'),
      lines: note ? Math.round(note.h / parseFloat(note.lh || '18')) : null,
      scrollW: document.documentElement.scrollWidth,
    }; })()`);
    console.log(`\n== guest sheet login open ${w} ==`);
    console.log(JSON.stringify(out, null, 1));
    await pb.screenshot({ path: `qa-results/_v23110_probe_login_${w}.png` });
  }
  await ctxB.close();

  /* C. 지도 폴백 — 탭 직하단 이유 힌트 */
  const ctxC = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctxC.addInitScript(initScript);
  await ctxC.route(/maps\.googleapis\.com|maps\.gstatic\.com/, (route) => route.abort());
  const pc = await ctxC.newPage();
  await enterGuest(pc);
  await pc.waitForTimeout(1500);
  await pc.getByTestId('home-hero').first().click().catch(() => undefined);
  await pc.waitForTimeout(2400);
  const mapTab = pc.getByTestId('plan-subtab-map');
  if (await mapTab.count()) { await mapTab.click().catch(() => undefined); await pc.waitForTimeout(1200); }
  for (let i = 0; i < 10; i += 1) {
    if (await pc.getByTestId('map-note').count()) break;
    const ob = pc.locator('[aria-label="지도 열기"]').first();
    if (await ob.count()) { await ob.click().catch(() => undefined); await pc.waitForTimeout(800); }
    await pc.evaluate(() => window.scrollBy(0, 320));
    await pc.waitForTimeout(300);
  }
  await pc.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
  await pc.waitForTimeout(900);
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await pc.setViewportSize({ width: w, height: h });
    await pc.waitForTimeout(500);
    const out = await pc.evaluate(`(() => { const one = ${boxOf}; return {
      bar: one('map-controls-bar'), hint: one('map-switch-fallback-hint'), block: one('map-fallback-block'),
      notice: one('map-route-fallback-notice'), reasonOld: one('map-fallback-reason'), toggle: one('map-meta-toggle'), source: one('map-source-badge'),
      note: one('map-note'), tapTab: document.querySelector('[data-testid="map-provider-google"]') ? (() => { const el = document.querySelector('[data-testid="map-provider-google"]'); const r = el.getBoundingClientRect(); return { text: (el.innerText ?? '').replace(/\\s+/g, ' ').trim(), l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom) }; })() : null,
      active: document.querySelector('[data-map-scope]')?.getAttribute('data-map-active') ?? null,
      scrollW: document.documentElement.scrollWidth,
    }; })()`);
    console.log(`\n== map ${w} ==`);
    console.log(JSON.stringify(out, null, 1));
    await pc.screenshot({ path: `qa-results/_v23110_probe_map_${w}.png` });
  }
  await ctxC.close();
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
