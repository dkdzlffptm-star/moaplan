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
await page.getByTestId('plan-subtab-split').click().catch(()=>{});
await page.waitForTimeout(1200);
await page.evaluate(() => window.scrollTo(0, 99999));
await page.waitForTimeout(600);
const split = await page.evaluate(() => {
  const bar = document.querySelector('[data-testid="split-action-bar"]') ?? [...document.querySelectorAll('div')].find((d) => d.className.includes?.('sticky') && d.className.includes('bottom-['));
  const rows = [...document.querySelectorAll('[data-testid="split-expense-row"], [aria-label$="삭제"]')];
  const last = rows[rows.length - 1];
  const br = bar?.getBoundingClientRect();
  const lr = last?.getBoundingClientRect();
  return {
    barTop: br ? Math.round(br.top) : null,
    barH: br ? Math.round(br.height) : null,
    lastLabel: last?.getAttribute('aria-label') ?? last?.innerText?.slice(0,20),
    lastBottom: lr ? Math.round(lr.bottom) : null,
    overlap: br && lr ? Math.round(lr.bottom - br.top) : null,
    scrollY: Math.round(window.scrollY),
    scrollMax: Math.round(document.documentElement.scrollHeight - innerHeight),
  };
});
console.log('split', JSON.stringify(split));
// 빈 Day 상태 — Day 4 추가 후 확인
await page.getByTestId('plan-subtab-timeline')?.click().catch(()=>{});
await page.waitForTimeout(600);
const addDay = page.locator('button[aria-label*="Day"], button[data-testid="day-add"]').last();
await addDay.click({ timeout: 3000 }).catch(()=>{});
await page.waitForTimeout(900);
const empty = await page.evaluate(() => {
  const tabs = [...document.querySelectorAll('[data-testid="day-tab"]')].map((e)=>e.innerText.replace(/\s+/g,' ').trim());
  const main = document.querySelector('main');
  const ctas = [...document.querySelectorAll('main button')].map((b)=>b.innerText.replace(/\s+/g,' ').trim()).filter(Boolean).slice(0,12);
  return { tabs, ctas };
});
console.log('empty-day', JSON.stringify(empty));
await page.screenshot({ path: 'qa-results/v2332/ux/probe-empty-day.png' });
await browser.close();
if (server) await server.close();
