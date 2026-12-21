import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib/x86_64-linux-gnu'];
const extra = [sysroot, ...deps].filter((d) => existsSync(d));
process.env.LD_LIBRARY_PATH = [...extra, String(process.env.LD_LIBRARY_PATH ?? '')].join(':');
const BASE = 'https://moaplan-app.vercel.app';
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
const p = await ctx.newPage();
await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await p.waitForTimeout(1500);
const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작/ }).first();
if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(2000); }
if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2500); }
for (let i = 0; i < 30; i += 1) {
  const ready = await p.evaluate(() => Boolean(document.querySelector('[data-testid="home-purpose"]')) && !document.querySelector('[data-testid="guest-entering"]'));
  if (ready) break;
  await p.waitForTimeout(600);
}
await p.waitForTimeout(2900);
for (const [w, h] of [[360, 800]]) {
  await p.setViewportSize({ width: w, height: h });
  await p.waitForTimeout(600);
  const r = await p.evaluate(() => {
    const box = (sel) => { const el = document.querySelector(sel); if (!el) return null; const b = el.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), h: Math.round(b.height), left: Math.round(b.left), right: Math.round(b.right) }; };
    const main = document.querySelector('main');
    return { docH: document.documentElement.scrollHeight, vh: innerHeight, fab: box('[data-testid="home-new-plan"]'), pwa: box('[data-testid="home-pwa-hint"]'), footer: box('[data-testid="home-store-footer"]'), strip: box('[data-testid="home-guest-backup-nudge"]'), hero: box('[data-testid="home-hero"]'), pb: main ? getComputedStyle(main).paddingBottom : null };
  });
  console.log(w, 'scroll0', JSON.stringify(r));
  await p.evaluate(() => window.scrollTo(0, 99999)); await p.waitForTimeout(400);
  const r2 = await p.evaluate(() => { const box = (sel) => { const el = document.querySelector(sel); if (!el) return null; const b = el.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), left: Math.round(b.left), right: Math.round(b.right) }; }; return { scrollY: scrollY, fab: box('[data-testid="home-new-plan"]'), pwa: box('[data-testid="home-pwa-hint"]'), footer: box('[data-testid="home-store-footer"]') }; });
  console.log(w, 'scrollEnd', JSON.stringify(r2));
  await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(300);
  await p.screenshot({ path: '/workspace/tmp/live360_top.png' });
}
await ctx.close(); await browser.close();
