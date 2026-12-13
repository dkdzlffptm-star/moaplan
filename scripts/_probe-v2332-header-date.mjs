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
const read = async (tag) => {
  const out = await page.evaluate(() => {
    const h1 = document.querySelector('h1');
    const head = h1?.closest('header') ?? h1?.parentElement?.parentElement;
    const h = head?.innerText.replace(/\s+/g,' ').trim().slice(0,160) ?? null;
    const days = [...document.querySelectorAll('[data-testid="day-tab"]')].map((el) => el.innerText.replace(/\s+/g,' ').trim());
    const title = document.querySelector('h1')?.innerText.replace(/\s+/g,' ').trim();
    return { h, days, title, hash: location.hash };
  });
  console.log(tag, JSON.stringify(out));
  return out;
};
await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await page.waitForTimeout(1000);
await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).click().catch(()=>{});
await page.waitForTimeout(1500);
await page.getByText('오사카 2박 3일 먹방', { exact: false }).first().click();
await page.waitForTimeout(1600);
await read('timeline');
await page.getByTestId('plan-subtab-split').click().catch(()=>{});
await page.waitForTimeout(1200);
await read('split');
await page.getByTestId('plan-subtab-prep').click().catch(()=>{});
await page.waitForTimeout(900);
await read('prep');
// also read storage plan dates
const plan = await page.evaluate(() => {
  const raw = Object.keys(localStorage).filter((k) => k.includes('moa'));
  return raw.slice(0, 12);
});
console.log('keys', plan);
await browser.close();
if (server) await server.close();
