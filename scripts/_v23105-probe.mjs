/** v23.105 작업 전 실측 프로브 — 홈 하단/FAB 겹침 · 페이월 아코디언 펼침 하단 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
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
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({
      'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1',
      'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done',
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
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  const p = await ctx.newPage();
  await enterGuest(p);
  await p.waitForTimeout(1500);
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(500);
    const r = await p.evaluate(() => {
      const box = (sel) => { const el = document.querySelector(sel); if (!el) return null; const b = el.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), h: Math.round(b.height), left: Math.round(b.left), right: Math.round(b.right) }; };
      const main = document.querySelector('main');
      const pb = main ? getComputedStyle(main).paddingBottom : null;
      return {
        docH: document.documentElement.scrollHeight, vh: window.innerHeight, scrollY: window.scrollY,
        fab: box('[data-testid="home-new-plan"]'), pwa: box('[data-testid="home-pwa-hint"]'), footer: box('[data-testid="home-store-footer"]'),
        mainPb: pb, mainBottom: main ? Math.round(main.getBoundingClientRect().bottom) : null,
      };
    });
    console.log(w, 'scroll0', JSON.stringify(r));
    await p.evaluate(() => window.scrollTo(0, 99999));
    await p.waitForTimeout(400);
    const r2 = await p.evaluate(() => {
      const box = (sel) => { const el = document.querySelector(sel); if (!el) return null; const b = el.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), h: Math.round(b.height), left: Math.round(b.left), right: Math.round(b.right) }; };
      return { scrollY: window.scrollY, fab: box('[data-testid="home-new-plan"]'), pwa: box('[data-testid="home-pwa-hint"]'), footer: box('[data-testid="home-store-footer"]') };
    });
    console.log(w, 'scrollEnd', JSON.stringify(r2));
    await p.evaluate(() => window.scrollTo(0, 0));
  }
  /* 페이월 360 아코디언 펼침 */
  await p.getByText(/팀 패스/).first().click().catch(() => undefined);
  await p.waitForTimeout(1400);
  await p.setViewportSize({ width: 360, height: 800 });
  await p.waitForTimeout(400);
  await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); const sum = d?.querySelector('summary'); if (d && d.tagName === 'DETAILS' && !d.open && sum) sum.click(); });
  await p.waitForTimeout(400);
  await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = d.scrollHeight; });
  await p.waitForTimeout(400);
  const pay = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const d = document.querySelector('[data-testid="pro-terms-accordion"]');
    const sticky = dlg?.querySelector('.sticky');
    const b = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height) }; };
    return {
      dlg: b(dlg), dlgScroll: dlg ? { top: dlg.scrollTop, sh: dlg.scrollHeight, ch: dlg.clientHeight } : null,
      terms: b(d), termsTail: b(d?.querySelector('[data-testid="pro-terms-group-data"]')), sticky: b(sticky),
      stickyPad: sticky ? { pt: getComputedStyle(sticky).paddingTop, pb: getComputedStyle(sticky).paddingBottom, bottom: getComputedStyle(sticky).bottom } : null,
      cta: b(document.querySelector('[data-testid="pro-trial-start"]')),
    };
  });
  console.log('paywall360', JSON.stringify(pay));
  await ctx.close();
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
