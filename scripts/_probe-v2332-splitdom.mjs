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
const out = await page.evaluate(() => {
  const btn = [...document.querySelectorAll('button')].find((b) => b.innerText.includes('지출 추가'));
  let bar = btn; while (bar && !(bar.className||'').toString().includes('sticky')) bar = bar.parentElement;
  const chain = (el) => { const arr=[]; let n=el; for(let i=0;i<8 && n;i++){ arr.push(`${n.tagName}.${(n.className||'').toString().split(' ').slice(0,4).join('.')}`); n=n.parentElement; } return arr; };
  const last = [...document.querySelectorAll('[aria-label$="삭제"]')].pop();
  const containsLast = bar ? bar.parentElement.contains(last) : null;
  const scroller = document.querySelector('main') ?? document.scrollingElement;
  return { barChain: chain(bar), containsLast, mainChain: chain(document.querySelector('main')),
    mainScrollH: scroller.scrollHeight, mainClientH: scroller.clientHeight, mainOverflow: getComputedStyle(scroller).overflowY,
    bodyH: document.body.scrollHeight, docH: document.documentElement.scrollHeight, win: innerHeight };
});
console.log(JSON.stringify(out, null, 1));
await browser.close();
if (server) await server.close();
