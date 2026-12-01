import { chromium } from 'playwright';
const BASE = 'https://dkdzlffptm-star.github.io/moaplan';
const b = await chromium.launch({ args: ['--no-sandbox'] });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'ko-KR' });
const p = await ctx.newPage();
p.on('console', (m) => console.log('CONSOLE', m.type(), m.text().slice(0, 180)));
p.on('pageerror', (e) => console.log('PAGEERROR', String(e).slice(0, 220)));
await p.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
await p.waitForTimeout(3000);
console.log('browse count', await p.getByRole('button', { name: /로그인 없이 둘러보기/ }).count());
await p.getByRole('button', { name: /로그인 없이 둘러보기/ }).first().click().catch((e) => console.log('click err', e.message));
for (let i = 0; i < 8; i += 1) {
  await p.waitForTimeout(3000);
  const prof = await p.getByTestId('profile-name').count();
  console.log(i, 'profile', prof, 'url', p.url());
  if (prof) break;
}
console.log('body', (await p.locator('body').innerText()).slice(0, 400));
await p.screenshot({ path: '/workspace/work/moaplan/v11_signin_dbg.png' });
await ctx.close();
await b.close();
