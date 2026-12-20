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
const server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => { try { for (const [k,v] of Object.entries({'moaplan.profile.skip':'1','moaplan.guide.v1':'done','moaplan:tour:optout':'1','moaplan.storeNotice.v1':'done','moaplan.lang.v1':'ko','moaplan.guestSaveNudge.v1':'done'})) localStorage.setItem(k,v); } catch {} });
const p = await ctx.newPage();
await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await p.waitForTimeout(900);
const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
if (await enter.count()) { await enter.click().catch(()=>{}); await p.waitForTimeout(1500); }
if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(()=>{}); await p.waitForTimeout(2200); }
// create empty plan
await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' });
await p.waitForTimeout(1300);
const startNew = (await p.getByTestId('home-start-new').count()) ? p.getByTestId('home-start-new') : p.getByTestId('home-new-plan');
if (await startNew.count()) {
  await startNew.first().click().catch(()=>{});
  await p.waitForTimeout(1400);
  if (await p.getByTestId('newplan-quickcity-osaka').count()) { await p.getByTestId('newplan-quickcity-osaka').click().catch(()=>{}); await p.waitForTimeout(1200); }
  if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(()=>{});
  await p.waitForTimeout(3400);
  for (const label of ['건너뛰기','나중에','닫기']) { const b = p.getByRole('button', {name:label, exact:true}).first(); if (await b.count()) await b.click().catch(()=>{}); await p.waitForTimeout(200); }
}
await p.waitForTimeout(700);
const chip = p.locator('[data-testid^="empty-landmark-chip-"]').first();
if (await chip.count()) { await chip.click().catch(()=>{}); await p.waitForTimeout(700); }
const info = await p.evaluate(() => {
  const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), left: Math.round(b.left), right: Math.round(b.right), h: Math.round(b.height) }; };
  const chipEl = document.querySelector('[data-testid="guest-device-chip"]');
  const a = chipEl ? getComputedStyle(chipEl, '::after') : null;
  const out = { chip: r(chipEl), chipAfter: a ? { top: a.top, bottom: a.bottom } : null };
  for (const sel of ['[data-testid="plan-tab-all"]','[data-testid="day-tab"]','[data-testid="travelbar"]','[data-testid="plan-travelbar-wrap"]','header','[data-plan-toast-spacer]','[data-testid="landmark-next-action"]']) {
    out[sel] = [...document.querySelectorAll(sel)].map(r);
  }
  return out;
});
console.log(JSON.stringify(info, null, 1));
await browser.close();
await server.close();
