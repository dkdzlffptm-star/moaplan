/** v23.127 사전 측정 2 — 게스트 시트 간격 / 03c 배지 줄 실측(데모). */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', '_v23127_probe');
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib/x86_64-linux-gnu'];
  const extra = [sysroot, ...deps].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const init = () => {
  try {
    for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
const enterGuest = async (p) => {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
};
try {
  /* A. 게스트 시트 간격 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(init);
    const p = await ctx.newPage();
    await enterGuest(p);
    await p.waitForTimeout(1200);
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
        const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); return { h: Math.round(r.height), t: Math.round(r.top), b: Math.round(r.bottom), text: (el.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 30) }; };
        const spans = [...document.querySelectorAll('[data-testid="guest-sheet-backup-path"] > span')].map((s) => { const r = s.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height) }; });
        return { dlgH: dlg ? Math.round(dlg.getBoundingClientRect().height) : null, scrollH: dlg?.scrollHeight, clientH: dlg?.clientHeight,
          stepsBar: one('guest-sheet-steps-bar'), steps: one('guest-sheet-steps'), note: one('guest-sheet-steps-note'), next: one('guest-sheet-next-step'), path: one('guest-sheet-backup-path'), spans, backup: one('guest-sheet-backup'), safe: one('guest-sheet-safe-card') };
      });
      console.log(`\n[SHEET ${w}]`, JSON.stringify(S));
      await p.screenshot({ path: path.join(OUT, `sheet-${w}.png`) });
    }
    await ctx.close();
  }
  /* B. 03c 배지 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(init);
    await ctx.route(/maps\.googleapis\.com|maps\.gstatic\.com/, (route) => route.abort());
    const p = await ctx.newPage();
    await enterGuest(p);
    await p.waitForTimeout(1500);
    await p.getByTestId('home-hero').first().click().catch(() => undefined);
    await p.waitForTimeout(2400);
    const mapTab = p.getByTestId('plan-subtab-map');
    if (await mapTab.count()) { await mapTab.click().catch(() => undefined); await p.waitForTimeout(1200); }
    for (let i = 0; i < 10; i += 1) {
      if (await p.getByTestId('map-note').count()) break;
      const ob = p.locator('[aria-label="지도 열기"]').first();
      if (await ob.count()) { await ob.click().catch(() => undefined); await p.waitForTimeout(800); }
      await p.evaluate(() => window.scrollBy(0, 320));
      await p.waitForTimeout(300);
    }
    await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
    await p.waitForTimeout(900);
    const toggle = p.getByTestId('map-meta-toggle').first();
    if (await toggle.count() && (await toggle.getAttribute('aria-expanded')) !== 'true') { await toggle.click().catch(() => undefined); await p.waitForTimeout(900); }
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(550);
      const B = await p.evaluate(() => {
        const row = document.querySelector('[data-testid="map-badges"]');
        if (!row) return null;
        const rr = row.getBoundingClientRect();
        const rcs = getComputedStyle(row);
        const note = document.querySelector('[data-testid="map-note"]')?.getBoundingClientRect();
        const badges = [...row.querySelectorAll('button')].map((b) => { const r = b.getBoundingClientRect(); const c = getComputedStyle(b); return { id: b.getAttribute('data-testid'), w: +r.width.toFixed(1), h: Math.round(r.height), top: Math.round(r.top), l: Math.round(r.left), r: Math.round(r.right), padL: c.paddingLeft, padR: c.paddingRight, fs: parseFloat(c.fontSize) }; });
        return { rowW: +rr.width.toFixed(1), rowL: Math.round(rr.left), rowR: Math.round(rr.right), colGap: rcs.columnGap, rowGap: rcs.rowGap, noteL: note ? Math.round(note.left) : null, noteR: note ? Math.round(note.right) : null, badges, rows: [...new Set(badges.map((b) => b.top))].length, scrollW: document.documentElement.scrollWidth };
      });
      const sum = B ? B.badges.reduce((a, b) => a + b.w, 0) : 0;
      const gapN = B ? parseFloat(B.colGap) * 3 : 0;
      console.log(`\n[BADGES ${w}]`, JSON.stringify(B), 'sum', sum.toFixed(1), 'slack', B ? (B.rowW - sum - gapN).toFixed(1) : null);
      await p.screenshot({ path: path.join(OUT, `badges-${w}.png`) });
    }
    await ctx.close();
  }
} catch (e) {
  console.error('PROBE ERROR', e);
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
