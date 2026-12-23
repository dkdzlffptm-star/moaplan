import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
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
const server = inUse ? null : await preview({ root: process.cwd(), preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'error' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => { try { for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v); } catch {} });
const p = await ctx.newPage();
await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await p.waitForTimeout(900);
const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
if (await enter.count()) { await enter.click().catch(() => {}); await p.waitForTimeout(1500); }
if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => {}); await p.waitForTimeout(2200); }
await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => {});
await p.waitForTimeout(1400);
await p.getByTestId('guest-warning-toggle').click().catch(() => {});
await p.waitForTimeout(450);
const mb = await p.evaluate(() => (document.querySelector('[data-testid="guest-warning-body"]')?.innerText ?? '').replace(/\s+/g, ' ').trim());
console.log('MEBODY:', mb.slice(0, 200));
await p.evaluate(() => document.fonts.ready).catch(() => undefined);
await p.waitForTimeout(200);
await p.screenshot({ path: 'qa-results/v23115/probe-me-banner.png' });
await p.getByTestId('guest-warning-toggle').click().catch(() => {});
await p.waitForTimeout(300);
await p.getByTestId('guest-warning-toggle').click().catch(() => {});
await p.waitForTimeout(450);
await p.getByTestId('me-guest-save-info').first().click().catch(() => {});
await p.waitForTimeout(900);
await p.setViewportSize({ width: 390, height: 844 });
await p.waitForTimeout(350);
const dump = await p.evaluate(() => {
  const dlg = document.querySelector('[role="dialog"]');
  const el = document.querySelector('[data-testid="guest-sheet-backup-path"]');
  const sn = document.querySelector('[data-testid="guest-sheet-steps-note"]');
  const info = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return { text: (e.innerText ?? '').slice(0, 50), tc: (e.textContent ?? '').length, w: Math.round(r.width), h: Math.round(r.height), disp: cs.display, vis: cs.visibility, ov: cs.overflow, fs: cs.fontSize, lh: cs.lineHeight, color: cs.color, children: e.children.length, parentDisp: e.parentElement ? getComputedStyle(e.parentElement).display : null, parentSelector: e.parentElement?.className?.slice(0, 80) }; };
  return { dlg: dlg ? Math.round(dlg.getBoundingClientRect().height) : null, path: info(el), note: info(sn) };
});
console.log(JSON.stringify(dump, null, 1));
await browser.close();
if (server) await server.close().catch(() => {});
