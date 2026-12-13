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
await page.evaluate(() => window.scrollTo(0, 99999));
await page.waitForTimeout(600);
const out = await page.evaluate(() => {
  const btn = [...document.querySelectorAll('button')].find((b) => b.innerText.includes('지출 추가'));
  let bar = btn;
  while (bar && !(bar.className || '').toString().includes('sticky')) bar = bar.parentElement;
  const br = bar?.getBoundingClientRect();
  const del = [...document.querySelectorAll('[aria-label$="삭제"]')];
  const last = del[del.length - 1];
  const lr = last?.getBoundingClientRect();
  return {
    barClass: (bar?.className||'').toString().slice(0,160),
    barTop: br ? Math.round(br.top) : null, barH: br ? Math.round(br.height) : null,
    lastLabel: last?.getAttribute('aria-label'), lastBottom: lr ? Math.round(lr.bottom) : null,
    gap: br && lr ? Math.round(br.top - lr.bottom) : null,
    scrollY: Math.round(scrollY), navTop: Math.round(document.querySelector('nav')?.getBoundingClientRect().top ?? 0),
  };
});
console.log(JSON.stringify(out, null, 1));
await page.screenshot({ path: 'qa-results/v2332/ux/probe-split-bottom.png' });
await browser.close();
if (server) await server.close();
