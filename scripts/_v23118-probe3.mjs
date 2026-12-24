import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync, mkdirSync } from 'node:fs';
{
  const extra = ['/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu','/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu','/workspace/.tools/chromedeps/lib/x86_64-linux-gnu','/workspace/.tools/libs/usr/lib/x86_64-linux-gnu','/workspace/.tools/libs/lib/x86_64-linux-gnu'].filter(existsSync);
  process.env.LD_LIBRARY_PATH = [...extra, String(process.env.LD_LIBRARY_PATH ?? '')].join(':');
}
const server = await preview({ root: process.cwd(), preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const url = 'http://127.0.0.1:4173';
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => { try { for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v); } catch {} });
await ctx.route(/maps\.googleapis\.com/, (r) => r.abort());
const p = await ctx.newPage();
await p.goto(`${url}/`, { waitUntil: 'networkidle' });
await p.waitForTimeout(900);
const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
if (await enter.count()) { await enter.click().catch(() => {}); await p.waitForTimeout(1500); }
if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => {}); await p.waitForTimeout(2200); }
await p.getByRole('button', { name: /오사카/ }).first().click().catch(() => {});
await p.waitForTimeout(2400);
for (let i = 0; i < 14; i += 1) { if (await p.getByTestId('route-map-segments').count()) break; await p.evaluate(() => window.scrollBy(0, 300)); await p.waitForTimeout(250); }
const info = await p.evaluate(() => {
  const segs = document.querySelector('[data-testid="route-map-segments"]');
  const sr = segs?.getBoundingClientRect();
  const kids = segs ? [...segs.children].map((el) => { const r = el.getBoundingClientRect(); return { h: Math.round(r.height), w: Math.round(r.width), text: (el.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 60) }; }) : [];
  const note = document.querySelector('[data-testid="map-note"]')?.getBoundingClientRect();
  const header = document.querySelector('header.sticky')?.getBoundingClientRect();
  const nav = document.querySelector('nav.fixed.inset-x-0.bottom-0')?.getBoundingClientRect();
  const act = document.querySelector('.timeline-action-bar')?.getBoundingClientRect();
  return { segsH: Math.round(sr?.height ?? 0), kids, noteH: Math.round(note?.height ?? 0), headerB: Math.round(header?.bottom ?? 0), navTop: Math.round(nav?.top ?? 0), actH: Math.round(act?.height ?? 0), vh: window.innerHeight };
});
console.log(JSON.stringify(info, null, 1));
await browser.close(); await server.close().catch(() => {});
