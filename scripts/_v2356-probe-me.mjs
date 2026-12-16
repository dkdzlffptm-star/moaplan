import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
const ROOT = '/workspace/work/moaplan';
const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
if (existsSync(sysroot)) process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const b = await chromium.launch({ args: ['--no-sandbox'] });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'ko-KR' });
await ctx.addInitScript(() => {
  try {
    for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done' })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
});
const p = await ctx.newPage();
await p.goto(BASE, { waitUntil: 'networkidle' });
await p.waitForTimeout(900);
const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
if (await enter.count()) {
  await enter.click();
  await p.waitForTimeout(1500);
}
if (await p.getByTestId('profile-save').count()) {
  await p.getByTestId('profile-save').click();
  await p.waitForTimeout(2200);
}
await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' });
await p.waitForTimeout(1500);
const adv = p.getByTestId('me-advanced-toggle');
console.log('adv count', await adv.count(), 'expanded', await adv.getAttribute('aria-expanded').catch(() => null));
if (await adv.count()) {
  await adv.scrollIntoViewIfNeeded();
  await adv.click();
  await p.waitForTimeout(800);
}
const t = await p.evaluate(() => document.body.innerText);
console.log(t.split('\n').filter((l) => /버전|0\.8|v23/.test(l)).join('\n'));
await b.close();
if (server) await server.close();
