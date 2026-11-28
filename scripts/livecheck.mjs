import { chromium } from 'playwright';
const b = await chromium.launch({ args: ['--no-sandbox'] });
const c = await b.newContext({ viewport: { width: 390, height: 844 } });
const p = await c.newPage();
p.on('console', (m) => console.log('CONSOLE', m.type(), m.text().slice(0, 300)));
p.on('pageerror', (e) => console.log('PAGEERROR', String(e).slice(0, 500)));
p.on('requestfailed', (r) => console.log('REQFAIL', r.url().slice(0, 140), r.failure()?.errorText));
p.on('response', (r) => {
  if (r.status() >= 400) console.log('HTTP', r.status(), r.url().slice(0, 140));
});
await p.goto('https://dkdzlffptm-star.github.io/moaplan/', { waitUntil: 'networkidle' });
await p.waitForTimeout(2500);
console.log('ROOT', await p.evaluate(() => document.getElementById('root')?.innerHTML.slice(0, 200)));
console.log('BODY', (await p.locator('body').innerText()).slice(0, 200));
await b.close();
