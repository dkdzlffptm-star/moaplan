/** v23.29 — N빵 정산 탭을 맨 위에서 찍어 참여자 칩이 잘리지 않는지 확인(데모, 390×844). */
import { preview } from 'vite';
import { chromium } from 'playwright';

const server = await preview({ root: process.cwd(), preview: { host: '127.0.0.1', port: 4180, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox'] });
const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'ko-KR',
  timezoneId: 'Asia/Seoul',
});
await ctx.addInitScript(() => {
  localStorage.setItem('moaplan:tour:optout', '1');
  localStorage.setItem('moaplan.lang.v1', 'ko');
});
const page = await ctx.newPage();
await page.goto('http://127.0.0.1:4180/', { waitUntil: 'networkidle' });
await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).first().click();
await page.waitForTimeout(2400);
await page.getByText('오사카 2박 3일 먹방').first().click();
await page.getByText('Day 1').first().waitFor();
await page.getByTestId('plan-subtab-split').click();
await page.waitForTimeout(900);
await page.evaluate(() => window.scrollTo(0, 0));
await page.waitForTimeout(300);
const info = await page.evaluate(() => {
  const first = document.querySelector('[data-testid="split-member-chip"]');
  const header = document.querySelector('header');
  return {
    scrollY: window.scrollY,
    chipTop: first ? Math.round(first.getBoundingClientRect().top) : null,
    headerBottom: header ? Math.round(header.getBoundingClientRect().bottom) : null,
    travelbar: document.querySelectorAll('[data-testid="travelbar"]').length,
  };
});
console.log(JSON.stringify(info));
await page.screenshot({ path: 'qa-results/v2329/07-split-top_390x844.png' });
await browser.close();
await server.close();
