import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
if (existsSync(sysroot)) process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: process.cwd(), preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => { try { localStorage.setItem('moaplan:tour:optout','1'); localStorage.setItem('moaplan.lang.v1','ko'); localStorage.setItem('moaplan.profile.skip','1'); } catch {} });
const page = await ctx.newPage();
await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await page.waitForTimeout(800);
await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).click().catch(()=>{});
await page.waitForTimeout(1500);
await page.getByText('오사카 2박 3일 먹방', { exact: false }).first().click();
await page.waitForTimeout(1500);
await page.getByTestId('plan-subtab-split').click();
await page.waitForTimeout(1200);
const read = () => page.evaluate(() => {
  const bar = document.querySelector('[data-testid="split-action-bar"]');
  const r = bar.getBoundingClientRect();
  const nav = document.querySelector('nav')?.getBoundingClientRect();
  const rows = [...document.querySelectorAll('[data-testid="expense-row"]')];
  const last = rows[rows.length-1]?.getBoundingClientRect();
  return { scrollY: Math.round(scrollY), barTop: Math.round(r.top), barBottom: Math.round(r.bottom), navTop: Math.round(nav?.top ?? 0), lastRowBottom: last ? Math.round(last.bottom) : null, covered: last ? Math.round(last.bottom - r.top) > 0 : null };
});
for (const y of [0, 250, 99999]) {
  await page.evaluate((v) => window.scrollTo(0, v), y);
  await page.waitForTimeout(500);
  console.log(JSON.stringify(await read()));
}
await page.screenshot({ path: 'qa-results/v2332/ux/probe-splitbar-max.png' });
await page.evaluate(() => window.scrollTo(0, 0));
await page.waitForTimeout(400);
await page.screenshot({ path: 'qa-results/v2332/ux/probe-splitbar-top.png' });
await browser.close();
if (server) await server.close();
